"""
WebSocket endpoint for real-time training updates & dashboard push.

Clients connect to  ws://host:port/ws/updates
and receive JSON messages like:
  {"type": "aggregation", "round": 5, "accuracy": 78.3, "loss": 0.42}
  {"type": "training_progress", "client_id": 2, "epoch": 3, "accuracy": 71.2}
  {"type": "activity", "message": "..."}
"""
from __future__ import annotations
import asyncio
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()

_server = None


def set_server(server):
    global _server
    _server = server


class ConnectionManager:
    """Manages active WebSocket connections."""

    def __init__(self):
        self.active: list[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.append(ws)

    def disconnect(self, ws: WebSocket):
        if ws in self.active:
            self.active.remove(ws)

    async def broadcast(self, data: dict):
        dead = []
        for ws in self.active:
            try:
                await ws.send_json(data)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)


manager = ConnectionManager()


# Register as FL server callback
async def _ws_callback(data: dict):
    await manager.broadcast(data)


@router.websocket("/ws/updates")
async def websocket_endpoint(ws: WebSocket):
    await manager.connect(ws)

    # Register with FL server
    if _server is not None:
        _server.subscribe_ws(_ws_callback)

    try:
        while True:
            # Keep alive – also accept client commands
            raw = await ws.receive_text()
            try:
                msg = json.loads(raw)
                # Handle pings
                if msg.get("type") == "ping":
                    await ws.send_json({"type": "pong"})
                # Handle subscription to specific channels
                elif msg.get("type") == "subscribe":
                    await ws.send_json({"type": "subscribed", "channel": msg.get("channel", "all")})
            except json.JSONDecodeError:
                pass
    except WebSocketDisconnect:
        manager.disconnect(ws)
        if _server is not None:
            _server.unsubscribe_ws(_ws_callback)
    except Exception:
        manager.disconnect(ws)
        if _server is not None:
            _server.unsubscribe_ws(_ws_callback)
