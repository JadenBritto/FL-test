"""
Asynchronous Federated Learning Server / Coordinator.

Manages:
- Global model state and versioning
- Async client update buffer (staleness-aware)
- Detection → Aggregation → Privacy pipeline per round
- Training history, metrics, and activity feed
"""
from __future__ import annotations
import asyncio
import copy
import datetime
import time
from collections import OrderedDict
from typing import Any, Callable, Dict, List, Optional, Tuple

import numpy as np
import torch
import torch.nn as nn

import config
from models.sentiment_model import (
    SentimentMLP,
    flatten_params,
    get_model_params,
    set_model_params,
    unflatten_params,
)
from data.dataset import FederatedDataset
from fl.aggregation import aggregate, compute_staleness_weights
from fl.detection import detect_malicious
from fl.privacy import PrivacyAccountant, apply_dp_to_gradient
import database as db


# ═══════════════════════════════════════════════════
#  Client State
# ═══════════════════════════════════════════════════
class ClientState:
    """Tracks per-client training state."""

    def __init__(self, client_id: int, org: dict):
        self.client_id = client_id
        self.org = org
        self.status: str = "idle"  # idle | training | completed | failed
        self.local_model: Optional[nn.Module] = None
        self.last_round: int = 0
        self.local_rounds_completed: int = 0
        self.accuracy: float = 0.0
        self.loss: float = 999.0
        self.last_active: str = datetime.datetime.now().isoformat()
        self.accuracy_history: List[float] = []
        self.loss_history: List[float] = []
        self.current_epoch: int = 0
        self.total_epochs: int = 0
        self.elapsed_seconds: float = 0.0
        self.dp_epsilon: float = 0.0


