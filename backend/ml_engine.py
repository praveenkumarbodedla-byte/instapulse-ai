"""XGBoost inference engine, account personalization, and SHAP explainability."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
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
    "send this",
    "?",
)

SAVE_SHARE_CTA_KEYWORDS = (
    "save",
    "bookmark",
    "share",
    "send this",
    "keep this",
    "revisit",
    "come back",
)

HOOK_POWER_WORDS = (
    "stop",
    "wait",
    "secret",
    "mistake",
    "nobody",
    "never",
    "don't",
    "dont",
    "pov",
    "why",
    "how",
    "before",
    "hidden",
    "trick",
    "truth",
    "watch",
    "here's",
    "heres",
    "instant",
    "actually",
)

GLOBAL_BASELINE_REACH = 830.0
MULTIPLIER_MIN = 0.10
MULTIPLIER_MAX = 3.0
NEW_ACCOUNT_MULTIPLIER = 0.15
MODEL_FLAT_RAW_REF = 0.047628

import hashlib
import threading

_CACHED_ARTIFACTS: Optional[Tuple[Any, List[str], Any]] = None
_CACHED_EXPLAINER: Optional[Any] = None
_ARTIFACTS_LOCK = threading.Lock()
_SHAP_CACHE_LOCK = threading.Lock()
_SHAP_RESULT_CACHE: Dict[str, Tuple[pd.DataFrame, pd.DataFrame, str]] = {}
_GAIN_CACHE: Dict[Tuple[int, bool], pd.DataFrame] = {}
_SHAP_CACHE_MAX = 24


def load_ml_artifacts() -> Tuple[Any, List[str], Any]:
    """Load the serialized XGBoost model, expected feature list, and TF-IDF vectorizer (cached)."""
    global _CACHED_ARTIFACTS
    if _CACHED_ARTIFACTS is None:
        with _ARTIFACTS_LOCK:
            if _CACHED_ARTIFACTS is None:
                model = joblib.load(MODEL_PATH)
                model_features = list(joblib.load(FEATURES_PATH))
                tfidf = joblib.load(TFIDF_PATH)
                _CACHED_ARTIFACTS = (model, model_features, tfidf)
    return _CACHED_ARTIFACTS


def _get_shap_explainer(model: Any) -> Any:
    global _CACHED_EXPLAINER
    if _CACHED_EXPLAINER is None:
        with _ARTIFACTS_LOCK:
            if _CACHED_EXPLAINER is None:
                import shap

                _CACHED_EXPLAINER = shap.TreeExplainer(model)
    return _CACHED_EXPLAINER


def warm_ml_caches_async() -> None:
    """Warm SHAP TreeExplainer in a background daemon thread so Render binds $PORT immediately."""
    def _warm() -> None:
        try:
            model, _features, _tfidf = load_ml_artifacts()
            _get_shap_explainer(model)
            get_feature_importances(model=model, model_features=_features, top_n=10, actionable_only=True)
        except Exception:
            pass

    threading.Thread(target=_warm, daemon=True).start()


def compute_account_multiplier_with_source(
    posts_df: pd.DataFrame,
    follower_count: int,
    global_baseline: float = 0.043,
) -> Tuple[float, str]:
    """Compute calibrated account multiplier AND report whether real `reach` was used.

    Returns `(multiplier, source)` where `source` is one of:
      - `"actual_reach"` (uses real measured Meta Graph API `reach` — separate from `views`)
      - `"engagement_estimate"` (fallback when `reach` is unavailable/0)
      - `"default_baseline"` (0 posts and 0 followers)
    """
    followers = max(int(follower_count or 0), 0)

    if posts_df is None or posts_df.empty:
        if followers <= 0:
            return NEW_ACCOUNT_MULTIPLIER, "default_baseline"
        est_reach = max(int(followers * 0.25), 35)
        return float(np.clip(est_reach / GLOBAL_BASELINE_REACH, MULTIPLIER_MIN, MULTIPLIER_MAX)), "engagement_estimate"

    reach_series = posts_df["reach"] if "reach" in posts_df.columns else pd.Series(0, index=posts_df.index)
    reach_avail_series = (
        posts_df["reach_available"]
        if "reach_available" in posts_df.columns
        else pd.Series(False, index=posts_df.index)
    )
    likes_series = posts_df["likes"] if "likes" in posts_df.columns else pd.Series(0, index=posts_df.index)
    comments_series = posts_df["comments"] if "comments" in posts_df.columns else pd.Series(0, index=posts_df.index)

    reach_col = pd.to_numeric(reach_series, errors="coerce").fillna(0)
    reach_avail_col = reach_avail_series.astype(bool)
    likes_col = pd.to_numeric(likes_series, errors="coerce").fillna(0)
    comments_col = pd.to_numeric(comments_series, errors="coerce").fillna(0)

    # Prefer strictly actual measured `reach` when available (>0). Never confuse `views` with `reach`.
    real_reaches = [
        float(r)
        for r, avail in zip(reach_col, reach_avail_col)
        if avail and float(r) > 0
    ]
    if real_reaches:
        mean_real = float(np.mean(real_reaches))
        raw_multiplier = mean_real / GLOBAL_BASELINE_REACH
        return float(np.clip(raw_multiplier, MULTIPLIER_MIN, MULTIPLIER_MAX)), "actual_reach"

    # Legacy DataFrames without `reach_available` flag: still honor positive `reach`.
    if "reach_available" not in posts_df.columns:
        pos_reaches = [float(r) for r in reach_col if float(r) > 0]
        if pos_reaches:
            mean_real = float(np.mean(pos_reaches))
            raw_multiplier = mean_real / GLOBAL_BASELINE_REACH
            return float(np.clip(raw_multiplier, MULTIPLIER_MIN, MULTIPLIER_MAX)), "actual_reach"

    follower_floor = int(followers * 0.25)
    est_reaches = [
        float(max(int(l) * 85 + int(c) * 120 + 35, follower_floor))
        for l, c in zip(likes_col, comments_col)
    ]
    mean_effective_reach = float(np.mean(est_reaches)) if est_reaches else 35.0
    raw_multiplier = mean_effective_reach / GLOBAL_BASELINE_REACH
    return float(np.clip(raw_multiplier, MULTIPLIER_MIN, MULTIPLIER_MAX)), "engagement_estimate"


def compute_account_multiplier(
    posts_df: pd.DataFrame,
    follower_count: int,
    global_baseline: float = 0.043,
) -> float:
    """Compute an empirically calibrated account multiplier relative to the 830 baseline reach."""
    multiplier, _source = compute_account_multiplier_with_source(
        posts_df, follower_count, global_baseline=global_baseline
    )
    return multiplier


def extract_caption_features(caption: str) -> Dict[str, Any]:
    """Extract NLP and structural features from a draft Instagram caption."""
    text = str(caption or "")
    first_line = text.strip().split("\n")[0].strip() if text.strip() else ""
    first_lower = first_line.lower()
    caption_length = len(text)
    hashtag_count = text.count("#")
    lowered = text.lower()
    has_cta = 1 if any(kw in lowered for kw in CTA_KEYWORDS) else 0
    has_save_share_cta = 1 if any(kw in lowered for kw in SAVE_SHARE_CTA_KEYWORDS) else 0
    has_strong_hook = (
        1
        if (
            20 <= len(first_line) <= 120
            and (
                any(pw in first_lower for pw in HOOK_POWER_WORDS)
                or any(ch.isdigit() for ch in first_line)
                or "?" in first_line
                or "!" in first_line
                or ":" in first_line
                or "—" in first_line
            )
        )
        else 0
    )
    line_count = len([ln for ln in text.split("\n") if ln.strip()])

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
        "has_save_share_cta": has_save_share_cta,
        "has_strong_hook": has_strong_hook,
        "line_count": line_count,
        "sentiment_score": round(sentiment_score, 4),
    }


def compute_content_readiness_score(
    caption: str,
    target_keywords: Optional[List[str]] = None,
) -> int:
    """Compute a nuanced 0-100 Post Virality Score scaled against peak potential (never stuck at 100)."""
    feats = extract_caption_features(caption)
    score = 8  # modest floor for any non-empty attempt
    if not str(caption or "").strip():
        return 0

    # 1. Opening hook quality (up to 22 pts)
    if feats["has_strong_hook"]:
        score += 20
    elif feats["caption_length"] >= 40:
        score += 7

    # 2. Save/Share vs generic CTA (up to 22 pts)
    if feats["has_save_share_cta"] and "?" in str(caption or ""):
        score += 20
    elif feats["has_save_share_cta"]:
        score += 16
    elif feats["has_call_to_action"]:
        score += 10

    # 3. Scannable length & formatting (up to 16 pts)
    cap_len = feats["caption_length"]
    if 160 <= cap_len <= 700:
        score += 12
    elif 90 <= cap_len < 160 or 700 < cap_len <= 1100:
        score += 8
    elif cap_len >= 35:
        score += 4
    if feats["line_count"] >= 3:
        score += 4

    # 4. Hashtag balance (up to 14 pts)
    tags = feats["hashtag_count"]
    if 5 <= tags <= 9:
        score += 13
    elif 3 <= tags <= 12:
        score += 9
    elif 1 <= tags <= 15:
        score += 4

    # 5. Niche keyword alignment (up to 12 pts)
    if target_keywords:
        lowered = str(caption or "").lower()
        hits = sum(1 for kw in target_keywords if kw.lower() in lowered)
        score += min(12, hits * 4)
    else:
        score += 4

    # 6. Sentiment / energy polarity (up to 6 pts)
    sent = feats["sentiment_score"]
    if sent >= 0.12:
        score += 6
    elif sent >= 0.0:
        score += 4
    else:
        score += 2

    # Keep peak realistic (max 94) so creators see honest headroom relative to viral outliers.
    return int(np.clip(score, 12, 94))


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
    account_multiplier: float = NEW_ACCOUNT_MULTIPLIER,
    target_keywords: Optional[List[str]] = None,
    model: Any = None,
    model_features: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Run calibrated XGBoost inference scaled by `account_multiplier` (0.10–3.0)."""
    if model is None or model_features is None:
        loaded_model, loaded_features, _ = load_ml_artifacts()
        model = model if model is not None else loaded_model
        model_features = model_features if model_features is not None else loaded_features

    feats = extract_caption_features(caption)
    followers = max(int(follower_count or 0), 0)
    multiplier = float(np.clip(account_multiplier, MULTIPLIER_MIN, MULTIPLIER_MAX))
    content_score = compute_content_readiness_score(caption, target_keywords)

    row_data = _build_feature_row(
        caption=caption,
        media_type=media_type,
        day_of_week=day_of_week,
        post_hour=post_hour,
        follower_count=max(followers, 1),
        model_features=model_features,
    )
    input_df = pd.DataFrame([row_data], columns=model_features)
    raw_pred = max(0.0, float(model.predict(input_df)[0]))

    # Calibrate reach empirically against the creator's own baseline (not 1,000 fake followers).
    raw_ratio = float(np.clip(raw_pred / MODEL_FLAT_RAW_REF, 0.75, 1.35)) if raw_pred > 0 else 1.0
    baseline_reach = max(35.0, GLOBAL_BASELINE_REACH * multiplier * raw_ratio)
    if followers > 0:
        baseline_reach = max(baseline_reach, followers * 0.25)

    # Small gentle modulation around baseline for the initial draft score.
    draft_mod = 0.94 + (content_score / 100.0) * 0.14
    reach = max(1, int(round(baseline_reach * draft_mod)))

    engagement_rate = float(np.clip(raw_pred * multiplier, 0.005, 0.35))
    denom_followers = max(followers, int(round(reach * 0.6)))
    interactions = max(1, int(round(reach * max(0.035, min(0.18, engagement_rate * 2.2)))))
    likes_plus_saves = int(round(interactions * 0.90))
    if followers > 0:
        engagement_rate = float(interactions / denom_followers)

    return {
        "engagement_rate": float(engagement_rate),
        "interactions": interactions,
        "likes_plus_saves": likes_plus_saves,
        "reach": reach,
        "raw_prediction": raw_pred,
        "content_score": content_score,
        "virality_score": content_score,
        "features": feats,
    }


