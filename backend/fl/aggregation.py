"""
Robust aggregation algorithms for federated learning.

Implements: FedAvg, Trimmed Mean, Coordinate-wise Median, Multi-Krum.
All operate on flattened parameter vectors for simplicity, then
reconstruct the state_dict.
"""
from __future__ import annotations
from collections import OrderedDict
from typing import Dict, List, Optional, Tuple

import numpy as np


# ═══════════════════════════════════════════════════
#  FedAvg  (baseline, weighted by data size)
# ═══════════════════════════════════════════════════
def fedavg(
    updates: List[np.ndarray],
    weights: Optional[List[float]] = None,
) -> np.ndarray:
    """
    Federated Averaging: weighted mean of flattened parameter vectors.
    """
    if weights is None:
        weights = [1.0 / len(updates)] * len(updates)
    else:
        total = sum(weights)
        weights = [w / total for w in weights]
    aggregated = np.zeros_like(updates[0])
    for u, w in zip(updates, weights):
        aggregated += w * u
    return aggregated


# ═══════════════════════════════════════════════════
#  Trimmed Mean
# ═══════════════════════════════════════════════════
def trimmed_mean(
    updates: List[np.ndarray],
    trim_ratio: float = 0.2,
) -> np.ndarray:
    """
    Coordinate-wise trimmed mean.
    Removes the top and bottom `trim_ratio` fraction of values per coordinate.
    """
    n = len(updates)
    trim_count = max(1, int(n * trim_ratio))
    if 2 * trim_count >= n:
        trim_count = max(0, (n - 1) // 2)

    stacked = np.stack(updates, axis=0)  # (n, d)
    sorted_updates = np.sort(stacked, axis=0)
    trimmed = sorted_updates[trim_count : n - trim_count]
    return trimmed.mean(axis=0)


# ═══════════════════════════════════════════════════
#  Coordinate-wise Median
# ═══════════════════════════════════════════════════
def coordinate_median(
    updates: List[np.ndarray],
) -> np.ndarray:
    """
    Coordinate-wise median aggregation.
    Robust to up to 50% Byzantine clients.
    """
    stacked = np.stack(updates, axis=0)
    return np.median(stacked, axis=0)


# ═══════════════════════════════════════════════════
#  Multi-Krum
# ═══════════════════════════════════════════════════
def _krum_scores(
    updates: List[np.ndarray],
    num_byzantine: int = 1,
) -> Tuple[np.ndarray, List[float]]:
    """
    Compute Krum scores for each update.
    Score = sum of distances to closest (n - f - 2) neighbours.
    Lower score → more aligned with the majority → more trustworthy.
    """
    n = len(updates)
    f = num_byzantine
    k = max(1, n - f - 2)

    # Pairwise squared distances
    dist_matrix = np.zeros((n, n))
    for i in range(n):
        for j in range(i + 1, n):
            d = np.sum((updates[i] - updates[j]) ** 2)
            dist_matrix[i, j] = d
            dist_matrix[j, i] = d

    scores = []
    for i in range(n):
        dists = np.sort(dist_matrix[i])  # includes self (0)
        scores.append(float(np.sum(dists[1 : k + 1])))  # skip self

    return np.array(scores), scores


def multi_krum(
    updates: List[np.ndarray],
    num_byzantine: int = 1,
    num_select: Optional[int] = None,
) -> np.ndarray:
    """
    Multi-Krum aggregation.
    Selects the `num_select` updates with the lowest Krum scores
    and averages them.
    """
    n = len(updates)
    if num_select is None:
        num_select = max(1, n - num_byzantine)
    num_select = min(num_select, n)

    scores, _ = _krum_scores(updates, num_byzantine)
    selected_idx = np.argsort(scores)[:num_select]

    selected = [updates[i] for i in selected_idx]
    return np.mean(selected, axis=0)


def krum_scores_only(
    updates: List[np.ndarray],
    num_byzantine: int = 1,
) -> List[float]:
    """Return raw Krum scores for detection purposes."""
    _, scores = _krum_scores(updates, num_byzantine)
    return scores


# ═══════════════════════════════════════════════════
#  Staleness-aware weighting (for async FL)
# ═══════════════════════════════════════════════════
def compute_staleness_weights(
    client_rounds: List[int],
    current_round: int,
    decay: float = 0.5,
) -> List[float]:
    """
    Weight each client's update by how stale it is.
    weight_i = decay ^ (current_round - client_round_i)
    """
    weights = []
    for cr in client_rounds:
        staleness = max(0, current_round - cr)
        w = decay ** staleness
        weights.append(w)
    total = sum(weights)
    return [w / total for w in weights] if total > 0 else [1.0 / len(weights)] * len(weights)


# ═══════════════════════════════════════════════════
#  Dispatcher
# ═══════════════════════════════════════════════════
def aggregate(
    method: str,
    updates: List[np.ndarray],
    weights: Optional[List[float]] = None,
    trim_ratio: float = 0.2,
    num_byzantine: int = 1,
) -> np.ndarray:
    """
    Dispatch to the correct aggregation method.
    """
    if len(updates) == 0:
        raise ValueError("No updates to aggregate")
    if len(updates) == 1:
        return updates[0].copy()

    method = method.lower().replace("-", "_")

    if method == "fedavg":
        return fedavg(updates, weights)
    elif method == "trimmed_mean":
        return trimmed_mean(updates, trim_ratio)
    elif method == "median":
        return coordinate_median(updates)
    elif method == "multi_krum":
        return multi_krum(updates, num_byzantine)
    else:
        raise ValueError(f"Unknown aggregation method: {method}")
