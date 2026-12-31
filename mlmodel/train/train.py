"""Reproducible offline training. Run from mlmodel with python train/train.py."""

import csv
import gzip
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlsplit

import joblib
import numpy as np
import sklearn
from sklearn.feature_extraction.text import HashingVectorizer, TfidfVectorizer
from sklearn.linear_model import LogisticRegression, SGDClassifier
from sklearn.metrics import confusion_matrix, precision_recall_fscore_support
from sklearn.model_selection import GroupShuffleSplit

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.utils.preprocess import (
    domain_group,
    host_features,
    normalize_domain,
    preprocess_text,
)

DATA = ROOT / "datasets"
MODELS = ROOT / "app" / "models"
SEED = 42
VERSION = "3.0"
FILES = {"link": "links", "email": "emails", "doc": "documents"}


def originals(kind):
    # The original documents file mixes CSV/TSV, with a second header mid-file.
    with (DATA / (FILES[kind] + ".csv")).open(encoding="utf-8-sig") as stream:
        for number, line in enumerate(stream, 1):
            if not line.strip():
                continue
            row = line.rstrip().rsplit("\t", 1) if "\t" in line else next(csv.reader([line]))
            if row[-1] == "label":
                continue
            if row[-1] not in ("0", "1") or not row[0].strip():
                raise ValueError(f"Invalid {kind} example at line {number}")
            if kind == "link":
                host = urlsplit(row[0] if "://" in row[0] else "//" + row[0]).hostname
                yield normalize_domain(host), int(row[-1])
            else:
                # Identical message bodies under different addresses count once.
                yield preprocess_text(row[0]), int(row[-1])


def additions(kind):
    if kind == "link":
        with gzip.open(DATA / "phiusiil_domains.csv.gz", "rt", encoding="ascii") as f:
            for row in csv.DictReader(f):
                yield row["domain"].replace("[.]", "."), int(row["label"]), None
    else:
        with (DATA / f"synthetic_{kind}.csv").open(encoding="utf-8") as f:
            for row in csv.DictReader(f):
                yield preprocess_text(row["text_content"]), int(row["label"]), row["family"]


def group_texts(texts, families):
    """Keep generated pairs together and merge near-duplicate original templates."""
    # Use character shingles solely to build groups, never as fitted features.
    representatives = []
    groups = []
    for text in texts:
        if text in families:
            groups.append("scenario-" + families[text])
            continue
        grams = {text[i : i + 4] for i in range(len(text) - 3)}
        for i, ref in enumerate(representatives):
            if len(grams & ref) >= 0.55 * max(len(grams), len(ref)):
                groups.append(f"original-{i}")
                break
        else:
            groups.append(f"original-{len(representatives)}")
            representatives.append(grams)
    return groups


def dataset(kind):
    rows = list(originals(kind))
    labels = defaultdict(set)
    families = {}
    for sample, label in rows:
        labels[sample].add(label)
    baseline = len(labels)
    added = 0
    for sample, label, family in additions(kind):
        labels[sample].add(label)
        added += 1
        if family:
            families[sample] = family
    texts = sorted(t for t, values in labels.items() if len(values) == 1)
    y = np.array([next(iter(labels[t])) for t in texts])
    groups = [domain_group(t) for t in texts] if kind == "link" else group_texts(texts, families)
    counts = {
        "original_rows": len(rows),
        "original_unique": baseline,
        "supplement_rows": added,
        "excluded_conflicts": len(labels) - len(texts),
        "unique": len(texts),
        "phishing": int((y == 0).sum()),
        "legitimate": int(y.sum()),
        "groups": len(set(groups)),
    }
    return texts, y, np.array(groups), counts


def train(kind):
    texts, labels, groups, counts = dataset(kind)
    split = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED)
    fit, test = next(split.split(texts, labels, groups))
    assert set(groups[fit]).isdisjoint(groups[test])
    assert set(labels[fit]) == set(labels[test]) == {0, 1}
    if kind == "link":
        vectorizer = HashingVectorizer(
            analyzer="char_wb",
            ngram_range=(3, 5),
            n_features=2**18,
            alternate_sign=False,
            dtype=np.float32,
        )
        model = SGDClassifier(
            loss="log_loss",
            alpha=0.00001,
            max_iter=40,
            average=True,
            random_state=SEED,
            class_weight="balanced",
        )
    else:
        vectorizer = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, max_features=20000)
        model = LogisticRegression(C=6, solver="liblinear", random_state=SEED)
    # Temper highly repeated host families and hand-written templates.
    freq = Counter(groups[fit])
    weights = np.array([1 / math.sqrt(freq[g]) for g in groups[fit]], dtype=np.float32)
    weights /= weights.mean()
    if kind == "link":
        texts = [host_features(t) for t in texts]
    train_x = vectorizer.fit_transform(texts[i] for i in fit)
    model.fit(train_x, labels[fit], sample_weight=weights)
    test_x = vectorizer.transform(texts[i] for i in test)
    pred = model.predict(test_x)
    precision, recall, f1, _ = precision_recall_fscore_support(
        labels[test], pred, average="binary", pos_label=0, zero_division=0
    )
    tp, fn, fp, tn = confusion_matrix(labels[test], pred, labels=[0, 1]).ravel().tolist()
    metrics = {
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "true_positive": tp,
        "false_negative": fn,
        "false_positive": fp,
        "true_negative": tn,
    }
    report = {
        "kind": kind,
        "version": VERSION,
        "algorithm": type(model).__name__,
        "sklearn": sklearn.__version__,
        "seed": SEED,
        **counts,
        "train": len(fit),
        "test": len(test),
        "held_out_groups": len(set(groups[test])),
        "metrics": metrics,
        "source": "PhiUSIIL" if kind == "link" else "Synthetic scenarios",
    }
    MODELS.mkdir(parents=True, exist_ok=True)
    for suffix, obj in [("model", model), ("vectorizer", vectorizer)]:
        joblib.dump(obj, MODELS / f"{kind}_{suffix}.pkl", compress=3)
    (MODELS / f"{kind}_metadata.json").write_text(
        json.dumps(report, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(report), flush=True)


if __name__ == "__main__":
    for name in sys.argv[1:] or FILES:
        if name not in FILES:
            raise SystemExit("Expected one of: link email doc")
        train(name)
