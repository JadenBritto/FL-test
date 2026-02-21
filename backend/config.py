"""
FedSentiment — Configuration

All settings are loaded from environment variables.
Place a `.env` file in the backend/ directory for local development.
"""
import os
from pathlib import Path

from dotenv import load_dotenv

# Load .env from backend/ directory
load_dotenv(Path(__file__).resolve().parent / ".env")

# ── Paths ──────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "storage"
MODEL_DIR = BASE_DIR / "storage" / "models"
UPLOAD_DIR = BASE_DIR / "storage" / "uploads"

for d in (DATA_DIR, MODEL_DIR, UPLOAD_DIR):
    d.mkdir(parents=True, exist_ok=True)

# ── Server ─────────────────────────────────────────
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", 8000))
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",")

# ── Auth ───────────────────────────────────────────
SECRET_KEY = os.getenv("SECRET_KEY", "fedsentiment-dev-secret-change-in-prod-2026")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 h
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")

# ── Federated Learning ─────────────────────────────
NUM_CLIENTS = int(os.getenv("NUM_CLIENTS", 5))
GLOBAL_ROUNDS = int(os.getenv("GLOBAL_ROUNDS", 50))
LOCAL_EPOCHS = int(os.getenv("LOCAL_EPOCHS", 10))
BATCH_SIZE = int(os.getenv("BATCH_SIZE", 32))
LEARNING_RATE = float(os.getenv("LEARNING_RATE", 0.01))
MIN_CLIENTS_FOR_AGGREGATION = int(os.getenv("MIN_CLIENTS_FOR_AGGREGATION", 2))
STALENESS_THRESHOLD = int(os.getenv("STALENESS_THRESHOLD", 10))
STALENESS_DECAY = float(os.getenv("STALENESS_DECAY", 0.5))

# ── Robust Aggregation ─────────────────────────────
AGGREGATION_METHOD = os.getenv("AGGREGATION_METHOD", "multi_krum")
TRIMMED_RATIO = float(os.getenv("TRIMMED_RATIO", 0.2))

# ── Malicious Client Detection ─────────────────────
DETECTION_METHOD = os.getenv("DETECTION_METHOD", "cosine_and_norm")
COSINE_THRESHOLD = float(os.getenv("COSINE_THRESHOLD", 0.5))
NORM_SIGMA_THRESHOLD = float(os.getenv("NORM_SIGMA_THRESHOLD", 2.0))

# ── Differential Privacy ───────────────────────────
DP_ENABLED = os.getenv("DP_ENABLED", "true").lower() in ("true", "1", "yes")
DP_CLIP_NORM = float(os.getenv("DP_CLIP_NORM", 1.0))
DP_NOISE_MULTIPLIER = float(os.getenv("DP_NOISE_MULTIPLIER", 0.1))
DP_DELTA = float(os.getenv("DP_DELTA", 1e-5))

# ── Model ──────────────────────────────────────────
VOCAB_SIZE = int(os.getenv("VOCAB_SIZE", 5000))
EMBEDDING_DIM = 64
HIDDEN_DIM = int(os.getenv("HIDDEN_DIM", 128))
NUM_CLASSES = int(os.getenv("NUM_CLASSES", 3))
MAX_SEQ_LEN = 128

# ── Client Organization Metadata ───────────────────
CLIENT_ORGS = [
    {"id": 1, "name": "St. Mary's Hospital",      "city": "New York",    "color": "#3b82f6", "icon": "🏥", "lat": 40.71, "lng": -74.01},
    {"id": 2, "name": "Pacific Health Systems",    "city": "Los Angeles", "color": "#10b981", "icon": "🏥", "lat": 34.05, "lng": -118.24},
    {"id": 3, "name": "Midwest Medical Center",    "city": "Chicago",     "color": "#f59e0b", "icon": "🏥", "lat": 41.88, "lng": -87.63},
    {"id": 4, "name": "Boston Research Institute",  "city": "Boston",      "color": "#8b5cf6", "icon": "🔬", "lat": 42.36, "lng": -71.06},
    {"id": 5, "name": "Seattle Analytics Lab",      "city": "Seattle",     "color": "#06b6d4", "icon": "🧪", "lat": 47.61, "lng": -122.33},
]
