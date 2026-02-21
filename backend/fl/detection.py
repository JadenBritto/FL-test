"""
Malicious client detection for federated learning.

Implements three complementary strategies:
1. **Cosine-similarity** – flag updates that point away from the majority.
2. **Gradient-norm anomaly** – flag updates whose L2 norm deviates
   beyond a σ-threshold from the cohort.
3. **Multi-Krum score** – reuse Krum scoring from aggregation.py to
   identify outliers.

The `detect_malicious` dispatcher runs all enabled detectors and
returns a unified report per client.
"""
from __future__ import annotations
from typing import Dict, List, Optional, Tuple

import math
import numpy as np

from fl.aggregation import krum_scores_only


# ═══════════════════════════════════════════════════
#  1. Cosine-Similarity Detector
# ═══════════════════════════════════════════════════
def _cosine_sim(a: np.ndarray, b: np.ndarray) -> float:
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(np.dot(a, b) / (norm_a * norm_b))


def cosine_similarity_detection(
    updates: Dict[int, np.ndarray],
    threshold: float = 0.0,
) -> Dict[int, dict]:
    """
    Compute pairwise cosine similarity of each update against the mean
    of all other updates.

    Returns {client_id: {"cosine_sim": float, "flagged": bool}} for each
    client where similarity < threshold.
    """
    ids = sorted(updates.keys())
    if len(ids) < 2:
        return {cid: {"cosine_sim": 1.0, "flagged": False} for cid in ids}

    all_vecs = np.stack([updates[cid] for cid in ids])
    mean_vec = all_vecs.mean(axis=0)
    results: Dict[int, dict] = {}

    for idx, cid in enumerate(ids):
        leave_one_out_mean = (mean_vec * len(ids) - all_vecs[idx]) / (len(ids) - 1)
        sim = _cosine_sim(all_vecs[idx], leave_one_out_mean)
        results[cid] = {
            "cosine_sim": round(sim, 4),
            "flagged": sim < threshold,
        }
    return results


# ═══════════════════════════════════════════════════
#  2. Gradient-Norm Anomaly Detector
# ═══════════════════════════════════════════════════
def gradient_norm_detection(
    updates: Dict[int, np.ndarray],
    sigma_threshold: float = 2.0,
) -> Dict[int, dict]:
    """
    Flag clients whose update L2 norm deviates more than
    `sigma_threshold` standard deviations from the cohort mean.
    """
    ids = sorted(updates.keys())
    norms = {cid: float(np.linalg.norm(updates[cid])) for cid in ids}
    norm_vals = list(norms.values())

    mean_norm = np.mean(norm_vals)
    std_norm = np.std(norm_vals) if len(norm_vals) > 1 else 1e-8

    results: Dict[int, dict] = {}
    for cid in ids:
        deviation = abs(norms[cid] - mean_norm) / max(std_norm, 1e-8)
        results[cid] = {
            "grad_norm": round(norms[cid], 4),
            "mean_norm": round(float(mean_norm), 4),
            "std_norm": round(float(std_norm), 4),
            "sigma_deviation": round(deviation, 2),
            "flagged": deviation > sigma_threshold,
        }
    return results


# ═══════════════════════════════════════════════════
#  3. Multi-Krum Score Detector
# ═══════════════════════════════════════════════════
def krum_score_detection(
    updates: Dict[int, np.ndarray],
    num_byzantine: int = 1,
    score_threshold: Optional[float] = None,
) -> Dict[int, dict]:
    """
    Use Krum distance scores to detect outliers.
    Clients with scores > mean + 2σ (or custom threshold) are flagged.
    """
    ids = sorted(updates.keys())
    if len(ids) < 3:
        return {cid: {"krum_score": 0.0, "flagged": False} for cid in ids}

    vecs = [updates[cid] for cid in ids]
    scores = krum_scores_only(vecs, max(0, len(vecs) - num_byzantine - 2))

    mean_score = float(np.mean(scores))
    std_score = float(np.std(scores)) if len(scores) > 1 else 1e-8

    if score_threshold is None:
        score_threshold = mean_score + 2 * std_score

    results: Dict[int, dict] = {}
    for idx, cid in enumerate(ids):
        results[cid] = {
            "krum_score": round(float(scores[idx]), 4),
            "mean_score": round(mean_score, 4),
            "threshold": round(score_threshold, 4),
            "flagged": float(scores[idx]) > score_threshold,
        }
    return results


