"""Load versioned, local model artifacts once per worker."""

import json
from pathlib import Path

import joblib
import sklearn

from app.utils.preprocess import host_features, preprocess_text

DIRECTORY = Path(__file__).resolve().parents[1] / "models"


class Detector:
    def __init__(self, kind: str):
        self.kind = kind
        self.report = json.loads((DIRECTORY / f"{kind}_metadata.json").read_text(encoding="utf-8"))
        if self.report["sklearn"] != sklearn.__version__:
            raise RuntimeError(
                f"Install scikit-learn {self.report['sklearn']} or retrain the models."
            )
        self.model = joblib.load(DIRECTORY / f"{kind}_model.pkl")
        self.vectorizer = joblib.load(DIRECTORY / f"{kind}_vectorizer.pkl")
        self.positive = list(self.model.classes_).index(0)
        self.predict(["example.org"])  # fail startup for incompatible artifacts

    def predict(self, samples: list[str]) -> list[tuple[float, int]]:
        if not samples:
            return []
        convert = host_features if self.kind == "link" else preprocess_text
        x = self.vectorizer.transform(convert(t) for t in samples)
        probs = self.model.predict_proba(x)[:, self.positive]
        return [(float(p), int(n)) for p, n in zip(probs, x.getnnz(axis=1))]


DETECTORS = {kind: Detector(kind) for kind in ("link", "email", "doc")}
