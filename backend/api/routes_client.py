"""
Client API routes – per-client metrics, training, upload.
"""
from __future__ import annotations
import os
import uuid
from typing import Optional

from fastapi import APIRouter, HTTPException, UploadFile, File, Query

import config
from models.schemas import TrainRequest

router = APIRouter(prefix="/api/client", tags=["client"])

_server = None


def set_server(server):
    global _server
    _server = server


# ── Client Metrics ─────────────────────────────────
@router.get("/{client_id}/metrics")
async def client_metrics(client_id: int):
    _validate_cid(client_id)
    return _server.get_client_metrics(client_id)


@router.get("/{client_id}/accuracy-curve")
async def client_accuracy_curve(client_id: int):
    _validate_cid(client_id)
    return _server.get_client_accuracy_curve(client_id)


@router.get("/{client_id}/training-history")
async def client_training_history(client_id: int, limit: int = Query(50, ge=1, le=200)):
    _validate_cid(client_id)
    records = _server.get_training_records(client_id)
    return records[:limit]


@router.get("/{client_id}/sentiment")
async def client_sentiment(client_id: int):
    _validate_cid(client_id)
    return _server.dataset.client_sentiment_breakdown(client_id)


# ── Training ───────────────────────────────────────
@router.post("/{client_id}/train")
async def start_training(client_id: int, body: TrainRequest = TrainRequest()):
    _validate_cid(client_id)
    cs = _server.clients[client_id]
    if cs.status == "training":
        raise HTTPException(409, "Client is already training")
    result = await _server.train_client(
        client_id,
        epochs=body.epochs,
        learning_rate=body.learning_rate,
        batch_size=body.batch_size,
        apply_dp=body.apply_dp,
    )
    return result


@router.get("/{client_id}/train/status")
async def training_status(client_id: int):
    _validate_cid(client_id)
    return _server.get_train_status(client_id)


# ── File Upload ────────────────────────────────────
@router.post("/{client_id}/upload")
async def upload_dataset(client_id: int, file: UploadFile = File(...)):
    """
    Accept a CSV file upload. In a production system this would re-partition
    the client's data. For demo purposes we save the file and acknowledge.
    """
    _validate_cid(client_id)

    # Validate file type
    if not file.filename.endswith((".csv", ".tsv", ".txt", ".json")):
        raise HTTPException(400, "Supported formats: .csv, .tsv, .txt, .json")

    # Save
    safe_name = f"client{client_id}_{uuid.uuid4().hex[:8]}_{file.filename}"
    save_path = config.UPLOAD_DIR / safe_name

    content = await file.read()
    if len(content) > 50 * 1024 * 1024:  # 50 MB limit
        raise HTTPException(413, "File too large (max 50 MB)")

    with open(save_path, "wb") as f:
        f.write(content)

    org_name = _server.clients[client_id].org["name"]
    _server._add_activity(
        "upload", org_name,
        f"Uploaded dataset: {file.filename} ({len(content) / 1024:.1f} KB)",
        "📁",
    )

    return {
        "message": "File uploaded successfully",
        "filename": file.filename,
        "size_kb": round(len(content) / 1024, 1),
        "saved_as": safe_name,
    }


# ── Data Info ──────────────────────────────────────
@router.get("/{client_id}/data-info")
async def data_info(client_id: int):
    _validate_cid(client_id)
    breakdown = _server.dataset.client_sentiment_breakdown(client_id)
    return {
        "total_samples": _server.dataset.client_data_size(client_id),
        "sentiment_breakdown": breakdown,
        "vocab_size": _server.dataset.vocab_size,
        "features_dim": _server.dataset.vocab_size,
    }


# ── Helpers ────────────────────────────────────────
def _validate_cid(client_id: int):
    if client_id not in _server.clients:
        raise HTTPException(404, f"Client {client_id} not found (valid: 1-{config.NUM_CLIENTS})")
