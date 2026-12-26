"""XGBoost inference engine, account personalization, and SHAP explainability."""

from __future__ import annotations

from datetime import timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
try:
    from zoneinfo import ZoneInfo

    IST_TZ = ZoneInfo("Asia/Kolkata")
except Exception:
    IST_TZ = timezone(timedelta(hours=5, minutes=30))


def to_ist_series(values: Any) -> pd.Series:
    """Parse UTC/ISO timestamps and convert them cleanly to Asia/Kolkata (IST, UTC+5:30)."""
    series = values if isinstance(values, pd.Series) else pd.Series(values)
    dt = pd.to_datetime(series, errors="coerce", utc=True)
    return dt.dt.tz_convert(IST_TZ)

import joblib
import numpy as np
import pandas as pd
from textblob import TextBlob

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "base_engagement_model.pkl"
FEATURES_PATH = BASE_DIR / "model_features.pkl"
TFIDF_PATH = BASE_DIR / "tfidf_vectorizer.pkl"

CTA_KEYWORDS = (
    "comment",
    "save",
    "share",
    "tag",
    "link in bio",
    "follow",
    "click",
    "dm",
    "bookmark",
    "let me know",
    "drop a",
    "tell me",
    "swipe",
    "grab",
    "?",
)

_CACHED_ARTIFACTS: Optional[Tuple[Any, List[str], Any]] = None
_CACHED_EXPLAINER: Optional[Any] = None


def load_ml_artifacts() -> Tuple[Any, List[str], Any]:
    """Load the serialized XGBoost model, expected feature list, and TF-IDF vectorizer."""
    global _CACHED_ARTIFACTS
    if _CACHED_ARTIFACTS is None:
        model = joblib.load(MODEL_PATH)
        model_features = list(joblib.load(FEATURES_PATH))
        tfidf = joblib.load(TFIDF_PATH)
        _CACHED_ARTIFACTS = (model, model_features, tfidf)
    return _CACHED_ARTIFACTS


def _get_shap_explainer(model: Any) -> Any:
    global _CACHED_EXPLAINER
    if _CACHED_EXPLAINER is None:
        import shap

        _CACHED_EXPLAINER = shap.TreeExplainer(model)
    return _CACHED_EXPLAINER


def compute_account_multiplier(
    posts_df: pd.DataFrame,
    follower_count: int,
    global_baseline: float = 0.043,
) -> float:
    """Compute a personalized engagement multiplier relative to the global baseline.

    Clipped between 0.4 and 3.0 to prevent extreme distortion from small samples.
    """
    if posts_df is None or posts_df.empty or follower_count <= 0 or global_baseline <= 0:
        return 1.0

    likes = pd.to_numeric(posts_df.get("likes", 0), errors="coerce").fillna(0)
    comments = pd.to_numeric(posts_df.get("comments", 0), errors="coerce").fillna(0)
    saves = pd.to_numeric(posts_df.get("saves", 0), errors="coerce").fillna(0)
    shares = pd.to_numeric(posts_df.get("shares", 0), errors="coerce").fillna(0)

    total_interactions = likes + comments + saves + shares
    mean_engagement_rate = float((total_interactions / max(follower_count, 1)).mean())
    raw_multiplier = mean_engagement_rate / global_baseline
    return float(np.clip(raw_multiplier, 0.4, 3.0))


def extract_caption_features(caption: str) -> Dict[str, Any]:
    """Extract NLP and structural features from a draft Instagram caption."""
    text = str(caption or "")
    caption_length = len(text)
    hashtag_count = text.count("#")
    lowered = text.lower()
    has_cta = 1 if any(kw in lowered for kw in CTA_KEYWORDS) else 0

    sentiment_score = 0.0
    if text.strip():
        try:
            sentiment_score = float(TextBlob(text).sentiment.polarity)
        except Exception:
            sentiment_score = 0.0

    return {
        "caption_length": caption_length,
        "hashtag_count": hashtag_count,
        "has_call_to_action": has_cta,
        "sentiment_score": round(sentiment_score, 4),
    }