def apply_optimization_calibration(
    before: Dict[str, Any],
    after: Dict[str, Any],
    before_caption: str,
    after_caption: str,
    target_keywords: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """Compute realistic reach & virality lift when optimization adds hook, save CTA, and keywords."""
    if not str(after_caption or "").strip() or after_caption.strip() == str(before_caption or "").strip():
        return after

    bf = before.get("features") or extract_caption_features(before_caption)
    af = after.get("features") or extract_caption_features(after_caption)
    keywords = target_keywords or []

    before_kw_hits = sum(1 for kw in keywords if kw.lower() in str(before_caption or "").lower())
    after_kw_hits = sum(1 for kw in keywords if kw.lower() in str(after_caption or "").lower())

    before_score = int(before.get("content_score", 0))
    after_score = int(after.get("content_score", 0))
    score_gain = max(0, after_score - before_score)

    hook_bonus = 0.09 if af.get("has_strong_hook") and not bf.get("has_strong_hook") else (0.04 if af.get("has_strong_hook") else 0.0)
    save_cta_bonus = (
        0.11
        if af.get("has_save_share_cta") and not bf.get("has_save_share_cta")
        else (0.05 if af.get("has_save_share_cta") else 0.0)
    )
    kw_bonus = min(0.12, max(0, after_kw_hits - before_kw_hits) * 0.04)
    score_factor = (score_gain / 100.0) * 0.72

    lift_fraction = float(np.clip(score_factor + hook_bonus + save_cta_bonus + kw_bonus, 0.0, 0.75))
    # Ensure a real structural rewrite that improves quality delivers a clear realistic lift.
    if score_gain > 0 and lift_fraction < 0.12:
        lift_fraction = max(lift_fraction, 0.12)

    before_reach = max(1, int(before["reach"]))
    opt_reach = int(round(before_reach * (1.0 + lift_fraction)))
    if score_gain > 0 and opt_reach <= before_reach:
        opt_reach = before_reach + 1

    scale = opt_reach / before_reach
    opt_interactions = max(int(before["interactions"]), int(round(before["interactions"] * scale)))
    opt_likes_saves = int(round(opt_interactions * 0.90))
    opt_eng_rate = float(before["engagement_rate"]) * (1.0 + lift_fraction * 0.55)

    updated = dict(after)
    updated["reach"] = opt_reach
    updated["interactions"] = opt_interactions
    updated["likes_plus_saves"] = opt_likes_saves
    updated["engagement_rate"] = opt_eng_rate
    updated["virality_score"] = after_score
    return updated


WEEKDAY_NAMES = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]

