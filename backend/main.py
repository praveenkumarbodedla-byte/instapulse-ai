"""Production FastAPI backend for InstaPulse AI (Meta OAuth 2.0 + 60-Day Tokens + SHAP)."""

from __future__ import annotations

import os
import sys
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import pandas as pd
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(BACKEND_DIR / ".env", override=True)
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from ai_optimizer import extract_personal_keywords, optimize_caption_closed_loop
from database import get_user_session, init_db, load_user_posts, save_user_posts, save_user_session
from graph_api import (
    DEFAULT_SCOPES,
    ensure_oauth_scopes,
    exchange_code_for_long_lived_token,
    fetch_live_instagram_data,
    get_oauth_login_url,
)
from ml_engine import (
    NEW_ACCOUNT_MULTIPLIER,
    apply_optimization_calibration,
    compute_account_multiplier,
    compute_account_multiplier_with_source,
    compute_shap_importances,
    compute_shap_importances_both,
    evaluate_posting_time,
    get_feature_importances,
    load_ml_artifacts,
    predict_post_performance,
    to_ist_series,
    warm_ml_caches_async,
)

# Short account-specific server TTL cache (never stores tokens inside cached payloads!).
_SESSION_PAYLOAD_CACHE: Dict[str, tuple[float, Dict[str, Any]]] = {}
SESSION_CACHE_TTL_SECONDS = 120.0

DAY_ORDER = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    load_ml_artifacts()
    # Warm SHAP TreeExplainer in the background so Render binds $PORT immediately.
    warm_ml_caches_async()
    yield