# ═══════════════════════════════════════════════════
#  Unified Detector
# ═══════════════════════════════════════════════════
def detect_malicious(
    updates: Dict[int, np.ndarray],
    client_names: Optional[Dict[int, str]] = None,
    *,
    cosine_threshold: float = 0.0,
    sigma_threshold: float = 2.0,
    num_byzantine: int = 1,
    methods: Optional[List[str]] = None,
) -> List[dict]:
    """
    Run all (or selected) detection methods and return a unified report.

    Parameters
    ----------
    updates : {client_id: flattened_gradient_or_update}
    client_names : optional mapping from client_id to human-readable name
    cosine_threshold : similarity below this ⇒ flagged
    sigma_threshold  : norm deviation beyond this σ ⇒ flagged
    num_byzantine    : assumed number of Byzantine clients (for Krum)
    methods          : subset of ["cosine", "norm", "krum"] — default all

    Returns
    -------
    List of dicts with detection results per client, sorted by risk.
    """
    if methods is None:
        methods = ["cosine", "norm", "krum"]

    ids = sorted(updates.keys())
    if client_names is None:
        client_names = {cid: f"Client {cid}" for cid in ids}

    # Run detectors
    cosine_results = (
        cosine_similarity_detection(updates, cosine_threshold)
        if "cosine" in methods
        else {}
    )
    norm_results = (
        gradient_norm_detection(updates, sigma_threshold)
        if "norm" in methods
        else {}
    )
    krum_results = (
        krum_score_detection(updates, num_byzantine)
        if "krum" in methods
        else {}
    )

    # Merge
    report = []
    for cid in ids:
        flags = 0
        total_checks = 0
        detail: dict = {
            "client_id": cid,
            "client_name": client_names.get(cid, f"Client {cid}"),
        }

        if cid in cosine_results:
            detail["cosine_sim"] = cosine_results[cid]["cosine_sim"]
            detail["cosine_flagged"] = cosine_results[cid]["flagged"]
            flags += int(cosine_results[cid]["flagged"])
            total_checks += 1

        if cid in norm_results:
            detail["grad_norm"] = norm_results[cid]["grad_norm"]
            detail["sigma_deviation"] = norm_results[cid]["sigma_deviation"]
            detail["norm_flagged"] = norm_results[cid]["flagged"]
            flags += int(norm_results[cid]["flagged"])
            total_checks += 1

        if cid in krum_results:
            detail["krum_score"] = krum_results[cid]["krum_score"]
            detail["krum_flagged"] = krum_results[cid]["flagged"]
            flags += int(krum_results[cid]["flagged"])
            total_checks += 1

        # Risk assessment
        if total_checks == 0:
            risk = "Unknown"
        elif flags == 0:
            risk = "Safe"
        elif flags == 1:
            risk = "Warning"
        else:
            risk = "High Risk"

        detail["flags_triggered"] = flags
        detail["total_checks"] = total_checks
        detail["risk_level"] = risk
        detail["detection_method"] = " + ".join(
            m.title() for m in methods
        )

        report.append(detail)

    # Sort by risk (High Risk first)
    risk_order = {"High Risk": 0, "Warning": 1, "Unknown": 2, "Safe": 3}
    report.sort(key=lambda x: risk_order.get(x["risk_level"], 99))

    # Ensure all values are JSON-safe Python natives (no numpy types)
    def _native(v):
        if isinstance(v, (np.bool_, np.integer)):
            return int(v)
        if isinstance(v, np.floating):
            f = float(v)
            if math.isnan(f) or math.isinf(f):
                return None
            return f
        return v

    report = [{k: _native(v) for k, v in d.items()} for d in report]

    return report