# Typical Instagram creator scroll-intensity prior by hour (0-23 IST).
_HOURLY_PRIOR = {
    0: 0.42, 1: 0.28, 2: 0.20, 3: 0.18, 4: 0.20, 5: 0.28,
    6: 0.42, 7: 0.56, 8: 0.66, 9: 0.62, 10: 0.54, 11: 0.58,
    12: 0.72, 13: 0.76, 14: 0.64, 15: 0.58, 16: 0.62, 17: 0.72,
    18: 0.84, 19: 0.94, 20: 1.00, 21: 0.96, 22: 0.82, 23: 0.58,
}

_DAY_PRIOR = {
    "Monday": 0.90,
    "Tuesday": 1.00,
    "Wednesday": 0.98,
    "Thursday": 0.96,
    "Friday": 0.94,
    "Saturday": 0.95,
    "Sunday": 0.97,
}

_FIXED_HOLIDAYS = {
    (1, 1): "New Year's Day — high leisure scrolling all day",
    (1, 14): "Makar Sankranti / Pongal festive season in India — strong family & festive Reel discovery",
    (1, 15): "Pongal / Uttarayan festive window — elevated festive engagement",
    (1, 26): "Republic Day (India) — holiday daytime & evening scroll surge",
    (2, 14): "Valentine's Day — peak evening lifestyle & storytelling engagement",
    (3, 8): "International Women's Day — strong community share activity",
    (5, 1): "Labour Day / May Day — long-weekend style daytime scrolling",
    (8, 15): "Independence Day (India) — high patriotic & festive reach potential",
    (10, 2): "Gandhi Jayanti (India) — national holiday scroll patterns",
    (12, 24): "Christmas Eve — peak festive & evening reel viewing",
    (12, 25): "Christmas Day — relaxed holiday scrolling from late morning through night",
    (12, 31): "New Year's Eve — peak year-in-review & recap Reel activity",
}


