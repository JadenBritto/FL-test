"""
Admin API routes – global metrics, charts, detection, history.
"""
from __future__ import annotations
from typing import Optional

from fastapi import APIRouter, Query

router = APIRouter(prefix="/api/admin", tags=["admin"])

# The FL server instance is injected at startup (see main.py)
_server = None


def set_server(server):
    global _server
    _server = server


# ── Global Metrics ─────────────────────────────────
@router.get("/metrics")
async def global_metrics():
    return _server.get_global_metrics()


@router.get("/accuracy-curve")
async def accuracy_curve():
    return _server.get_accuracy_curve()


@router.get("/client-comparison")
async def client_comparison():
    return _server.get_client_comparison()


@router.get("/clients")
async def all_clients():
    return _server.get_all_clients_metrics()


# ── Training History ───────────────────────────────
@router.get("/training-history")
async def training_history(limit: int = Query(50, ge=1, le=500)):
    records = _server.get_training_records()
    return records[:limit]


# ── Malicious Client Detection ────────────────────
@router.get("/detection")
async def detection_summary():
    return _server.get_detection_summary()


# ── Activity Feed ─────────────────────────────────
@router.get("/activity")
async def activity_feed(limit: int = Query(20, ge=1, le=100)):
    return _server.get_activity_feed(limit)


# ── Aggregation History ───────────────────────────
@router.get("/aggregation-history")
async def aggregation_history():
    return _server.aggregation_history


# ── Privacy Report ────────────────────────────────
@router.get("/privacy")
async def privacy_report():
    return _server.get_privacy_report()


# ── Force Aggregation ─────────────────────────────
@router.post("/aggregate")
async def force_aggregate():
    result = await _server.force_aggregate()
    if result is None:
        return {"message": "No pending updates to aggregate"}
    return result


# ── Simulation (pre-populate data for demo) ───────
@router.post("/simulate")
async def run_simulation_endpoint(
    rounds: int = Query(3, ge=1, le=20),
    epochs: int = Query(5, ge=1, le=50),
):
    """Run a quick FL simulation to populate charts."""
    from fl.server import run_simulation
    await run_simulation(_server, rounds=rounds, epochs=epochs)
    return {
        "message": f"Simulation complete: {rounds} rounds",
        "global_accuracy": _server.global_accuracy_history[-1] if _server.global_accuracy_history else 0,
        "total_rounds": _server.current_round,
    }