app = FastAPI(
    title="InstaPulse AI API",
    version="3.0.0",
    description="Production-only Meta OAuth 2.0 closed-loop Instagram analytics and Gemini optimization API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class OAuthCallbackRequest(BaseModel):
    code: str = Field(..., min_length=1)
    app_id: Optional[str] = None
    app_secret: Optional[str] = None
    redirect_uri: Optional[str] = None


class SessionRefreshRequest(BaseModel):
    ig_user_id: Optional[str] = None
    long_lived_token: Optional[str] = None
    token_expires_at: Optional[str] = None
    force_refresh: bool = False


class SimulateAndOptimizeRequest(BaseModel):
    ig_user_id: Optional[str] = None
    draft_caption: Optional[str] = Field(None, description="Draft Instagram caption")
    caption: Optional[str] = Field(None, description="Alias for draft_caption")
    media_type: str = Field("reel", description="reel, carousel, or image")
    day_of_week: Optional[str] = Field(None, description="Monday..Sunday")
    day: Optional[str] = Field(None, description="Alias for day_of_week")
    post_hour: Optional[int] = Field(None, ge=0, le=23)
    hour: Optional[int] = Field(None, ge=0, le=23)
    follower_count: Optional[int] = Field(None, ge=0)
    account_multiplier: Optional[float] = Field(None, ge=0.10, le=3.0)
    target_keywords: Optional[List[str]] = None
    top_keywords: Optional[List[str]] = None
    media_frames: Optional[List[str]] = Field(None, description="Compressed base64 JPEG keyframes")
    image_base64: Optional[str] = Field(None, description="Single base64 image alias")
    date: Optional[str] = Field(None, description="Optional YYYY-MM-DD posting date (IST)")
    gemini_api_key: str = ""
    optimize: bool = True


def _pct_delta(before: float, after: float) -> float:
    if before <= 0:
        return 0.0
    return round(((after - before) / before) * 100.0, 2)


def _is_token_expired(token_expires_at: str) -> bool:
    if not token_expires_at:
        return False
    try:
        exp = datetime.fromisoformat(token_expires_at.replace("Z", "+00:00"))
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        return exp <= datetime.now(timezone.utc)
    except ValueError:
        return False


def _build_analytics_payload(
    posts_df: pd.DataFrame,
    follower_count: int,
    model: Any,
    model_features: List[str],
    active_hours: Optional[List[Dict[str, Any]]] = None,
    multiplier_source: str = "default_baseline",
) -> Dict[str, Any]:
    df = posts_df.copy()

    # Compute BOTH actionable and raw SHAP DataFrames in a single cached pass!
    shap_actionable_df, shap_raw_df, shap_method = compute_shap_importances_both(
        posts_df=df,
        follower_count=follower_count,
        model=model,
        model_features=model_features,
        top_n=10,
    )

    # Also compute XGBoost gain importances for fallback/inspection.
    gain_actionable_df = get_feature_importances(
        model=model,
        model_features=model_features,
        top_n=10,
        actionable_only=True,
    )

    if df.empty:
        return {
            "kpis": {
                "posts_analyzed": 0,
                "avg_reach": None,
                "avg_views": None,
                "avg_engagement_rate": None,
                "engagement_rate_basis": "unavailable",
                "top_format": "N/A",
            },
            "insights_status": {
                "reach_available_count": 0,
                "views_available_count": 0,
                "saves_available_count": 0,
                "shares_available_count": 0,
                "missing_insights_count": 0,
                "permission_missing": False,
                "last_error": "",
                "multiplier_source": multiplier_source,
            },
            "format_breakdown": [],
            "heatmap": {
                "days": DAY_ORDER,
                "hours": [],
                "cells": [],
                "min_reach": 0,
                "max_reach": 0,
            },
            "audience_active_hours": list(active_hours or []),
            "shap_method": shap_method,
            "shap_all_zero_actionable": bool(float(shap_actionable_df["importance"].sum()) == 0.0),
            "feature_importances_actionable": [
                {
                    "feature": str(r["feature"]),
                    "display_name": str(r["display_name"]),
                    "importance": round(float(r["importance"]), 6),
                }
                for _, r in shap_actionable_df.iterrows()
            ],
            "feature_importances_raw": [
                {
                    "feature": str(r["feature"]),
                    "display_name": str(r["display_name"]),
                    "importance": round(float(r["importance"]), 6),
                }
                for _, r in shap_raw_df.iterrows()
            ],
            "gain_importances_actionable": [
                {
                    "feature": str(r["feature"]),
                    "display_name": str(r["display_name"]),
                    "importance": round(float(r["importance"]), 6),
                }
                for _, r in gain_actionable_df.iterrows()
            ],
            "media_summary": {
                "total_posts": 0,
                "reel_count": 0,
                "other_post_count": 0,
                "has_reels": False,
                "query_complete": True,
            },
            "reels": [],
            "recent_posts": [],
        }

    df["timestamp"] = to_ist_series(df["timestamp"])
    shares_s = df["shares"] if "shares" in df.columns else pd.Series(0, index=df.index)
    likes_s = pd.to_numeric(df["likes"], errors="coerce").fillna(0)
    comments_s = pd.to_numeric(df["comments"], errors="coerce").fillna(0)
    saves_s = pd.to_numeric(df["saves"], errors="coerce").fillna(0)
    shares_num = pd.to_numeric(shares_s, errors="coerce").fillna(0)
    df["interactions"] = likes_s + comments_s + saves_s + shares_num

    reach_avail_s = (
        df["reach_available"].astype(bool)
        if "reach_available" in df.columns
        else pd.Series(False, index=df.index)
    )
    views_avail_s = (
        df["views_available"].astype(bool)
        if "views_available" in df.columns
        else pd.Series(False, index=df.index)
    )
    saves_avail_s = (
        df["saves_available"].astype(bool)
        if "saves_available" in df.columns
        else pd.Series(False, index=df.index)
    )
    shares_avail_s = (
        df["shares_available"].astype(bool)
        if "shares_available" in df.columns
        else pd.Series(False, index=df.index)
    )
    ins_err_s = (
        df["insights_error"].fillna("").astype(str)
        if "insights_error" in df.columns
        else pd.Series("", index=df.index)
    )

    reach_num = pd.to_numeric(df["reach"], errors="coerce").fillna(0)
    views_num = (
        pd.to_numeric(df["views"], errors="coerce")
        if "views" in df.columns
        else pd.Series(pd.NA, index=df.index)
    )

    # Calculate average reach ONLY across posts where Meta actually returned reach.
    valid_reach_vals = reach_num[reach_avail_s]
    avg_reach_val: Optional[int] = (
        int(round(float(valid_reach_vals.mean()))) if not valid_reach_vals.empty else None
    )

    # Keep average views strictly separate from reach.
    valid_views_vals = views_num[views_avail_s].dropna()
    avg_views_val: Optional[int] = (
        int(round(float(valid_views_vals.mean()))) if not valid_views_vals.empty else None
    )

    # Engagement rate: by followers when follower_count > 0; by reach when follower_count == 0.
    if int(follower_count) > 0:
        df["engagement_rate"] = (df["interactions"] / float(follower_count)) * 100.0
        avg_eng_rate: Optional[float] = round(float(df["engagement_rate"].mean()), 2)
        eng_basis = "followers"
    else:
        pos_reach_mask = reach_avail_s & (reach_num > 0)
        if pos_reach_mask.any():
            er_by_reach = (df.loc[pos_reach_mask, "interactions"] / reach_num.loc[pos_reach_mask]) * 100.0
            df["engagement_rate"] = 0.0
            df.loc[pos_reach_mask, "engagement_rate"] = er_by_reach
            avg_eng_rate = round(float(er_by_reach.mean()), 2)
            eng_basis = "reach"
        else:
            df["engagement_rate"] = 0.0
            avg_eng_rate = None
            eng_basis = "unavailable"

    df["day_of_week"] = df["timestamp"].dt.day_name()
    df["post_hour"] = df["timestamp"].dt.hour

    format_rows = []
    for mtype, grp in df.groupby("media_type"):
        grp_r_avail = grp["reach_available"].astype(bool) if "reach_available" in grp.columns else pd.Series(False, index=grp.index)
        grp_r_num = pd.to_numeric(grp["reach"], errors="coerce").fillna(0)
        grp_valid_r = grp_r_num[grp_r_avail]
        grp_v_avail = grp["views_available"].astype(bool) if "views_available" in grp.columns else pd.Series(False, index=grp.index)
        grp_v_num = pd.to_numeric(grp["views"], errors="coerce") if "views" in grp.columns else pd.Series(pd.NA, index=grp.index)
        grp_valid_v = grp_v_num[grp_v_avail].dropna()
        grp_s_avail = grp["saves_available"].astype(bool) if "saves_available" in grp.columns else pd.Series(False, index=grp.index)
        grp_s_num = pd.to_numeric(grp["saves"], errors="coerce").fillna(0)
        grp_valid_s = grp_s_num[grp_s_avail]
        grp_sh_avail = grp["shares_available"].astype(bool) if "shares_available" in grp.columns else pd.Series(False, index=grp.index)
        grp_sh_num = pd.to_numeric(grp["shares"], errors="coerce").fillna(0)
        grp_valid_sh = grp_sh_num[grp_sh_avail]
        format_rows.append(
            {
                "media_type": str(mtype),
                "label": str(mtype).title(),
                "avg_reach": int(round(float(grp_valid_r.mean()))) if not grp_valid_r.empty else None,
                "avg_views": int(round(float(grp_valid_v.mean()))) if not grp_valid_v.empty else None,
                "avg_saves": int(round(float(grp_valid_s.mean()))) if not grp_valid_s.empty else None,
                "avg_shares": int(round(float(grp_valid_sh.mean()))) if not grp_valid_sh.empty else None,
                "avg_likes": int(round(float(pd.to_numeric(grp["likes"], errors="coerce").fillna(0).mean()))),
                "avg_comments": int(round(float(pd.to_numeric(grp["comments"], errors="coerce").fillna(0).mean()))),
                "post_count": int(len(grp)),
            }
        )
    format_breakdown = sorted(
        format_rows,
        key=lambda x: (x["avg_reach"] if x["avg_reach"] is not None else -1, x["post_count"]),
        reverse=True,
    )
    top_format = format_breakdown[0]["label"] if format_breakdown else "N/A"

    heat_src = df.dropna(subset=["day_of_week", "post_hour"]).copy()
    heat_src["post_hour"] = heat_src["post_hour"].astype(int)
    heat_src["reach_safe"] = pd.to_numeric(heat_src["reach"], errors="coerce")
    grouped = (
        heat_src.groupby(["day_of_week", "post_hour"], as_index=False)
        .agg(avg_reach=("reach_safe", "mean"), post_count=("post_id", "count"))
    )
    hours_sorted = sorted(grouped["post_hour"].unique().tolist()) if not grouped.empty else []
    cell_lookup = {
        (str(r["day_of_week"]), int(r["post_hour"])): (
            int(round(float(r["avg_reach"]))) if pd.notna(r["avg_reach"]) else 0,
            int(r["post_count"]),
        )
        for _, r in grouped.iterrows()
    }
    cells = []
    values = []
    for day in DAY_ORDER:
        for hr in hours_sorted:
            avg_r, cnt = cell_lookup.get((day, hr), (0, 0))
            if cnt > 0:
                values.append(avg_r)
            cells.append({"day": day, "hour": hr, "avg_reach": avg_r, "post_count": cnt})

    def _serialize_post(r: Any) -> Dict[str, Any]:
        ts = r["timestamp"]
        media_type_raw = str(r.get("media_type", "image") or "image").lower()
        product_type = str(r.get("media_product_type", "") or "").upper()
        is_reel = product_type in ("REELS", "REEL") or media_type_raw in ("reel", "reels", "video")
        reach_avail = bool(r.get("reach_available", False))
        views_avail = bool(r.get("views_available", False))
        saves_avail = bool(r.get("saves_available", False))
        shares_avail = bool(r.get("shares_available", False))
        ins_avail = bool(reach_avail or views_avail or saves_avail or shares_avail)

        reach_val = int(r["reach"]) if reach_avail else None
        raw_v = r.get("views")
        views_val = int(raw_v) if views_avail and raw_v is not None and pd.notna(raw_v) else None
        saves_val = int(r["saves"]) if saves_avail else None
        shares_val = int(r.get("shares", 0)) if shares_avail else None

        likes_val = int(r["likes"])
        comments_val = int(r["comments"])
        interactions_val = likes_val + comments_val + (saves_val or 0) + (shares_val or 0)
        er_by_reach = (
            round((interactions_val / reach_val) * 100.0, 2)
            if reach_val is not None and reach_val > 0
            else None
        )

        return {
            "post_id": str(r["post_id"]),
            "media_type": media_type_raw.title(),
            "media_product_type": product_type,
            "is_reel": is_reel,
            "timestamp": ts.strftime("%Y-%m-%d %H:%M") if pd.notna(ts) else "",
            "timestamp_iso": ts.isoformat() if pd.notna(ts) else "",
            "reach": reach_val,
            "reach_value": reach_val,
            "views": views_val,
            "views_value": views_val,
            "likes": likes_val,
            "comments": comments_val,
            "saves": saves_val,
            "saves_value": saves_val,
            "shares": shares_val,
            "shares_value": shares_val,
            "engagement_rate_by_reach": er_by_reach,
            "insights_available": ins_avail,
            "reach_available": reach_avail,
            "views_available": views_avail,
            "saves_available": saves_avail,
            "shares_available": shares_avail,
            "insights_error": str(r.get("insights_error", "") or ""),
            "media_url": str(r.get("media_url", "") or ""),
            "thumbnail_url": str(r.get("thumbnail_url", "") or ""),
            "permalink": str(r.get("permalink", "") or ""),
            "caption": str(r["caption"]),
        }

    all_serialized = [_serialize_post(r) for _, r in df.iterrows()]
    reels_list = [p for p in all_serialized if p["is_reel"]]
    recent_rows = all_serialized[:20]

    non_empty_errors = [e for e in ins_err_s.tolist() if e.strip()]
    last_ins_error = non_empty_errors[0] if non_empty_errors else ""
    perm_missing = any(
        ("permission" in e.lower() or "instagram_manage_insights" in e.lower() or "not authorized" in e.lower())
        for e in non_empty_errors
    )

    return {
        "kpis": {
            "posts_analyzed": int(len(df)),
            "avg_reach": avg_reach_val,
            "avg_views": avg_views_val,
            "avg_engagement_rate": avg_eng_rate,
            "engagement_rate_basis": eng_basis,
            "top_format": top_format,
        },
        "insights_status": {
            "reach_available_count": int(reach_avail_s.sum()),
            "views_available_count": int(views_avail_s.sum()),
            "saves_available_count": int(saves_avail_s.sum()),
            "shares_available_count": int(shares_avail_s.sum()),
            "missing_insights_count": int((~reach_avail_s).sum()),
            "permission_missing": perm_missing,
            "last_error": last_ins_error,
            "multiplier_source": multiplier_source,
        },
        "media_summary": {
            "total_posts": int(len(all_serialized)),
            "reel_count": int(len(reels_list)),
            "other_post_count": int(len(all_serialized) - len(reels_list)),
            "has_reels": len(reels_list) > 0,
            "query_complete": True,
        },
        "reels": reels_list,
        "format_breakdown": format_breakdown,
        "heatmap": {
            "days": DAY_ORDER,
            "hours": hours_sorted,
            "cells": cells,
            "min_reach": int(min(values)) if values else 0,
            "max_reach": int(max(values)) if values else 0,
        },
        "audience_active_hours": list(active_hours or []),
        "shap_method": shap_method,
        "shap_all_zero_actionable": bool(float(shap_actionable_df["importance"].sum()) == 0.0),
        "feature_importances_actionable": [
            {
                "feature": str(r["feature"]),
                "display_name": str(r["display_name"]),
                "importance": round(float(r["importance"]), 6),
            }
            for _, r in shap_actionable_df.iterrows()
        ],
        "feature_importances_raw": [
            {
                "feature": str(r["feature"]),
                "display_name": str(r["display_name"]),
                "importance": round(float(r["importance"]), 6),
            }
            for _, r in shap_raw_df.iterrows()
        ],
        "gain_importances_actionable": [
            {
                "feature": str(r["feature"]),
                "display_name": str(r["display_name"]),
                "importance": round(float(r["importance"]), 6),
            }
            for _, r in gain_actionable_df.iterrows()
        ],
        "recent_posts": recent_rows,
    }


def _activate_and_build_session(
    profile: Dict[str, Any],
    posts_df: pd.DataFrame,
    long_lived_token: str,
    token_expires_at: str,
    active_hours: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    model, model_features, tfidf = load_ml_artifacts()

    ig_user_id = str(profile["ig_user_id"])
    username = str(profile["username"])
    follower_count = int(profile["follower_count"])
    raw_media_count = profile.get("media_count")
    media_count: Optional[int] = (
        int(raw_media_count)
        if raw_media_count is not None and not isinstance(raw_media_count, bool)
        else None
    )
    profile_pic = str(profile.get("profile_pic", "") or "")
    last_synced = datetime.now(timezone.utc).isoformat(timespec="seconds")

    account_multiplier, multiplier_source = compute_account_multiplier_with_source(
        posts_df, follower_count
    )

    save_user_session(
        ig_user_id=ig_user_id,
        username=username,
        long_lived_token=long_lived_token,
        follower_count=follower_count,
        media_count=media_count,
        account_multiplier=account_multiplier,
        profile_pic=profile_pic,
        token_expires_at=token_expires_at,
        last_synced=last_synced,
    )
    save_user_posts(ig_user_id, posts_df)
    persisted_df = load_user_posts(ig_user_id)
    keywords = extract_personal_keywords(persisted_df, tfidf, top_n=8)
    t_analytics0 = time.perf_counter()
    analytics = _build_analytics_payload(
        persisted_df,
        follower_count,
        model,
        model_features,
        active_hours=active_hours,
        multiplier_source=multiplier_source,
    )
    t_analytics_ms = int((time.perf_counter() - t_analytics0) * 1000)

    bucket_cols = [c for c in model_features if c.startswith("performance_bucket_label_")]

    public_payload = {
        "profile": {
            "ig_user_id": ig_user_id,
            "username": username,
            "follower_count": follower_count,
            "media_count": media_count,
            "account_multiplier": round(float(account_multiplier), 3),
            "multiplier_source": multiplier_source,
            "profile_pic": profile_pic,
            "profile_picture_url": profile_pic,
            "token_expires_at": token_expires_at,
            "last_synced": last_synced,
            "source_label": "Instagram Graph API",
            "post_count": int(len(persisted_df)),
        },
        "keywords": keywords,
        "analytics": analytics,
        "model_info": {
            "features_count": len(model_features),
            "has_bucket_features": bool(bucket_cols),
            "env_gemini_configured": bool(os.environ.get("GEMINI_API_KEY", "").strip()),
        },
    }
    _SESSION_PAYLOAD_CACHE[ig_user_id] = (time.monotonic(), public_payload)
    print(f"DEBUG analytics_timing ig_user={ig_user_id} analytics_ms={t_analytics_ms}", flush=True)

    return {
        "long_lived_token": long_lived_token,
        "token_expires_at": token_expires_at,
        "served_from_cache": False,
        **public_payload,
    }


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    _model, model_features, _tfidf = load_ml_artifacts()
    return {
        "status": "ok",
        "mode": "production-oauth-only",
        "service": "InstaPulse AI FastAPI Backend",
        "model_features_count": len(model_features),
        "meta_oauth_configured": bool(os.environ.get("META_LOGIN_URL", "").strip()),
        "env_gemini_configured": bool(os.environ.get("GEMINI_API_KEY", "").strip()),
    }


@app.get("/api/oauth/url")
def oauth_url(
    app_id: Optional[str] = Query(default=None),
    redirect_uri: Optional[str] = Query(default=None),
) -> Dict[str, Any]:
    env_login_url = os.environ.get("META_LOGIN_URL", "").strip()
    if env_login_url and not app_id:
        safe_url = ensure_oauth_scopes(env_login_url, DEFAULT_SCOPES)
        return {
            "url": safe_url,
            "oauth_url": safe_url,
            "configured": True,
            "redirect_uri": os.environ.get("META_REDIRECT_URI", "").strip(),
            "scopes": list(DEFAULT_SCOPES),
        }

    resolved_app_id = (app_id or os.environ.get("META_APP_ID", "")).strip()
    resolved_redirect = (
        redirect_uri or os.environ.get("META_REDIRECT_URI", "http://localhost:5173")
    ).strip()

    if not resolved_app_id:
        return {
            "url": None,
            "oauth_url": None,
            "configured": False,
            "redirect_uri": resolved_redirect,
            "scopes": list(DEFAULT_SCOPES),
            "message": "META_LOGIN_URL or META_APP_ID is not configured in backend/.env.",
        }

    url = get_oauth_login_url(resolved_app_id, resolved_redirect)
    return {
        "url": url,
        "oauth_url": url,
        "configured": True,
        "redirect_uri": resolved_redirect,
        "scopes": list(DEFAULT_SCOPES),
    }


@app.post("/api/oauth/callback")
def oauth_callback(payload: OAuthCallbackRequest) -> Dict[str, Any]:
    app_id = (payload.app_id or os.environ.get("META_APP_ID", "")).strip()
    app_secret = (payload.app_secret or os.environ.get("META_APP_SECRET", "")).strip()
    redirect_uri = (
        os.environ.get("META_REDIRECT_URI", "") or payload.redirect_uri or "http://localhost:5173"
    ).strip()

    if not app_id or not app_secret:
        raise HTTPException(
            status_code=400,
            detail="META_APP_ID and META_APP_SECRET are required in backend/.env.",
        )

    try:
        token_info = exchange_code_for_long_lived_token(
            app_id=app_id,
            app_secret=app_secret,
            redirect_uri=redirect_uri,
            code=payload.code,
        )
        profile, posts_df, active_hours = fetch_live_instagram_data(
            access_token=token_info["access_token"],
            limit=100,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return _activate_and_build_session(
        profile=profile,
        posts_df=posts_df,
        long_lived_token=token_info["access_token"],
        token_expires_at=token_info["token_expires_at"],
        active_hours=active_hours,
    )


@app.post("/api/session/refresh")
def session_refresh(payload: SessionRefreshRequest) -> Dict[str, Any]:
    """Silently refresh a returning creator's posts using SQLite or stateless fallback token."""
    stored = get_user_session(payload.ig_user_id) if payload.ig_user_id else None
    stored_token = str(stored.get("long_lived_token") or "").strip() if stored else ""
    stored_exp = str(stored.get("token_expires_at") or "").strip() if stored else ""
    incoming_token = str(payload.long_lived_token or "").strip()
    incoming_exp = str(payload.token_expires_at or "").strip()

    if stored_token and not _is_token_expired(stored_exp):
        token = stored_token
        token_expires_at = stored_exp
    elif incoming_token and not _is_token_expired(incoming_exp):
        # Stateless fallback when Render's ephemeral SQLite disk was reset after sleep/restart.
        token = incoming_token
        token_expires_at = incoming_exp
    elif stored_token and _is_token_expired(stored_exp):
        raise HTTPException(
            status_code=401,
            detail="Your 60-day Instagram token has expired. Please reconnect with Instagram.",
        )
    elif incoming_token and _is_token_expired(incoming_exp):
        raise HTTPException(
            status_code=401,
            detail="Your 60-day Instagram token has expired. Please reconnect with Instagram.",
        )
    else:
        raise HTTPException(
            status_code=401,
            detail="No saved Instagram session token found. Please connect with Instagram again.",
        )

    # Fast path: serve account-specific cached payload when not forcing a live refresh.
    if not payload.force_refresh and payload.ig_user_id:
        cached_entry = _SESSION_PAYLOAD_CACHE.get(str(payload.ig_user_id))
        if cached_entry is not None:
            cached_ts, cached_payload = cached_entry
            if (time.monotonic() - cached_ts) < SESSION_CACHE_TTL_SECONDS:
                return {
                    "long_lived_token": token,
                    "token_expires_at": token_expires_at,
                    "served_from_cache": True,
                    **cached_payload,
                }

    t_fetch0 = time.perf_counter()
    try:
        profile, posts_df, active_hours = fetch_live_instagram_data(access_token=token, limit=100)
    except Exception as exc:
        raise HTTPException(
            status_code=401,
            detail=f"Background Instagram refresh failed: {exc}",
        ) from exc
    t_fetch_ms = int((time.perf_counter() - t_fetch0) * 1000)
    print(f"DEBUG graph_sync_timing ig_user={profile.get('ig_user_id')} fetch_ms={t_fetch_ms}", flush=True)

    return _activate_and_build_session(
        profile=profile,
        posts_df=posts_df,
        long_lived_token=token,
        token_expires_at=token_expires_at,
        active_hours=active_hours,
    )


@app.post("/api/simulate-and-optimize")
def simulate_and_optimize(payload: SimulateAndOptimizeRequest) -> Dict[str, Any]:
    model, model_features, tfidf = load_ml_artifacts()

    resolved_caption = str(payload.draft_caption if payload.draft_caption is not None else (payload.caption or ""))
    resolved_day = str(payload.day_of_week or payload.day or "Wednesday")
    resolved_hour = int(payload.post_hour if payload.post_hour is not None else (payload.hour if payload.hour is not None else 18))

    follower_count = payload.follower_count
    account_multiplier = payload.account_multiplier
    keywords = list(payload.target_keywords or payload.top_keywords or [])
    posts_df = pd.DataFrame()

    if payload.ig_user_id:
        user_rec = get_user_session(payload.ig_user_id)
        if user_rec:
            if follower_count is None:
                follower_count = int(user_rec["follower_count"] or 0)
            if account_multiplier is None:
                account_multiplier = float(user_rec["account_multiplier"] or 1.0)
        posts_df = load_user_posts(payload.ig_user_id)
        if not keywords:
            keywords = extract_personal_keywords(posts_df, tfidf, top_n=8)

    # Collect required visual keyframes (supports either `media_frames` or `image_base64`).
    frames: List[str] = []
    if payload.media_frames:
        frames.extend([str(f) for f in payload.media_frames if str(f or "").strip()])
    if payload.image_base64 and str(payload.image_base64).strip():
        frames.append(str(payload.image_base64).strip())
    frames = frames[:2]

    if payload.optimize and not frames:
        raise HTTPException(
            status_code=400,
            detail="Please upload a video or image so AI can analyze the visual scene.",
        )

    # Use actual follower count (0 allowed!) and calibrated account multiplier (0.10–3.0).
    follower_count = max(int(follower_count or 0), 0)
    if account_multiplier is None:
        account_multiplier = (
            NEW_ACCOUNT_MULTIPLIER
            if follower_count == 0
            else compute_account_multiplier(posts_df, follower_count)
        )
    else:
        account_multiplier = float(account_multiplier)
    if not keywords:
        keywords = extract_personal_keywords(pd.DataFrame(), tfidf, top_n=8)

    timing_audit = evaluate_posting_time(
        day_of_week=resolved_day,
        post_hour=resolved_hour,
        media_type=payload.media_type,
        follower_count=follower_count,
        account_multiplier=account_multiplier,
        posts_df=posts_df,
        model=model,
        model_features=model_features,
        override_date=payload.date,
    )

    before = predict_post_performance(
        caption=resolved_caption,
        media_type=payload.media_type,
        day_of_week=resolved_day,
        post_hour=resolved_hour,
        follower_count=follower_count,
        account_multiplier=account_multiplier,
        target_keywords=keywords,
        model=model,
        model_features=model_features,
    )

    if not payload.optimize:
        return {
            "before": before,
            "after": None,
            "optimization": None,
            "lift": None,
            "signal_diff": [],
            "improvements": [],
            "optimized_caption": "",
            "original_reach": before["reach"],
            "optimized_reach": before["reach"],
            "lift_percentage": 0.0,
            "model_flat_note": False,
            "target_keywords": keywords,
        }

    resolved_gemini_key = (
        payload.gemini_api_key.strip() or os.environ.get("GEMINI_API_KEY", "").strip()
    )

    try:
        opt = optimize_caption_closed_loop(
            draft_caption=resolved_caption,
            media_type=payload.media_type,
            target_keywords=keywords,
            gemini_api_key=resolved_gemini_key,
            day_of_week=resolved_day,
            post_hour=resolved_hour,
            media_frames=frames,
            calendar_date=timing_audit["calendar_date"],
            timing_audit=timing_audit,
        )
    except Exception as exc:
        print(f"DEBUG /api/simulate-and-optimize error: {exc}", flush=True)
        raise HTTPException(
            status_code=503,
            detail="Caption optimization is temporarily busy right now. Please try again in a moment.",
        ) from exc

    after_raw = predict_post_performance(
        caption=opt["caption"],
        media_type=payload.media_type,
        day_of_week=resolved_day,
        post_hour=resolved_hour,
        follower_count=follower_count,
        account_multiplier=account_multiplier,
        target_keywords=keywords,
        model=model,
        model_features=model_features,
    )
    after = apply_optimization_calibration(
        before=before,
        after=after_raw,
        before_caption=resolved_caption,
        after_caption=opt["caption"],
        target_keywords=keywords,
    )

    bf = before["features"]
    af = after["features"]
    before_kw_hits = sum(1 for kw in keywords if kw.lower() in resolved_caption.lower())
    after_kw_hits = sum(1 for kw in keywords if kw.lower() in opt["caption"].lower())

    signal_diff = [
        {
            "signal": "Caption Length",
            "before": f"{bf['caption_length']} chars",
            "after": f"{af['caption_length']} chars",
            "improved": 120 <= af["caption_length"] <= 700,
        },
        {
            "signal": "Hashtags",
            "before": str(bf["hashtag_count"]),
            "after": str(af["hashtag_count"]),
            "improved": 5 <= af["hashtag_count"] <= 10,
        },
        {
            "signal": "Call-to-Action",
            "before": "Present" if bf["has_call_to_action"] else "Missing",
            "after": "Present" if af["has_call_to_action"] else "Missing",
            "improved": af["has_call_to_action"] == 1,
        },
        {
            "signal": "Sentiment Polarity",
            "before": f"{bf['sentiment_score']:+.2f}",
            "after": f"{af['sentiment_score']:+.2f}",
            "improved": af["sentiment_score"] >= 0.0,
        },
        {
            "signal": "SEO Keyword Hits",
            "before": f"{before_kw_hits}/{len(keywords)}",
            "after": f"{after_kw_hits}/{len(keywords)}",
            "improved": after_kw_hits >= before_kw_hits and after_kw_hits > 0,
        },
    ]

    improvements = [
        f"{s['signal']}: {s['before']} -> {s['after']}"
        for s in signal_diff
        if s["improved"]
    ]

    reach_pct = _pct_delta(before["reach"], after["reach"])
    content_score_pct = _pct_delta(before["content_score"], after["content_score"])
    model_flat_note = False

    return {
        "before": before,
        "after": after,
        "optimization": opt,
        "optimized_caption": opt["caption"],
        "visual_scene_summary": opt.get("visual_scene_summary", ""),
        "timing_verdict": opt.get("timing_verdict", timing_audit["timing_verdict"]),
        "recommended_slot": opt.get("recommended_slot", timing_audit["recommended_slot"]),
        "holiday_and_context_note": opt.get(
            "holiday_and_context_note", timing_audit["holiday_hint"]
        ),
        "timing_audit": timing_audit,
        "original_reach": before["reach"],
        "optimized_reach": after["reach"],
        "lift_percentage": reach_pct,
        "improvements": improvements,
        "lift": {
            "reach_pct": reach_pct,
            "interactions_pct": _pct_delta(before["interactions"], after["interactions"]),
            "likes_plus_saves_pct": _pct_delta(
                before["likes_plus_saves"], after["likes_plus_saves"]
            ),
            "engagement_rate_pct": _pct_delta(
                before["engagement_rate"], after["engagement_rate"]
            ),
            "content_score_delta": int(after["content_score"] - before["content_score"]),
            "content_score_pct": content_score_pct,
            "virality_score_delta": int(
                after.get("virality_score", after["content_score"])
                - before.get("virality_score", before["content_score"])
            ),
        },
        "signal_diff": signal_diff,
        "model_flat_note": model_flat_note,
        "target_keywords": keywords,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