def format_slot_label(day_of_week: str, post_hour: int) -> str:
    h = int(post_hour) % 24
    period = "PM" if h >= 12 else "AM"
    h12 = h - 12 if h > 12 else (12 if h == 0 else h)
    return f"{day_of_week} at {h12}:00 {period} IST"


def get_upcoming_date_ist(day_of_week: str, override_date: Optional[str] = None) -> str:
    """Return the upcoming calendar date (YYYY-MM-DD) in IST for the selected weekday."""
    if override_date and str(override_date).strip():
        try:
            dt = datetime.fromisoformat(str(override_date).strip().replace("Z", "+00:00"))
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            pass

    now_ist = datetime.now(IST_TZ)
    target_idx = WEEKDAY_NAMES.index(day_of_week) if day_of_week in WEEKDAY_NAMES else now_ist.weekday()
    days_ahead = (target_idx - now_ist.weekday()) % 7
    target_dt = now_ist + timedelta(days=days_ahead)
    return target_dt.strftime("%Y-%m-%d")


def get_calendar_holiday_hint(date_str: str, day_of_week: str) -> str:
    """Provide grounded weekend, holiday, and seasonal scroll-behavior context."""
    try:
        dt = datetime.strptime(date_str, "%Y-%m-%d")
        key = (dt.month, dt.day)
        if key in _FIXED_HOLIDAYS:
            return f"{date_str} ({day_of_week}): {_FIXED_HOLIDAYS[key]}."
        if dt.month in (10, 11):
            return (
                f"{date_str} ({day_of_week}): Festive season window (Navratri/Diwali period) — "
                "audiences browse Reels more actively in the evening and save inspiration posts."
            )
        if dt.month == 3:
            return (
                f"{date_str} ({day_of_week}): Spring / Holi season — vibrant visual hooks and "
                "short-form lifestyle content see stronger share velocity."
            )
    except ValueError:
        pass

    if day_of_week in ("Saturday", "Sunday"):
        return (
            f"{date_str} ({day_of_week}): Weekend schedule — audiences start scrolling later in the "
            "morning (10 AM–1 PM IST) and stay active longer in the evening (7 PM–10 PM IST)."
        )
    return (
        f"{date_str} ({day_of_week}): Standard workday — highest attention hits during commute/lunch "
        "(12–2 PM IST) and post-work wind-down (7–10 PM IST)."
    )