def compute_content_readiness_score(
    caption: str,
    target_keywords: Optional[List[str]] = None,
) -> int:
    """Compute a transparent 0-100 content quality score for caption diagnostics."""
    feats = extract_caption_features(caption)
    score = 0

    cap_len = feats["caption_length"]
    if 120 <= cap_len <= 700:
        score += 25
    elif 60 <= cap_len < 120 or 700 < cap_len <= 1100:
        score += 15
    elif cap_len >= 20:
        score += 6

    if feats["has_call_to_action"] == 1:
        score += 25

    tags = feats["hashtag_count"]
    if 5 <= tags <= 10:
        score += 25
    elif 3 <= tags <= 15:
        score += 16
    elif 1 <= tags <= 20:
        score += 8

    sent = feats["sentiment_score"]
    if sent >= 0.10:
        score += 10
    elif sent >= 0.0:
        score += 6
    else:
        score += 3

    if target_keywords:
        lowered = str(caption or "").lower()
        hits = sum(1 for kw in target_keywords if kw.lower() in lowered)
        score += min(15, hits * 5)
    else:
        score += 8

    return int(np.clip(score, 0, 100))


def _build_feature_row(
    caption: str,
    media_type: str,
    day_of_week: str,
    post_hour: int,
    follower_count: int,
    model_features: List[str],
) -> Dict[str, float]:
    feats = extract_caption_features(caption)
    followers = max(int(follower_count), 1)
    row_data: Dict[str, float] = {col: 0.0 for col in model_features}

    numeric_mapping = {
        "follower_count": float(followers),
        "caption_length": float(feats["caption_length"]),
        "hashtags_count": float(feats["hashtag_count"]),
        "hashtag_count": float(feats["hashtag_count"]),
        "post_hour": float(post_hour),
        "has_call_to_action": float(feats["has_call_to_action"]),
        "sentiment_score": float(feats["sentiment_score"]),
        "account_type_creator": 1.0,
    }
    for col, val in numeric_mapping.items():
        if col in row_data:
            row_data[col] = val

    media_key = f"media_type_{str(media_type).lower()}"
    day_key = f"day_of_week_{str(day_of_week).lower()}"
    for col in model_features:
        col_lower = col.lower()
        if col_lower == media_key or col_lower == day_key:
            row_data[col] = 1.0

    return row_data


