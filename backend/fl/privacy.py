"""
Differential privacy utilities for federated learning.

Implements:
- Per-sample gradient clipping  (L2 norm bound)
- Gaussian noise addition       (calibrated to privacy budget)
- Privacy accounting             (simple Rényi-DP / advanced composition)
"""
from __future__ import annotations
from collections import OrderedDict
from typing import Optional

import math
import numpy as np
import torch


# ═══════════════════════════════════════════════════
#  Gradient Clipping
# ═══════════════════════════════════════════════════
def clip_gradient(
    gradient: np.ndarray,
    clip_norm: float = 1.0,
) -> np.ndarray:
    """
    Clip the L2 norm of a flattened gradient vector.
    grad_clipped = grad * min(1, clip_norm / ||grad||_2)
    """
    grad_norm = np.linalg.norm(gradient)
    if grad_norm > clip_norm:
        gradient = gradient * (clip_norm / grad_norm)
    return gradient


def clip_state_dict_gradient(
    gradient: OrderedDict,
    clip_norm: float = 1.0,
) -> OrderedDict:
    """Clip gradient stored as state_dict."""
    # Flatten → clip → unflatten
    parts = []
    shapes = {}
    for key in sorted(gradient.keys()):
        arr = gradient[key].cpu().numpy().flatten()
        shapes[key] = (gradient[key].shape, len(arr))
        parts.append(arr)
    flat = np.concatenate(parts)
    clipped = clip_gradient(flat, clip_norm)

    # Reconstruct
    result = OrderedDict()
    offset = 0
    for key in sorted(gradient.keys()):
        shape, numel = shapes[key]
        result[key] = torch.tensor(clipped[offset : offset + numel].reshape(shape))
        offset += numel
    return result


# ═══════════════════════════════════════════════════
#  Noise Addition
# ═══════════════════════════════════════════════════
def add_gaussian_noise(
    gradient: np.ndarray,
    clip_norm: float = 1.0,
    noise_multiplier: float = 0.1,
    seed: Optional[int] = None,
) -> np.ndarray:
    """
    Add calibrated Gaussian noise to a clipped gradient.
    noise ~ N(0, (noise_multiplier * clip_norm)^2 * I)
    """
    rng = np.random.default_rng(seed)
    sigma = noise_multiplier * clip_norm
    noise = rng.normal(0, sigma, size=gradient.shape)
    return gradient + noise


# ═══════════════════════════════════════════════════
#  Privacy Accounting (simple composition)
# ═══════════════════════════════════════════════════
class PrivacyAccountant:
    """
    Tracks cumulative privacy expenditure using simple advanced composition.

    For Gaussian mechanism:
      ε per round ≈ clip_norm / (noise_multiplier * clip_norm) * √(2 * ln(1.25/δ))
                   = √(2 * ln(1.25/δ)) / noise_multiplier

    Total ε after T rounds (advanced composition):
      ε_total ≈ √(2T * ln(1/δ)) * ε_round + T * ε_round * (e^ε_round - 1)
    
    We use the simpler: ε_total ≈ ε_round * √T  (RDP-style bound)
    """

    def __init__(
        self,
        noise_multiplier: float = 0.1,
        clip_norm: float = 1.0,
        delta: float = 1e-5,
    ):
        self.noise_multiplier = noise_multiplier
        self.clip_norm = clip_norm
        self.delta = delta
        self.rounds_completed = 0

        # ε per round (Gaussian mechanism)
        if noise_multiplier > 0:
            self.eps_per_round = math.sqrt(2 * math.log(1.25 / delta)) / noise_multiplier
        else:
            self.eps_per_round = float("inf")

    def step(self):
        """Record one round of training."""
        self.rounds_completed += 1

    @property
    def total_epsilon(self) -> float:
        """Cumulative ε using RDP-style √T composition."""
        if self.rounds_completed == 0:
            return 0.0
        return self.eps_per_round * math.sqrt(self.rounds_completed)

    @property
    def total_delta(self) -> float:
        return self.delta * self.rounds_completed

    def report(self) -> dict:
        return {
            "dp_enabled": True,
            "clip_norm": self.clip_norm,
            "noise_multiplier": self.noise_multiplier,
            "total_epsilon": round(self.total_epsilon, 4),
            "total_delta": round(self.total_delta, 8),
            "rounds_completed": self.rounds_completed,
            "per_round_epsilon": round(self.eps_per_round, 4),
        }


def apply_dp_to_gradient(
    gradient: np.ndarray,
    clip_norm: float = 1.0,
    noise_multiplier: float = 0.1,
    seed: Optional[int] = None,
) -> np.ndarray:
    """
    Full DP pipeline: clip → add noise.
    """
    clipped = clip_gradient(gradient, clip_norm)
    noised = add_gaussian_noise(clipped, clip_norm, noise_multiplier, seed)
    return noised