# ═══════════════════════════════════════════════════
#  FL Server
# ═══════════════════════════════════════════════════
class FederatedServer:
    """Asynchronous federated learning coordinator."""

    def __init__(self):
        # ── Initialise SQLite ──
        db.init_db()

        # Dataset
        self.dataset = FederatedDataset(
            n_samples=3000, num_clients=config.NUM_CLIENTS, seed=42
        )

        # Global model
        self.global_model = SentimentMLP(
            input_dim=self.dataset.vocab_size,
            hidden_dim=config.HIDDEN_DIM,
            num_classes=config.NUM_CLASSES,
        )
        self.global_params = get_model_params(self.global_model)
        self.current_round: int = 0
        self.model_version: str = "v0.0"

        # Privacy accounting
        self.privacy_accountant = PrivacyAccountant(
            noise_multiplier=config.DP_NOISE_MULTIPLIER,
            clip_norm=config.DP_CLIP_NORM,
            delta=config.DP_DELTA,
        )

        # Client states
        self.clients: Dict[int, ClientState] = {}
        for org in config.CLIENT_ORGS:
            cid = org["id"]
            self.clients[cid] = ClientState(cid, org)

        # Async update buffer: {client_id: (flattened_gradient, round_submitted)}
        self.update_buffer: Dict[int, Tuple[np.ndarray, int]] = {}

        # History / metrics
        self.global_accuracy_history: List[float] = []
        self.global_loss_history: List[float] = []
        self.training_records: List[dict] = []
        self.activity_feed: List[dict] = []
        self.detection_history: List[dict] = []
        self.aggregation_history: List[dict] = []

        # WebSocket subscribers
        self._ws_subscribers: List[Callable] = []

        # Lock for async safety
        self._lock = asyncio.Lock()

        # ── Restore persisted state from SQLite ──
        self._restore_from_db()

        # Initialize activity
        self._add_activity("system", "System", "Federated learning server initialized", "🚀")

    # ─── Helpers ───────────────────────────────────
    def _now(self) -> str:
        return datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    def _time_ago(self, seconds: float) -> str:
        if seconds < 60:
            return f"{int(seconds)}s ago"
        elif seconds < 3600:
            return f"{int(seconds / 60)}m ago"
        else:
            return f"{int(seconds / 3600)}h ago"

    def _add_activity(self, atype: str, client: str, message: str, icon: str):
        entry = {
            "id": len(self.activity_feed) + 1,
            "type": atype,
            "client": client,
            "message": message,
            "time": self._now(),
            "icon": icon,
        }
        self.activity_feed.insert(0, entry)
        # Keep last 100
        self.activity_feed = self.activity_feed[:100]
        # Persist
        db.save_activity(entry)

    # ─── DB Restore ────────────────────────────────
    def _restore_from_db(self) -> None:
        """Load persisted state from SQLite on startup."""
        # Round / version
        saved_round = db.load_server_kv("current_round", 0)
        if saved_round:
            self.current_round = saved_round
            self.model_version = f"v{self.current_round}.0"

        # Accuracy / loss curve
        curve = db.load_accuracy_curve()
        if curve["accuracy"]:
            self.global_accuracy_history = curve["accuracy"]
            self.global_loss_history = curve["loss"]

        # Training records
        recs = db.load_training_records(limit=500)
        if recs:
            self.training_records = recs

        # Aggregation history
        agg = db.load_aggregation_history()
        if agg:
            self.aggregation_history = agg

        # Activity feed
        acts = db.load_activity_feed(100)
        if acts:
            self.activity_feed = acts

        # Detection history
        det = db.load_latest_detection()
        if det:
            self.detection_history = det

        # Client states
        states = db.load_client_states()
        for cid, st in states.items():
            if cid in self.clients:
                cs = self.clients[cid]
                cs.accuracy = st["accuracy"]
                cs.loss = st["loss"]
                cs.local_rounds_completed = st["local_rounds_completed"]
                cs.last_active = st["last_active"]
                cs.status = st["status"] if st["status"] != "training" else "idle"
                cs.dp_epsilon = st["dp_epsilon"]
                cs.accuracy_history = st["accuracy_history"]
                cs.loss_history = st["loss_history"]

        if self.current_round > 0:
            print(f"   ✓ Restored {self.current_round} rounds, "
                  f"{len(self.training_records)} training records, "
                  f"{len(self.aggregation_history)} aggregations from SQLite")

    def _persist_client_state(self, client_id: int) -> None:
        """Save a single client's state to DB."""
        cs = self.clients[client_id]
        db.save_client_state(client_id, {
            "accuracy": cs.accuracy,
            "loss": cs.loss,
            "local_rounds_completed": cs.local_rounds_completed,
            "last_active": cs.last_active,
            "status": cs.status,
            "dp_epsilon": cs.dp_epsilon,
            "accuracy_history": cs.accuracy_history,
            "loss_history": cs.loss_history,
        })

    # ─── Model Evaluation ──────────────────────────
    def evaluate_global(self) -> Tuple[float, float]:
        """Evaluate global model on held-out test set."""
        X_test, y_test = self.dataset.get_global_test()
        return self._evaluate(self.global_model, X_test, y_test)

    def evaluate_client(self, client_id: int) -> Tuple[float, float]:
        """Evaluate global model on client's local test set."""
        _, (X_test, y_test) = self.dataset.get_client_data(client_id)
        return self._evaluate(self.global_model, X_test, y_test)

    def _evaluate(self, model: nn.Module, X: np.ndarray, y: np.ndarray) -> Tuple[float, float]:
        model.eval()
        with torch.no_grad():
            X_t = torch.tensor(X, dtype=torch.float32)
            y_t = torch.tensor(y, dtype=torch.long)
            logits = model(X_t)
            loss = nn.functional.cross_entropy(logits, y_t).item()
            preds = logits.argmax(dim=1)
            acc = (preds == y_t).float().mean().item()
        # Guard against NaN / Inf from numerical instability
        import math
        if math.isnan(loss) or math.isinf(loss):
            loss = 999.0
        if math.isnan(acc) or math.isinf(acc):
            acc = 0.0
        return round(acc * 100, 2), round(loss, 4)

    # ─── Local Training ────────────────────────────
    async def train_client(
        self,
        client_id: int,
        epochs: int = None,
        learning_rate: float = None,
        batch_size: int = None,
        apply_dp: bool = True,
    ) -> dict:
        """
        Run local training for a client:
        1. Copy global model
        2. Train on client's local data
        3. Compute gradient (delta)
        4. Optionally apply DP
        5. Submit to update buffer
        6. Attempt aggregation if enough updates
        """
        epochs = epochs or config.LOCAL_EPOCHS
        learning_rate = learning_rate or config.LEARNING_RATE
        batch_size = batch_size or config.BATCH_SIZE

        cs = self.clients[client_id]
        cs.status = "training"
        cs.current_epoch = 0
        cs.total_epochs = epochs
        cs.last_active = self._now()
        org_name = cs.org["name"]

        self._add_activity("training", org_name, f"Started local training ({epochs} epochs)", "🏋️")

        start_time = time.time()

        try:
            # 1. Copy global model
            local_model = SentimentMLP(
                input_dim=self.dataset.vocab_size,
                hidden_dim=config.HIDDEN_DIM,
                num_classes=config.NUM_CLASSES,
            )
            set_model_params(local_model, copy.deepcopy(self.global_params))
            before_params = get_model_params(local_model)

            # 2. Get client data
            (X_train, y_train), (X_test, y_test) = self.dataset.get_client_data(client_id)

            optimizer = torch.optim.SGD(local_model.parameters(), lr=learning_rate, momentum=0.9)
            criterion = nn.CrossEntropyLoss()

            X_t = torch.tensor(X_train, dtype=torch.float32)
            y_t = torch.tensor(y_train, dtype=torch.long)

            # 3. Train
            local_model.train()
            epoch_metrics = []
            for epoch in range(epochs):
                cs.current_epoch = epoch + 1

                # Mini-batch training
                indices = np.random.permutation(len(X_train))
                total_loss = 0.0
                n_batches = 0

                for start in range(0, len(indices), batch_size):
                    end = min(start + batch_size, len(indices))
                    batch_idx = indices[start:end]
                    X_batch = X_t[batch_idx]
                    y_batch = y_t[batch_idx]

                    optimizer.zero_grad()
                    output = local_model(X_batch)
                    loss = criterion(output, y_batch)
                    loss.backward()
                    optimizer.step()
                    total_loss += loss.item()
                    n_batches += 1

                avg_loss = total_loss / max(n_batches, 1)

                # Evaluate after epoch
                acc, eval_loss = self._evaluate(local_model, X_test, y_test)
                epoch_metrics.append({"epoch": epoch + 1, "accuracy": acc, "loss": eval_loss})

                # Yield control to event loop periodically
                if epoch % 2 == 0:
                    await asyncio.sleep(0)

            # 4. Compute gradient
            after_params = get_model_params(local_model)
            flat_before = flatten_params(before_params)
            flat_after = flatten_params(after_params)
            gradient = flat_after - flat_before

            # 5. Apply DP if enabled
            dp_eps = 0.0
            if apply_dp and config.DP_ENABLED:
                gradient = apply_dp_to_gradient(
                    gradient,
                    clip_norm=config.DP_CLIP_NORM,
                    noise_multiplier=config.DP_NOISE_MULTIPLIER,
                )
                dp_eps = self.privacy_accountant.eps_per_round

            # 6. Submit to buffer
            async with self._lock:
                self.update_buffer[client_id] = (gradient, self.current_round)

            # Update client state
            final_acc = epoch_metrics[-1]["accuracy"] if epoch_metrics else 0.0
            final_loss = epoch_metrics[-1]["loss"] if epoch_metrics else 999.0
            elapsed = time.time() - start_time

            cs.status = "completed"
            cs.accuracy = final_acc
            cs.loss = final_loss
            cs.local_rounds_completed += 1
            cs.last_round = self.current_round
            cs.elapsed_seconds = elapsed
            cs.dp_epsilon = dp_eps
            cs.accuracy_history.append(final_acc)
            cs.loss_history.append(final_loss)

            # Record
            record = {
                "id": len(self.training_records) + 1,
                "client_id": client_id,
                "client_name": org_name,
                "client_city": cs.org["city"],
                "client_color": cs.org["color"],
                "date": self._now(),
                "epochs": epochs,
                "accuracy": final_acc,
                "loss": final_loss,
                "duration": f"{elapsed:.1f}s",
                "status": "completed",
                "dp_epsilon": dp_eps,
                "round": self.current_round,
            }
            self.training_records.insert(0, record)

            # Persist training record + client state
            db.save_training_record(record)
            self._persist_client_state(client_id)

            self._add_activity(
                "training", org_name,
                f"Completed training: {final_acc}% acc, {final_loss:.4f} loss",
                "✅",
            )

            # 7. Try aggregation
            agg_result = await self._try_aggregate()

            return {
                "status": "completed",
                "client_id": client_id,
                "epochs": epochs,
                "accuracy": final_acc,
                "loss": final_loss,
                "elapsed": round(elapsed, 2),
                "dp_epsilon": round(dp_eps, 4),
                "epoch_metrics": epoch_metrics,
                "aggregated": agg_result is not None,
            }

        except Exception as e:
            cs.status = "failed"
            self._add_activity("alert", org_name, f"Training failed: {str(e)}", "❌")
            raise

    # ─── Aggregation ───────────────────────────────
    async def _try_aggregate(self) -> Optional[dict]:
        """Aggregate if enough updates are buffered."""
        async with self._lock:
            if len(self.update_buffer) < config.MIN_CLIENTS_FOR_AGGREGATION:
                return None

            # Collect updates
            client_ids = list(self.update_buffer.keys())
            gradients = {cid: self.update_buffer[cid][0] for cid in client_ids}
            rounds = {cid: self.update_buffer[cid][1] for cid in client_ids}

            client_names = {
                cid: self.clients[cid].org["name"] for cid in client_ids
            }

            # 1. Detection
            detection_report = detect_malicious(
                gradients,
                client_names,
                cosine_threshold=config.COSINE_THRESHOLD,
                sigma_threshold=config.NORM_SIGMA_THRESHOLD,
                num_byzantine=1,
                methods=["cosine", "norm", "krum"],
            )
            self.detection_history = detection_report  # latest scan

            # Filter out high-risk clients
            safe_ids = [
                r["client_id"] for r in detection_report
                if r["risk_level"] != "High Risk"
            ]
            flagged_ids = [
                r["client_id"] for r in detection_report
                if r["risk_level"] in ("High Risk", "Warning")
            ]

            for r in detection_report:
                if r["risk_level"] in ("High Risk", "Warning"):
                    self._add_activity(
                        "alert",
                        r["client_name"],
                        f"Flagged as {r['risk_level']} — {r.get('sigma_deviation', 'N/A')}σ deviation",
                        "🚨" if r["risk_level"] == "High Risk" else "⚠️",
                    )

            if len(safe_ids) < 1:
                self._add_activity("aggregate", "System", "Aggregation skipped: no safe updates", "⏭️")
                self.update_buffer.clear()
                return None

            # 2. Staleness weights
            safe_gradients = [gradients[cid] for cid in safe_ids]
            safe_rounds = [rounds[cid] for cid in safe_ids]
            staleness_weights = compute_staleness_weights(
                safe_rounds, self.current_round + 1, decay=config.STALENESS_DECAY
            )

            # 3. Aggregate
            self.current_round += 1
            aggregated = aggregate(
                method=config.AGGREGATION_METHOD,
                updates=safe_gradients,
                weights=staleness_weights,
                trim_ratio=config.TRIMMED_RATIO,
                num_byzantine=1,
            )

            # 4. Apply to global model
            flat_global = flatten_params(self.global_params)
            new_flat = flat_global + aggregated
            self.global_params = unflatten_params(new_flat, self.global_params)
            set_model_params(self.global_model, self.global_params)

            # 5. Privacy step
            if config.DP_ENABLED:
                self.privacy_accountant.step()

            # 6. Evaluate
            g_acc, g_loss = self.evaluate_global()
            self.global_accuracy_history.append(g_acc)
            self.global_loss_history.append(g_loss)
            self.model_version = f"v{self.current_round}.0"

            # Record aggregation
            agg_record = {
                "round_number": self.current_round,
                "method": config.AGGREGATION_METHOD,
                "participants": len(safe_ids),
                "excluded": len(flagged_ids),
                "global_accuracy": g_acc,
                "global_loss": g_loss,
                "timestamp": self._now(),
                "privacy_budget_spent": self.privacy_accountant.total_epsilon,
            }
            self.aggregation_history.append(agg_record)

            # Persist aggregation + curve + detection + round state
            db.save_aggregation(agg_record)
            db.save_accuracy_point(self.current_round, g_acc, g_loss)
            db.save_detection_snapshot(self._now(), detection_report)
            db.save_server_kv("current_round", self.current_round)

            self._add_activity(
                "aggregate", "System",
                f"Round {self.current_round}: {g_acc}% acc ({len(safe_ids)} clients, {config.AGGREGATION_METHOD})",
                "🔄",
            )

            # Clear buffer
            self.update_buffer.clear()

            # Notify WebSocket subscribers
            await self._notify_ws({
                "type": "aggregation",
                "round": self.current_round,
                "accuracy": g_acc,
                "loss": g_loss,
            })

            return agg_record

    # ─── Manual Aggregation ────────────────────────
    async def force_aggregate(self) -> Optional[dict]:
        """Force aggregation regardless of buffer size."""
        if not self.update_buffer:
            return None
        # Temporarily lower threshold
        old_min = config.MIN_CLIENTS_FOR_AGGREGATION
        config.MIN_CLIENTS_FOR_AGGREGATION = 1
        result = await self._try_aggregate()
        config.MIN_CLIENTS_FOR_AGGREGATION = old_min
        return result

    # ─── Getters ───────────────────────────────────
    def get_global_metrics(self) -> dict:
        g_acc, g_loss = self.evaluate_global() if self.current_round > 0 else (0.0, 0.0)
        active = sum(1 for cs in self.clients.values() if cs.local_rounds_completed > 0)
        total_dp = sum(self.dataset.client_data_size(cid) for cid in self.clients)

        avg_time = 0.0
        completed = [cs for cs in self.clients.values() if cs.elapsed_seconds > 0]
        if completed:
            avg_time = np.mean([cs.elapsed_seconds for cs in completed])

        return {
            "total_clients": config.NUM_CLIENTS,
            "active_clients": active,
            "global_accuracy": g_acc,
            "total_rounds": self.current_round,
            "total_data_points": total_dp,
            "avg_training_time": f"{avg_time:.1f}s",
            "model_version": self.model_version,
            "last_updated": self._now(),
        }

    def get_client_metrics(self, client_id: int) -> dict:
        cs = self.clients[client_id]
        acc, loss = self.evaluate_client(client_id) if cs.local_rounds_completed > 0 else (0.0, 999.0)
        breakdown = self.dataset.client_sentiment_breakdown(client_id)
        return {
            "id": client_id,
            "name": cs.org["name"],
            "city": cs.org["city"],
            "color": cs.org["color"],
            "icon": cs.org["icon"],
            "data_size": self.dataset.client_data_size(client_id),
            "local_rounds": cs.local_rounds_completed,
            "accuracy": cs.accuracy if cs.accuracy > 0 else acc,
            "loss": cs.loss if cs.loss < 999 else loss,
            "status": cs.status,
            "last_active": cs.last_active,
            "sentiment_breakdown": breakdown,
        }

    def get_all_clients_metrics(self) -> List[dict]:
        return [self.get_client_metrics(cid) for cid in sorted(self.clients.keys())]

    def get_accuracy_curve(self) -> dict:
        labels = [f"Round {i + 1}" for i in range(len(self.global_accuracy_history))]
        return {
            "labels": labels,
            "accuracy": self.global_accuracy_history,
            "loss": self.global_loss_history,
        }

    def get_client_accuracy_curve(self, client_id: int) -> dict:
        cs = self.clients[client_id]
        labels = [f"Round {i + 1}" for i in range(len(cs.accuracy_history))]
        return {
            "labels": labels,
            "accuracy": cs.accuracy_history,
            "loss": cs.loss_history,
        }

    def get_client_comparison(self) -> dict:
        names = []
        accs = []
        sizes = []
        rounds = []
        colors = []
        for cid in sorted(self.clients.keys()):
            cs = self.clients[cid]
            names.append(cs.org["name"])
            accs.append(cs.accuracy)
            sizes.append(self.dataset.client_data_size(cid))
            rounds.append(cs.local_rounds_completed)
            colors.append(cs.org["color"])
        return {
            "labels": names,
            "accuracy": accs,
            "data_size": sizes,
            "rounds": rounds,
            "colors": colors,
        }

    def get_detection_summary(self) -> dict:
        alerts = []
        clean = []
        for r in self.detection_history:
            if r.get("risk_level") in ("High Risk", "Warning"):
                alerts.append({
                    "client_id": r["client_id"],
                    "client_name": r["client_name"],
                    "severity": "high" if r["risk_level"] == "High Risk" else "moderate",
                    "sigma_score": r.get("sigma_deviation", 0),
                    "description": f"Flagged by {r.get('detection_method', 'unknown')} — {r['flags_triggered']}/{r['total_checks']} checks triggered",
                    "timestamp": self._now(),
                    "flagged": True,
                })
            else:
                clean.append({
                    "client_id": r["client_id"],
                    "client_name": r["client_name"],
                    "risk_level": r["risk_level"],
                    "sigma_deviation": r.get("sigma_deviation", 0),
                })
        return {
            "monitoring_active": True,
            "method": f"{config.AGGREGATION_METHOD} + Cosine Similarity + Norm Check",
            "threshold": config.NORM_SIGMA_THRESHOLD,
            "last_scan": self._now() if self.detection_history else "Never",
            "flagged_count": len(alerts),
            "total_clients": config.NUM_CLIENTS,
            "alerts": alerts,
            "clean_clients": clean,
        }

    def get_training_records(self, client_id: Optional[int] = None) -> List[dict]:
        if client_id is not None:
            return [r for r in self.training_records if r.get("client_id") == client_id]
        return self.training_records

    def get_activity_feed(self, limit: int = 20) -> List[dict]:
        return self.activity_feed[:limit]

    def get_privacy_report(self) -> dict:
        return self.privacy_accountant.report()

    def get_train_status(self, client_id: int) -> dict:
        cs = self.clients[client_id]
        return {
            "client_id": client_id,
            "status": cs.status,
            "current_epoch": cs.current_epoch,
            "total_epochs": cs.total_epochs,
            "accuracy": cs.accuracy,
            "loss": cs.loss,
            "elapsed_seconds": round(cs.elapsed_seconds, 2),
            "dp_epsilon": round(cs.dp_epsilon, 4),
        }

    # ─── WebSocket ─────────────────────────────────
    def subscribe_ws(self, callback: Callable):
        self._ws_subscribers.append(callback)

    def unsubscribe_ws(self, callback: Callable):
        self._ws_subscribers = [cb for cb in self._ws_subscribers if cb != callback]

    async def _notify_ws(self, data: dict):
        for cb in self._ws_subscribers:
            try:
                await cb(data)
            except Exception:
                pass


# ═══════════════════════════════════════════════════
#  Simulation helper (pre-populate some rounds)
# ═══════════════════════════════════════════════════
async def run_simulation(server: FederatedServer, rounds: int = 5, epochs: int = 5):
    """
    Run a quick simulation to populate history data.
    Useful for demo / initial state.
    """
    for r in range(rounds):
        # Train a random subset of clients
        n_active = np.random.randint(2, config.NUM_CLIENTS + 1)
        active_ids = np.random.choice(
            list(server.clients.keys()), size=n_active, replace=False
        )
        for cid in active_ids:
            await server.train_client(int(cid), epochs=epochs, apply_dp=config.DP_ENABLED)
        # Force aggregation after all clients are done this round
        if server.update_buffer:
            await server.force_aggregate()