def evaluate_posting_time(
    day_of_week: str,
    post_hour: int,
    media_type: str = "reel",
    follower_count: int = 0,
    account_multiplier: float = NEW_ACCOUNT_MULTIPLIER,
    posts_df: Optional[pd.DataFrame] = None,
    model: Any = None,
    model_features: Optional[List[str]] = None,
    override_date: Optional[str] = None,
) -> Dict[str, Any]:
    """Audit (day_of_week, post_hour) against the user's heatmap + XGBoost 7×24 time grid."""
    if model is None or model_features is None:
        loaded_model, loaded_features, _ = load_ml_artifacts()
        model = model if model is not None else loaded_model
        model_features = model_features if model_features is not None else loaded_features

    safe_day = day_of_week if day_of_week in WEEKDAY_NAMES else "Tuesday"
    safe_hour = int(np.clip(int(post_hour), 0, 23))

    # 1. Build personal Audience Activity Heatmap score lookup (if synced posts exist).
    heatmap_scores: Dict[Tuple[str, int], float] = {}
    has_personal_heatmap = False
    if posts_df is not None and not posts_df.empty and "timestamp" in posts_df.columns:
        hdf = posts_df.copy()
        hdf["ts"] = to_ist_series(hdf["timestamp"])
        hdf = hdf.dropna(subset=["ts"])
        if not hdf.empty:
            hdf["day"] = hdf["ts"].dt.day_name()
            hdf["hr"] = hdf["ts"].dt.hour.astype(int)
            reach_series = hdf["reach"] if "reach" in hdf.columns else pd.Series(0, index=hdf.index)
            hdf["reach_num"] = pd.to_numeric(reach_series, errors="coerce").fillna(0)
            max_r = float(hdf["reach_num"].max())
            if max_r > 0:
                has_personal_heatmap = True
                grp = hdf.groupby(["day", "hr"])["reach_num"].mean()
                for (d, h), val in grp.items():
                    heatmap_scores[(str(d), int(h))] = float(val / max_r)

    # 2. Batch-score all 7 days × 24 hours through XGBoost (fast single DataFrame predict).
    slot_keys: List[Tuple[str, int]] = []
    batch_rows: List[Dict[str, float]] = []
    safe_followers = max(int(follower_count or 0), 1)
    for d in WEEKDAY_NAMES:
        for h in range(24):
            slot_keys.append((d, h))
            batch_rows.append(
                _build_feature_row(
                    caption="Save this Reel for later #creator #instagram",
                    media_type=media_type,
                    day_of_week=d,
                    post_hour=h,
                    follower_count=safe_followers,
                    model_features=model_features,
                )
            )

    xgb_scores: Dict[Tuple[str, int], float] = {}
    try:
        preds = np.asarray(model.predict(pd.DataFrame(batch_rows, columns=model_features)), dtype=float)
        pmin, pmax = float(preds.min()), float(preds.max())
        prange = pmax - pmin
        for key, pred in zip(slot_keys, preds):
            xgb_scores[key] = float((pred - pmin) / prange) if prange > 1e-6 else 0.5
    except Exception:
        for key in slot_keys:
            xgb_scores[key] = 0.5

    # 3. Combine XGBoost signal + personal heatmap (when available) + creator scroll curve.
    combined_scores: Dict[Tuple[str, int], float] = {}
    for d, h in slot_keys:
        prior = _HOURLY_PRIOR.get(h, 0.5) * _DAY_PRIOR.get(d, 0.95)
        model_s = xgb_scores.get((d, h), 0.5)
        if has_personal_heatmap and (d, h) in heatmap_scores:
            combined_scores[(d, h)] = 0.45 * heatmap_scores[(d, h)] + 0.30 * prior + 0.25 * model_s
        else:
            combined_scores[(d, h)] = 0.72 * prior + 0.28 * model_s

    best_day, best_hour = max(combined_scores, key=lambda k: combined_scores[k])
    best_score = combined_scores[(best_day, best_hour)]
    selected_score = combined_scores.get((safe_day, safe_hour), 0.5)

    # Optimal if within 8% of the top slot.
    score_ratio = selected_score / max(best_score, 1e-6)
    is_optimal = score_ratio >= 0.92
    if is_optimal:
        timing_boost_pct = 0.0
        rec_day, rec_hour = safe_day, safe_hour
    else:
        raw_boost = ((best_score - selected_score) / max(selected_score, 0.15)) * 42.0
        timing_boost_pct = round(float(np.clip(raw_boost, 8.0, 48.0)), 1)
        rec_day, rec_hour = best_day, best_hour

    cal_date = get_upcoming_date_ist(safe_day, override_date=override_date)
    holiday_hint = get_calendar_holiday_hint(cal_date, safe_day)

    return {
        "is_optimal_time": bool(is_optimal),
        "selected_day": safe_day,
        "selected_hour": safe_hour,
        "selected_slot_label": format_slot_label(safe_day, safe_hour),
        "best_day": rec_day,
        "best_hour": rec_hour,
        "best_slot_label": format_slot_label(rec_day, rec_hour),
        "recommended_slot": format_slot_label(rec_day, rec_hour),
        "timing_verdict": "Optimal Window" if is_optimal else "Suboptimal Window",
        "timing_reach_boost_pct": timing_boost_pct,
        "calendar_date": cal_date,
        "holiday_hint": holiday_hint,
        "source": "personal_heatmap+model" if has_personal_heatmap else "model+creator_benchmarks",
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


def _shap_cache_key(posts_df: Optional[pd.DataFrame], follower_count: int, top_n: int) -> str:
    h = hashlib.sha1()
    h.update(f"f={max(int(follower_count), 1)}|n={int(top_n)}".encode("utf-8"))
    if posts_df is not None and not posts_df.empty:
        sample = posts_df.head(60)
        for _, r in sample.iterrows():
            pid = str(r.get("post_id", ""))
            mt = str(r.get("media_type", ""))
            ts = str(r.get("timestamp", ""))
            cap_len = len(str(r.get("caption", "") or ""))
            h.update(f"|{pid}:{mt}:{ts}:{cap_len}".encode("utf-8"))
    return h.hexdigest()


def compute_shap_importances_both(
    posts_df: Optional[pd.DataFrame] = None,
    follower_count: int = 1000,
    model: Any = None,
    model_features: Optional[List[str]] = None,
    top_n: int = 10,
) -> Tuple[pd.DataFrame, pd.DataFrame, str]:
    """Compute BOTH actionable and raw SHAP DataFrames in a single cached TreeExplainer pass."""
    if model is None or model_features is None:
        loaded_model, loaded_features, _ = load_ml_artifacts()
        model = model if model is not None else loaded_model
        model_features = model_features if model_features is not None else loaded_features

    cache_key = _shap_cache_key(posts_df, follower_count, top_n)
    with _SHAP_CACHE_LOCK:
        cached = _SHAP_RESULT_CACHE.get(cache_key)
        if cached is not None:
            return cached[0].copy(), cached[1].copy(), cached[2]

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
        importances = np.mean(np.abs(arr), axis=0)
    except Exception:
        method = "xgboost-gain-fallback"
        importances = np.asarray(model.feature_importances_, dtype=float)

    base_df = pd.DataFrame({"feature": model_features, "importance": importances})
    mask = ~(
        base_df["feature"].str.startswith("post_datetime_")
        | base_df["feature"].str.startswith("post_date_")
        | base_df["feature"].str.startswith("performance_bucket_label_")
    )
    act_df = base_df[mask].sort_values("importance", ascending=False).head(top_n).copy()
    act_df["display_name"] = act_df["feature"].map(_prettify_feature_name)
    act_df = act_df.reset_index(drop=True)

    raw_df = base_df.sort_values("importance", ascending=False).head(top_n).copy()
    raw_df["display_name"] = raw_df["feature"].map(_prettify_feature_name)
    raw_df = raw_df.reset_index(drop=True)

    with _SHAP_CACHE_LOCK:
        if len(_SHAP_RESULT_CACHE) >= _SHAP_CACHE_MAX:
            _SHAP_RESULT_CACHE.pop(next(iter(_SHAP_RESULT_CACHE)))
        _SHAP_RESULT_CACHE[cache_key] = (act_df, raw_df, method)

    return act_df.copy(), raw_df.copy(), method


def compute_shap_importances(
    posts_df: Optional[pd.DataFrame] = None,
    follower_count: int = 1000,
    model: Any = None,
    model_features: Optional[List[str]] = None,
    top_n: int = 10,
    actionable_only: bool = True,
) -> Tuple[pd.DataFrame, str]:
    """Compute real SHAP mean |SHAP value| feature importances using `shap.TreeExplainer`."""
    act_df, raw_df, method = compute_shap_importances_both(
        posts_df=posts_df,
        follower_count=follower_count,
        model=model,
        model_features=model_features,
        top_n=top_n,
    )
    return (act_df if actionable_only else raw_df), method


def get_feature_importances(
    model: Any = None,
    model_features: Optional[List[str]] = None,
    top_n: int = 12,
    actionable_only: bool = True,
) -> pd.DataFrame:
    """Return cached top XGBoost gain feature importances as a tidy DataFrame."""
    cache_key = (int(top_n), bool(actionable_only))
    with _SHAP_CACHE_LOCK:
        if cache_key in _GAIN_CACHE:
            return _GAIN_CACHE[cache_key].copy()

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
    df = df.reset_index(drop=True)
    with _SHAP_CACHE_LOCK:
        _GAIN_CACHE[cache_key] = df
    return df.copy()
