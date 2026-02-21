"""
Pydantic schemas for API request / response validation.
"""
from __future__ import annotations
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


# ── Auth ───────────────────────────────────────────
class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserInfo"

class UserInfo(BaseModel):
    name: str
    email: str
    picture: str = ""
    role: str            # "admin" | "client"
    client_id: Optional[int] = None

class DemoLoginRequest(BaseModel):
    role: str            # "admin" | "client"
    client_id: Optional[int] = 1

class GoogleLoginRequest(BaseModel):
    credential: str
    role: str
    client_id: Optional[int] = 1


# ── Metrics ────────────────────────────────────────
class GlobalMetrics(BaseModel):
    total_clients: int
    active_clients: int
    global_accuracy: float
    total_rounds: int
    total_data_points: int
    avg_training_time: str
    model_version: str
    last_updated: str

class ClientMetrics(BaseModel):
    id: int
    name: str
    city: str
    color: str
    icon: str
    data_size: int
    local_rounds: int
    accuracy: float
    loss: float
    status: str
    last_active: str
    sentiment_breakdown: Dict[str, float]


# ── Training ───────────────────────────────────────
class TrainRequest(BaseModel):
    epochs: int = 10
    learning_rate: float = 0.01
    batch_size: int = 32
    apply_dp: bool = True

class TrainStatus(BaseModel):
    client_id: int
    status: str          # "idle" | "training" | "completed" | "failed"
    current_epoch: int = 0
    total_epochs: int = 0
    accuracy: float = 0.0
    loss: float = 0.0
    elapsed_seconds: float = 0.0
    dp_epsilon: Optional[float] = None

class TrainingRecord(BaseModel):
    id: int
    date: str
    epochs: int
    accuracy: float
    loss: float
    duration: str
    status: str
    client_name: Optional[str] = None
    client_city: Optional[str] = None
    client_color: Optional[str] = None


# ── Curves / Charts ───────────────────────────────
class AccuracyCurve(BaseModel):
    labels: List[str]
    accuracy: List[float]
    loss: List[float]

class ClientComparison(BaseModel):
    labels: List[str]
    accuracy: List[float]
    data_size: List[int]
    rounds: List[int]
    colors: List[str]

class SentimentDistribution(BaseModel):
    positive: float
    neutral: float
    negative: float


# ── Malicious Detection ───────────────────────────
class MaliciousAlert(BaseModel):
    client_id: int
    client_name: str
    severity: str        # "high" | "moderate" | "low"
    sigma_score: float
    description: str
    timestamp: str
    flagged: bool = True

class DetectionSummary(BaseModel):
    monitoring_active: bool = True
    method: str
    threshold: float
    last_scan: str
    flagged_count: int
    total_clients: int
    alerts: List[MaliciousAlert]
    clean_clients: List[Dict[str, Any]]


# ── Activity Feed ─────────────────────────────────
class ActivityItem(BaseModel):
    id: int
    type: str            # "training" | "join" | "aggregate" | "upload" | "alert"
    client: str
    message: str
    time: str
    icon: str


# ── Aggregation ───────────────────────────────────
class AggregationResult(BaseModel):
    round_number: int
    method: str
    participants: int
    global_accuracy: float
    global_loss: float
    timestamp: str
    privacy_budget_spent: Optional[float] = None


# ── Privacy Report ────────────────────────────────
class PrivacyReport(BaseModel):
    dp_enabled: bool
    clip_norm: float
    noise_multiplier: float
    total_epsilon: float
    total_delta: float
    rounds_completed: int
    per_round_epsilon: float
