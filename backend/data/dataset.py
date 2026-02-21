"""
Synthetic sentiment dataset generation & non-IID partitioning.

Generates realistic-looking short text reviews with labels and partitions
them across clients in a non-IID fashion to demonstrate federated learning
on heterogeneous data distributions.
"""
from __future__ import annotations
import random
from typing import Dict, List, Tuple

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import train_test_split

# ── Sentence templates ─────────────────────────────
_POSITIVE = [
    "This product is absolutely amazing and exceeded my expectations",
    "Excellent quality and fast delivery, highly recommend to everyone",
    "I love this service, it has completely changed my workflow",
    "Outstanding customer support, they resolved my issue immediately",
    "Best purchase I have made this year, worth every penny",
    "The team did a fantastic job delivering on time with great results",
    "Wonderful experience from start to finish, will use again",
    "This solution is brilliant and solves all our data privacy concerns",
    "Impressive performance and the interface is very user friendly",
    "Highly satisfied with the results, exceeded all our benchmarks",
    "Great value for money with professional grade features included",
    "The quality of service is superb and consistently reliable",
    "Absolutely delighted with how well this works in practice",
    "Revolutionary approach that truly respects user privacy",
    "Seamless integration and the support team is phenomenal",
    "Five stars without hesitation, this is a game changer",
    "Remarkable improvement over the previous version we used",
    "The results speak for themselves, accuracy is outstanding",
    "I recommend this to all colleagues who value data security",
    "Pleasantly surprised by the speed and accuracy of the system",
    "Top notch engineering and thoughtful design throughout",
    "This exceeded our compliance requirements beautifully",
    "An elegant solution to a complex federated learning problem",
    "Truly innovative and well worth the investment",
    "The accuracy improvements have been remarkable for our team",
]

_NEUTRAL = [
    "The product works as described in the documentation",
    "Average performance compared to similar solutions in the market",
    "It does what it says but nothing particularly special",
    "The setup process was straightforward but took some time",
    "Decent solution for the price point though could be improved",
    "Standard features with some interesting additions here and there",
    "The system functions adequately for our basic requirements",
    "Not bad but not exceptional either, meets minimum expectations",
    "Some features are good while others need more development",
    "The documentation is adequate but could use more examples",
    "Moderate improvement over our previous manual process",
    "The interface is functional though the design is somewhat dated",
    "Results are consistent but not significantly better than alternatives",
    "It handles our use case but we expect more features soon",
    "The training process is stable but convergence could be faster",
    "Acceptable accuracy for a first version of the platform",
    "The privacy features are standard for this type of system",
    "Works well enough for our current needs and requirements",
    "The performance is in line with what we expected initially",
    "A reasonable solution though the learning curve is notable",
]

_NEGATIVE = [
    "Terrible experience with constant errors and system crashes",
    "The worst customer service I have ever encountered anywhere",
    "Completely disappointing results that wasted our time and budget",
    "This product fails to deliver on any of its key promises",
    "Extremely slow processing times make this practically unusable",
    "The accuracy is unacceptably low for any production environment",
    "I regret purchasing this as it caused more problems than it solved",
    "Poor documentation and zero support when things go wrong",
    "The system crashed multiple times during critical training runs",
    "Security vulnerabilities were found that the team has not fixed",
    "Unreliable and inconsistent results across different datasets",
    "The privacy claims are misleading and not properly implemented",
    "Frustrated with the lack of transparency in the aggregation process",
    "Data loss occurred during training which is completely unacceptable",
    "The model diverges frequently and produces garbage outputs",
    "Overpriced for the limited functionality actually delivered",
    "Would not recommend to anyone who needs reliable results",
    "The federated approach introduced more problems than it solved",
    "Severe bugs in the client update mechanism caused data corruption",
    "Appalling quality control, clearly not tested before release",
]

LABEL_MAP = {0: "positive", 1: "neutral", 2: "negative"}
LABEL_INV = {"positive": 0, "neutral": 1, "negative": 2}

# ── Augmentation helpers ───────────────────────────
_ADVERBS_POS = ["really", "truly", "absolutely", "incredibly", "very"]
_ADVERBS_NEG = ["extremely", "terribly", "horribly", "painfully", "utterly"]
_CONNECTORS = ["Also,", "Furthermore,", "In addition,", "Moreover,", "Additionally,"]


def _augment(text: str, label: int, rng: random.Random) -> str:
    """Light text augmentation: prefix, suffix, word swap."""
    if rng.random() < 0.3:
        connector = rng.choice(_CONNECTORS)
        text = f"{connector} {text[0].lower()}{text[1:]}"
    if rng.random() < 0.25 and label == 0:
        text = text + " " + rng.choice(["Highly recommended.", "A must try.", "Will buy again."])
    if rng.random() < 0.25 and label == 2:
        text = text + " " + rng.choice(["Stay away.", "Total waste.", "Never again."])
    # Random word duplication/removal for diversity
    words = text.split()
    if len(words) > 5 and rng.random() < 0.2:
        idx = rng.randint(1, len(words) - 2)
        words.insert(idx, words[idx])
    return " ".join(words)


