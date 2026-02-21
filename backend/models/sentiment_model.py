"""
PyTorch sentiment analysis model for federated learning.

Lightweight MLP operating on TF-IDF features — fast enough for CPU-based
federated rounds while still being a real, trainable neural network.
"""
from __future__ import annotations
import copy
from typing import Dict, List, OrderedDict

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F


class SentimentMLP(nn.Module):
    """
    Simple 3-layer MLP for 3-class sentiment classification.
    Input: TF-IDF feature vector (vocab_size)
    Output: logits for [positive, neutral, negative]
    """

    def __init__(self, input_dim: int = 5000, hidden_dim: int = 128, num_classes: int = 3):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(input_dim, hidden_dim),
            nn.BatchNorm1d(hidden_dim),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(hidden_dim, hidden_dim // 2),
            nn.BatchNorm1d(hidden_dim // 2),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(hidden_dim // 2, num_classes),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


def get_model_params(model: nn.Module) -> OrderedDict:
    """Return a deep copy of model state_dict."""
    return copy.deepcopy(model.state_dict())


def set_model_params(model: nn.Module, params: OrderedDict) -> None:
    """Load parameters into model."""
    model.load_state_dict(params)


def flatten_params(state_dict: OrderedDict) -> np.ndarray:
    """Flatten all parameters into a single 1-D numpy array."""
    parts = []
    for key in sorted(state_dict.keys()):
        parts.append(state_dict[key].cpu().numpy().flatten())
    return np.concatenate(parts)


def unflatten_params(flat: np.ndarray, reference: OrderedDict) -> OrderedDict:
    """Restore a flattened array back into a state_dict using reference shapes."""
    new_dict = OrderedDict()
    offset = 0
    for key in sorted(reference.keys()):
        shape = reference[key].shape
        numel = reference[key].numel()
        chunk = flat[offset : offset + numel].reshape(shape)
        new_dict[key] = torch.tensor(chunk, dtype=reference[key].dtype)
        offset += numel
    return new_dict


def compute_gradient(before: OrderedDict, after: OrderedDict) -> OrderedDict:
    """Compute parameter delta (gradient proxy): after - before."""
    grad = OrderedDict()
    for key in sorted(before.keys()):
        grad[key] = after[key] - before[key]
    return grad


def apply_gradient(base: OrderedDict, gradient: OrderedDict, lr: float = 1.0) -> OrderedDict:
    """Apply a gradient update to base parameters: base + lr * gradient."""
    updated = OrderedDict()
    for key in sorted(base.keys()):
        updated[key] = base[key] + lr * gradient[key]
    return updated