def predict_post_performance(
    caption: str,
    media_type: str,
    day_of_week: str,
    post_hour: int,
    follower_count: int,
    account_multiplier: float = 1.0,
    target_keywords: Optional[List[str]] = None,
    model: Any = None,
    model_features: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Run XGBoost inference scaled by `account_multiplier` to predict post performance."""
    if model is None or model_features is None:
        loaded_model, loaded_features, _ = load_ml_artifacts()
        model = model if model is not None else loaded_model
        model_features = model_features if model_features is not None else loaded_features

    feats = extract_caption_features(caption)
    followers = max(int(follower_count), 1)
    multiplier = float(np.clip(account_multiplier, 0.4, 3.0))

    row_data = _build_feature_row(
        caption=caption,
        media_type=media_type,
        day_of_week=day_of_week,
        post_hour=post_hour,
        follower_count=followers,
        model_features=model_features,
    )
    input_df = pd.DataFrame([row_data], columns=model_features)
    raw_pred = max(0.0, float(model.predict(input_df)[0]))

    engagement_rate = raw_pred * multiplier
    interactions = int(round(engagement_rate * followers))
    likes_plus_saves = int(round(interactions * 0.90))
    reach = max(interactions, int(round(followers * 0.35 + interactions * 10)))

    return {
        "engagement_rate": float(engagement_rate),
        "interactions": interactions,
        "likes_plus_saves": likes_plus_saves,
        "reach": reach,
        "raw_prediction": raw_pred,
        "content_score": compute_content_readiness_score(caption, target_keywords),
        "features": feats,
    }


def _prettify_feature_name(name: str) -> str:
    prefixes = (
        ("content_category_", "Category: "),
        ("traffic_source_", "Traffic: "),
        ("media_type_", "Format: "),
        ("day_of_week_", "Day: "),
        ("performance_bucket_label_", "Bucket: "),
        ("account_type_", "Account: "),
    )
    for prefix, label in prefixes:
        if name.startswith(prefix):
            return label + name[len(prefix) :].replace("_", " ").title()
    return name.replace("_", " ").title()


def compute_shap_importances(
    posts_df: Optional[pd.DataFrame] = None,
    follower_count: int = 1000,
    model: Any = None,
    model_features: Optional[List[str]] = None,
    top_n: int = 10,
    actionable_only: bool = True,
) -> Tuple[pd.DataFrame, str]:
    """Compute real SHAP mean |SHAP value| feature importances using `shap.TreeExplainer`.

    Returns `(df, method_name)` where `method_name` is `"shap.TreeExplainer"`
    (or `"xgboost-gain-fallback"` if SHAP cannot inspect the serialized model).
    """
    if model is None or model_features is None:
        loaded_model, loaded_features, _ = load_ml_artifacts()
        model = model if model is not None else loaded_model
        model_features = model_features if model_features is not None else loaded_features

    # Build a representative matrix from the creator's real synced posts (up to 60 rows).
    rows: List[Dict[str, float]] = []
    if posts_df is not None and not posts_df.empty:
        sample_df = posts_df.head(60).copy()
        timestamps = to_ist_series(sample_df.get("timestamp"))
        for idx, r in sample_df.iterrows():
            ts = timestamps.loc[idx] if idx in timestamps.index else pd.NaT
            day_name = str(ts.day_name()) if pd.notna(ts) else "Wednesday"
            hr = int(ts.hour) if pd.notna(ts) else 18
            rows.append(
                _build_feature_row(
                    caption=str(r.get("caption", "") or ""),
                    media_type=str(r.get("media_type", "image") or "image"),
                    day_of_week=day_name,
                    post_hour=hr,
                    follower_count=max(int(follower_count), 1),
                    model_features=model_features,
                )
            )

    if not rows:
        rows.append(
            _build_feature_row(
                caption="Save this post for your next project! #instagram #creator",
                media_type="reel",
                day_of_week="Wednesday",
                post_hour=18,
                follower_count=max(int(follower_count), 1),
                model_features=model_features,
            )
        )

    X_matrix = pd.DataFrame(rows, columns=model_features, dtype=np.float32)

    method = "shap.TreeExplainer"
    try:
        explainer = _get_shap_explainer(model)
        shap_vals = explainer.shap_values(X_matrix)
        arr = np.asarray(shap_vals, dtype=float)
        if arr.ndim == 3:
            arr = arr[0]
        mean_abs_shap = np.mean(np.abs(arr), axis=0)
        # If every actionable SHAP value collapses to 0, keep exact SHAP values and flag it clearly.
        importances = mean_abs_shap
    except Exception:
        method = "xgboost-gain-fallback"
        importances = np.asarray(model.feature_importances_, dtype=float)

    df = pd.DataFrame(
        {
            "feature": model_features,
            "importance": importances,
        }
    )

    if actionable_only:
        mask = ~(
            df["feature"].str.startswith("post_datetime_")
            | df["feature"].str.startswith("post_date_")
            | df["feature"].str.startswith("performance_bucket_label_")
        )
        df = df[mask]

    df = df.sort_values("importance", ascending=False).head(top_n).copy()
    df["display_name"] = df["feature"].map(_prettify_feature_name)
    df = df.reset_index(drop=True)
    return df, method


def get_feature_importances(
    model: Any = None,
    model_features: Optional[List[str]] = None,
    top_n: int = 12,
    actionable_only: bool = True,
) -> pd.DataFrame:
    """Return top XGBoost gain feature importances as a tidy DataFrame."""
    if model is None or model_features is None:
        loaded_model, loaded_features, _ = load_ml_artifacts()
        model = model if model is not None else loaded_model
        model_features = model_features if model_features is not None else loaded_features

    importances = np.asarray(model.feature_importances_, dtype=float)
    df = pd.DataFrame({"feature": model_features, "importance": importances})
    if actionable_only:
        mask = ~(
            df["feature"].str.startswith("post_datetime_")
            | df["feature"].str.startswith("post_date_")
            | df["feature"].str.startswith("performance_bucket_label_")
        )
        df = df[mask]

    df = df.sort_values("importance", ascending=False).head(top_n).copy()
    df["display_name"] = df["feature"].map(_prettify_feature_name)
    return df.reset_index(drop=True)
