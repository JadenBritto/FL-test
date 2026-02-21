"""
FedSentiment — FastAPI Application Entry Point

Starts the async federated learning server, mounts all API routes,
configures CORS for the React frontend, and optionally runs an
initial simulation to populate dashboard data.
"""
from __future__ import annotations
import asyncio
import os
import sys

# Add backend dir to path so imports work when running from within backend/
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

import config
from fl.server import FederatedServer, run_simulation
from api.routes_auth import router as auth_router
from api.routes_admin import router as admin_router
from api.routes_admin import set_server as set_admin_server
from api.routes_client import router as client_router
from api.routes_client import set_server as set_client_server
from api.websocket import router as ws_router
from api.websocket import set_server as set_ws_server


# ── Global FL Server instance ─────────────────────
fl_server: FederatedServer | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup & shutdown lifecycle."""
    global fl_server
    print("\n🚀 Initializing Federated Learning Server...")

    # Create FL server
    fl_server = FederatedServer()

    # Inject into routers
    set_admin_server(fl_server)
    set_client_server(fl_server)
    set_ws_server(fl_server)

    print(f"   ✓ Dataset: {fl_server.dataset.features.shape[0]} samples, vocab={fl_server.dataset.vocab_size}")
    print(f"   ✓ Clients: {config.NUM_CLIENTS}")
    print(f"   ✓ Aggregation: {config.AGGREGATION_METHOD}")
    print(f"   ✓ DP: {'enabled' if config.DP_ENABLED else 'disabled'} (ε/round ≈ {fl_server.privacy_accountant.eps_per_round:.2f})")

    # Run initial simulation to populate charts
    auto_sim = os.getenv("AUTO_SIMULATE", "true").lower() == "true"
    if auto_sim:
        print("\n⏳ Running initial simulation (3 rounds × 5 epochs)...")
        await run_simulation(fl_server, rounds=3, epochs=5)
        g_acc = fl_server.global_accuracy_history[-1] if fl_server.global_accuracy_history else 0
        print(f"   ✓ Simulation complete — global accuracy: {g_acc}%\n")

    print(f"🌐 API ready at http://{config.HOST}:{config.PORT}")
    print(f"📡 WebSocket at ws://{config.HOST}:{config.PORT}/ws/updates")
    print(f"🔗 CORS origins: {config.CORS_ORIGINS}\n")

    yield

    # Shutdown
    print("\n🛑 Shutting down FL server...")


# ── App ────────────────────────────────────────────
app = FastAPI(
    title="FedSentiment API",
    description="Asynchronous Federated Learning with Robust Aggregation for Sentiment Analysis",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount routers
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(client_router)
app.include_router(ws_router)


# ── Health check ───────────────────────────────────
@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "server": "FedSentiment API",
        "round": fl_server.current_round if fl_server else 0,
        "clients": config.NUM_CLIENTS,
    }


@app.get("/api/config")
async def get_config():
    """Return public configuration (no secrets)."""
    return {
        "num_clients": config.NUM_CLIENTS,
        "global_rounds": config.GLOBAL_ROUNDS,
        "local_epochs": config.LOCAL_EPOCHS,
        "aggregation_method": config.AGGREGATION_METHOD,
        "dp_enabled": config.DP_ENABLED,
        "dp_clip_norm": config.DP_CLIP_NORM,
        "dp_noise_multiplier": config.DP_NOISE_MULTIPLIER,
        "detection_threshold": config.NORM_SIGMA_THRESHOLD,
        "client_orgs": config.CLIENT_ORGS,
    }


# ── Run directly ──────────────────────────────────
if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host=config.HOST,
        port=config.PORT,
        reload=True,
        log_level="info",
    )