def generate_dataset(
    n_samples: int = 3000,
    seed: int = 42,
) -> Tuple[List[str], List[int]]:
    """Generate a synthetic sentiment dataset."""
    rng = random.Random(seed)
    texts, labels = [], []

    pools = [_POSITIVE, _NEUTRAL, _NEGATIVE]
    # Slightly imbalanced: 40% pos, 33% neutral, 27% neg
    weights = [0.40, 0.33, 0.27]

    for _ in range(n_samples):
        label = rng.choices([0, 1, 2], weights=weights, k=1)[0]
        base = rng.choice(pools[label])
        augmented = _augment(base, label, rng)
        texts.append(augmented)
        labels.append(label)

    return texts, labels


def partition_non_iid(
    labels: np.ndarray,
    num_clients: int = 5,
    alpha: float = 0.5,
    seed: int = 42,
) -> Dict[int, np.ndarray]:
    """
    Dirichlet-based non-IID partition.
    Lower alpha → more heterogeneous.
    Returns {client_id: array_of_sample_indices}.
    """
    rng = np.random.default_rng(seed)
    n_classes = len(np.unique(labels))
    client_indices: Dict[int, List[int]] = {i: [] for i in range(num_clients)}

    for c in range(n_classes):
        class_idx = np.where(labels == c)[0]
        rng.shuffle(class_idx)
        proportions = rng.dirichlet(np.repeat(alpha, num_clients))
        # balance proportions so no client gets 0
        proportions = np.maximum(proportions, 0.02)
        proportions /= proportions.sum()
        splits = (proportions * len(class_idx)).astype(int)
        # fix rounding
        splits[-1] = len(class_idx) - splits[:-1].sum()
        offset = 0
        for client_id in range(num_clients):
            client_indices[client_id].extend(class_idx[offset : offset + splits[client_id]].tolist())
            offset += splits[client_id]

    # Convert to arrays and shuffle within each client
    for cid in client_indices:
        arr = np.array(client_indices[cid])
        rng.shuffle(arr)
        client_indices[cid] = arr

    return client_indices


class FederatedDataset:
    """
    Manages the complete federated dataset:
    - TF-IDF vectorization
    - Non-IID partitioning across clients
    - Train/test splits per client
    """

    def __init__(self, n_samples: int = 3000, num_clients: int = 5, seed: int = 42):
        self.seed = seed
        self.num_clients = num_clients

        # Generate raw data
        texts, labels = generate_dataset(n_samples=n_samples, seed=seed)
        self.raw_texts = texts
        self.labels = np.array(labels)

        # Vectorize
        self.vectorizer = TfidfVectorizer(max_features=5000, stop_words="english")
        self.features = self.vectorizer.fit_transform(texts).toarray().astype(np.float32)
        self.vocab_size = self.features.shape[1]

        # Partition
        self.client_indices = partition_non_iid(
            self.labels, num_clients=num_clients, alpha=0.5, seed=seed
        )

        # Per-client train/test splits
        self.client_train: Dict[int, Tuple[np.ndarray, np.ndarray]] = {}
        self.client_test: Dict[int, Tuple[np.ndarray, np.ndarray]] = {}

        for cid, indices in self.client_indices.items():
            X = self.features[indices]
            y = self.labels[indices]
            if len(indices) > 10:
                X_tr, X_te, y_tr, y_te = train_test_split(
                    X, y, test_size=0.2, random_state=seed, stratify=y if len(np.unique(y)) > 1 else None
                )
            else:
                X_tr, X_te, y_tr, y_te = X, X, y, y
            self.client_train[cid] = (X_tr, y_tr)
            self.client_test[cid] = (X_te, y_te)

        # Global test set (20% holdout)
        all_idx = np.arange(len(self.labels))
        _, test_idx = train_test_split(all_idx, test_size=0.2, random_state=seed)
        self.global_test = (self.features[test_idx], self.labels[test_idx])

    def get_client_data(self, client_id: int):
        """Return (X_train, y_train), (X_test, y_test) for a client (0-indexed)."""
        cid = client_id - 1 if client_id >= 1 else client_id
        return self.client_train[cid], self.client_test[cid]

    def get_global_test(self):
        return self.global_test

    def client_data_size(self, client_id: int) -> int:
        cid = client_id - 1 if client_id >= 1 else client_id
        return len(self.client_indices[cid])

    def client_sentiment_breakdown(self, client_id: int) -> Dict[str, float]:
        cid = client_id - 1 if client_id >= 1 else client_id
        y = self.labels[self.client_indices[cid]]
        total = len(y)
        if total == 0:
            return {"positive": 33.3, "neutral": 33.3, "negative": 33.4}
        return {
            "positive": round(100 * np.sum(y == 0) / total, 1),
            "neutral": round(100 * np.sum(y == 1) / total, 1),
            "negative": round(100 * np.sum(y == 2) / total, 1),
        }
