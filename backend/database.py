"""
SQLite persistence layer for FedSentiment.

Stores training records, aggregation history, activity feed, detection
snapshots, and global accuracy/loss curves so that data survives server
restarts.
"""
from __future__ import annotations

import json
import sqlite3
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional

import config

DB_PATH = config.DATA_DIR / "fedsentiment.db"

_local = threading.local()


def _conn() -> sqlite3.Connection:
    """Return a thread-local SQLite connection."""
    if not hasattr(_local, "conn") or _local.conn is None:
        _local.conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
        _local.conn.row_factory = sqlite3.Row
        _local.conn.execute("PRAGMA journal_mode=WAL")
        _local.conn.execute("PRAGMA foreign_keys=ON")
    return _local.conn


def init_db() -> None:
    """Create tables if they don't exist."""
    conn = _conn()
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS training_records (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id   INTEGER NOT NULL,
            client_name TEXT NOT NULL,
            client_city TEXT DEFAULT '',
            client_color TEXT DEFAULT '#6b7280',
            date        TEXT NOT NULL,
            epochs      INTEGER NOT NULL,
            accuracy    REAL NOT NULL,
            loss        REAL NOT NULL,
            duration    TEXT NOT NULL,
            status      TEXT NOT NULL DEFAULT 'completed',
            dp_epsilon  REAL DEFAULT 0,
            round       INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS aggregation_history (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            round_number    INTEGER NOT NULL,
            method          TEXT NOT NULL,
            participants    INTEGER NOT NULL,
            excluded        INTEGER DEFAULT 0,
            global_accuracy REAL NOT NULL,
            global_loss     REAL NOT NULL,
            timestamp       TEXT NOT NULL,
            privacy_budget  REAL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS activity_feed (
            id      INTEGER PRIMARY KEY AUTOINCREMENT,
            type    TEXT NOT NULL,
            client  TEXT NOT NULL,
            message TEXT NOT NULL,
            time    TEXT NOT NULL,
            icon    TEXT DEFAULT '📌'
        );

        CREATE TABLE IF NOT EXISTS accuracy_curve (
            id       INTEGER PRIMARY KEY AUTOINCREMENT,
            round    INTEGER NOT NULL UNIQUE,
            accuracy REAL NOT NULL,
            loss     REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS detection_snapshots (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp TEXT NOT NULL,
            data      TEXT NOT NULL   -- JSON blob
        );

        CREATE TABLE IF NOT EXISTS client_state (
            client_id              INTEGER PRIMARY KEY,
            accuracy               REAL DEFAULT 0,
            loss                   REAL DEFAULT 999,
            local_rounds_completed INTEGER DEFAULT 0,
            last_active            TEXT DEFAULT '',
            status                 TEXT DEFAULT 'idle',
            dp_epsilon             REAL DEFAULT 0,
            accuracy_history       TEXT DEFAULT '[]',  -- JSON array
            loss_history           TEXT DEFAULT '[]'    -- JSON array
        );

        CREATE TABLE IF NOT EXISTS server_state (
            key   TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        """
    )
    conn.commit()


# ═══════════════════════════════════════════════════
#  Training Records
# ═══════════════════════════════════════════════════
def save_training_record(rec: dict) -> int:
    conn = _conn()
    cur = conn.execute(
        """INSERT INTO training_records
           (client_id, client_name, client_city, client_color, date, epochs,
            accuracy, loss, duration, status, dp_epsilon, round)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            rec["client_id"], rec["client_name"], rec.get("client_city", ""),
            rec.get("client_color", "#6b7280"), rec["date"], rec["epochs"],
            rec["accuracy"], rec["loss"], rec["duration"],
            rec.get("status", "completed"), rec.get("dp_epsilon", 0),
            rec.get("round", 0),
        ),
    )
    conn.commit()
    return cur.lastrowid


def load_training_records(client_id: Optional[int] = None, limit: int = 200) -> List[dict]:
    conn = _conn()
    if client_id is not None:
        rows = conn.execute(
            "SELECT * FROM training_records WHERE client_id=? ORDER BY id DESC LIMIT ?",
            (client_id, limit),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM training_records ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [dict(r) for r in rows]


# ═══════════════════════════════════════════════════
#  Aggregation History
# ═══════════════════════════════════════════════════
def save_aggregation(rec: dict) -> int:
    conn = _conn()
    cur = conn.execute(
        """INSERT INTO aggregation_history
           (round_number, method, participants, excluded,
            global_accuracy, global_loss, timestamp, privacy_budget)
           VALUES (?,?,?,?,?,?,?,?)""",
        (
            rec["round_number"], rec["method"], rec["participants"],
            rec.get("excluded", 0), rec["global_accuracy"], rec["global_loss"],
            rec["timestamp"], rec.get("privacy_budget_spent", 0),
        ),
    )
    conn.commit()
    return cur.lastrowid


def load_aggregation_history() -> List[dict]:
    conn = _conn()
    rows = conn.execute(
        "SELECT * FROM aggregation_history ORDER BY round_number ASC"
    ).fetchall()
    return [
        {
            "round_number": r["round_number"],
            "method": r["method"],
            "participants": r["participants"],
            "excluded": r["excluded"],
            "global_accuracy": r["global_accuracy"],
            "global_loss": r["global_loss"],
            "timestamp": r["timestamp"],
            "privacy_budget_spent": r["privacy_budget"],
        }
        for r in rows
    ]


# ═══════════════════════════════════════════════════
#  Activity Feed
# ═══════════════════════════════════════════════════
def save_activity(act: dict) -> int:
    conn = _conn()
    cur = conn.execute(
        "INSERT INTO activity_feed (type, client, message, time, icon) VALUES (?,?,?,?,?)",
        (act["type"], act["client"], act["message"], act["time"], act.get("icon", "📌")),
    )
    conn.commit()
    return cur.lastrowid


def load_activity_feed(limit: int = 50) -> List[dict]:
    conn = _conn()
    rows = conn.execute(
        "SELECT * FROM activity_feed ORDER BY id DESC LIMIT ?", (limit,)
    ).fetchall()
    return [dict(r) for r in rows]


# ═══════════════════════════════════════════════════
#  Accuracy / Loss Curve
# ═══════════════════════════════════════════════════
def save_accuracy_point(round_num: int, accuracy: float, loss: float) -> None:
    conn = _conn()
    conn.execute(
        "INSERT OR REPLACE INTO accuracy_curve (round, accuracy, loss) VALUES (?,?,?)",
        (round_num, accuracy, loss),
    )
    conn.commit()


def load_accuracy_curve() -> dict:
    conn = _conn()
    rows = conn.execute(
        "SELECT round, accuracy, loss FROM accuracy_curve ORDER BY round ASC"
    ).fetchall()
    return {
        "rounds": [r["round"] for r in rows],
        "accuracy": [r["accuracy"] for r in rows],
        "loss": [r["loss"] for r in rows],
    }


# ═══════════════════════════════════════════════════
#  Detection Snapshots
# ═══════════════════════════════════════════════════
def save_detection_snapshot(timestamp: str, data: list) -> int:
    conn = _conn()
    cur = conn.execute(
        "INSERT INTO detection_snapshots (timestamp, data) VALUES (?,?)",
        (timestamp, json.dumps(data)),
    )
    conn.commit()
    return cur.lastrowid


def load_latest_detection() -> Optional[list]:
    conn = _conn()
    row = conn.execute(
        "SELECT data FROM detection_snapshots ORDER BY id DESC LIMIT 1"
    ).fetchone()
    if row:
        return json.loads(row["data"])
    return None


# ═══════════════════════════════════════════════════
#  Client State
# ═══════════════════════════════════════════════════
def save_client_state(client_id: int, state: dict) -> None:
    conn = _conn()
    conn.execute(
        """INSERT OR REPLACE INTO client_state
           (client_id, accuracy, loss, local_rounds_completed,
            last_active, status, dp_epsilon, accuracy_history, loss_history)
           VALUES (?,?,?,?,?,?,?,?,?)""",
        (
            client_id,
            state.get("accuracy", 0),
            state.get("loss", 999),
            state.get("local_rounds_completed", 0),
            state.get("last_active", ""),
            state.get("status", "idle"),
            state.get("dp_epsilon", 0),
            json.dumps(state.get("accuracy_history", [])),
            json.dumps(state.get("loss_history", [])),
        ),
    )
    conn.commit()


def load_client_states() -> Dict[int, dict]:
    conn = _conn()
    rows = conn.execute("SELECT * FROM client_state").fetchall()
    result = {}
    for r in rows:
        result[r["client_id"]] = {
            "accuracy": r["accuracy"],
            "loss": r["loss"],
            "local_rounds_completed": r["local_rounds_completed"],
            "last_active": r["last_active"],
            "status": r["status"],
            "dp_epsilon": r["dp_epsilon"],
            "accuracy_history": json.loads(r["accuracy_history"]),
            "loss_history": json.loads(r["loss_history"]),
        }
    return result


# ═══════════════════════════════════════════════════
#  Server State (key-value for round, version, etc.)
# ═══════════════════════════════════════════════════
def save_server_kv(key: str, value: Any) -> None:
    conn = _conn()
    conn.execute(
        "INSERT OR REPLACE INTO server_state (key, value) VALUES (?,?)",
        (key, json.dumps(value)),
    )
    conn.commit()


def load_server_kv(key: str, default: Any = None) -> Any:
    conn = _conn()
    row = conn.execute("SELECT value FROM server_state WHERE key=?", (key,)).fetchone()
    if row:
        return json.loads(row["value"])
    return default
