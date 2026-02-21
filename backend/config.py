"""
FedSentiment — Configuration
"""
import os
from pathlib import Path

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
NUM_CLIENTS = 5
GLOBAL_ROUNDS = 50
LOCAL_EPOCHS = 10
BATCH_SIZE = 32
LEARNING_RATE = 0.01
MIN_CLIENTS_FOR_AGGREGATION = 2        # async: aggregate when N updates arrive
STALENESS_THRESHOLD = 10               # max round lag before discounting
STALENESS_DECAY = 0.5                  # weight decay factor per stale round

# ── Robust Aggregation ─────────────────────────────
AGGREGATION_METHOD = os.getenv("AGGREGATION_METHOD", "multi_krum")  # trimmed_mean | median | multi_krum | fedavg
TRIMMED_RATIO = 0.2                     # trim 20% from each end

# ── Malicious Client Detection ─────────────────────
DETECTION_METHOD = "cosine_and_norm"    # cosine_and_norm | krum_score
COSINE_THRESHOLD = 0.5                  # flag if cosine sim < threshold with majority
NORM_SIGMA_THRESHOLD = 2.0              # flag if gradient norm > mean + N*sigma

# ── Differential Privacy ───────────────────────────
DP_ENABLED = True
DP_CLIP_NORM = 1.0                      # max L2 norm for gradient clipping
DP_NOISE_MULTIPLIER = 0.1               # Gaussian noise σ = multiplier * clip_norm / √n
DP_DELTA = 1e-5

# ── Model ──────────────────────────────────────────
VOCAB_SIZE = 5000
EMBEDDING_DIM = 64
HIDDEN_DIM = 128
NUM_CLASSES = 3                         # positive / neutral / negative
MAX_SEQ_LEN = 128

# ── Client Organization Metadata ───────────────────
CLIENT_ORGS = [
    {"id": 1, "name": "St. Mary's Hospital",      "city": "New York",    "color": "#3b82f6", "icon": "🏥"},
    {"id": 2, "name": "Pacific Health Systems",    "city": "Los Angeles", "color": "#10b981", "icon": "🏥"},
    {"id": 3, "name": "Midwest Medical Center",    "city": "Chicago",     "color": "#f59e0b", "icon": "🏥"},
    {"id": 4, "name": "Boston Research Institute",  "city": "Boston",      "color": "#8b5cf6", "icon": "🔬"},
    {"id": 5, "name": "Seattle Analytics Lab",      "city": "Seattle",     "color": "#06b6d4", "icon": "🧪"},
]
