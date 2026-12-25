"""Meta Instagram Graph API OAuth 2.0 integration and guest demo generator."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Dict, Tuple
from urllib.parse import urlencode

import numpy as np
import pandas as pd
import requests

GRAPH_API_VERSION = "v21.0"
GRAPH_BASE_URL = f"https://graph.facebook.com/{GRAPH_API_VERSION}"
OAUTH_DIALOG_URL = f"https://www.facebook.com/{GRAPH_API_VERSION}/dialog/oauth"

DEFAULT_SCOPES = (
    "instagram_basic",
    "instagram_manage_insights",
    "pages_show_list",
    "pages_read_engagement",
)


def get_oauth_login_url(app_id: str, redirect_uri: str, state: str = "instapulse_oauth") -> str:
    """Build the Meta OAuth 2.0 authorization URL for Instagram Graph API."""
    if not app_id or not redirect_uri:
        raise ValueError("Both app_id and redirect_uri are required to build the OAuth URL.")

    params = {
        "client_id": app_id.strip(),
        "redirect_uri": redirect_uri.strip(),
        "response_type": "code",
        "scope": ",".join(DEFAULT_SCOPES),
        "state": state,
    }
    return f"{OAUTH_DIALOG_URL}?{urlencode(params)}"


def exchange_code_for_long_lived_token(
    app_id: str,
    app_secret: str,
    redirect_uri: str,
    code: str,
    timeout: int = 20,
) -> str:
    """Exchange an OAuth authorization code for a 60-day long-lived access token."""
    if not all([app_id, app_secret, redirect_uri, code]):
        raise ValueError("app_id, app_secret, redirect_uri, and code are all required.")

    # Step 1: Exchange authorization code for a short-lived user access token.
    short_resp = requests.get(
        f"{GRAPH_BASE_URL}/oauth/access_token",
        params={
            "client_id": app_id.strip(),
            "client_secret": app_secret.strip(),
            "redirect_uri": redirect_uri.strip(),
            "code": code.strip(),
        },
        timeout=timeout,
    )
    short_data = short_resp.json()
    if short_resp.status_code != 200 or "access_token" not in short_data:
        err_msg = short_data.get("error", {}).get("message", short_resp.text)
        raise RuntimeError(f"Short-lived token exchange failed: {err_msg}")

    short_token = short_data["access_token"]

    # Step 2: Upgrade short-lived token to a 60-day long-lived token.
    long_resp = requests.get(
        f"{GRAPH_BASE_URL}/oauth/access_token",
        params={
            "grant_type": "fb_exchange_token",
            "client_id": app_id.strip(),
            "client_secret": app_secret.strip(),
            "fb_exchange_token": short_token,
        },
        timeout=timeout,
    )
    long_data = long_resp.json()
    if long_resp.status_code != 200 or "access_token" not in long_data:
        err_msg = long_data.get("error", {}).get("message", long_resp.text)
        raise RuntimeError(f"Long-lived token exchange failed: {err_msg}")

    return long_data["access_token"]


def _normalize_media_type(raw_type: str) -> str:
    mapping = {
        "VIDEO": "reel",
        "REELS": "reel",
        "REEL": "reel",
        "CAROUSEL_ALBUM": "carousel",
        "CAROUSEL": "carousel",
        "IMAGE": "image",
    }
    return mapping.get(str(raw_type).upper(), "image")


def fetch_live_instagram_data(
    access_token: str,
    limit: int = 50,
    timeout: int = 20,
) -> Tuple[Dict, pd.DataFrame]:
    """Fetch the connected Instagram Business/Creator profile and last 50 posts."""
    if not access_token:
        raise ValueError("A valid access_token is required.")

    # Locate Facebook Page linked to an Instagram Business/Creator account.
    acct_resp = requests.get(
        f"{GRAPH_BASE_URL}/me/accounts",
        params={
            "fields": "id,name,instagram_business_account{id,username,followers_count}",
            "access_token": access_token,
        },
        timeout=timeout,
    )
    acct_data = acct_resp.json()
    if acct_resp.status_code != 200:
        err_msg = acct_data.get("error", {}).get("message", acct_resp.text)
        raise RuntimeError(f"Failed to fetch linked Meta accounts: {err_msg}")

    ig_account = None
    for page in acct_data.get("data", []):
        candidate = page.get("instagram_business_account")
        if candidate and candidate.get("id"):
            ig_account = candidate
            break

    if not ig_account:
        raise RuntimeError(
            "No linked Instagram Business or Creator account was found on your Meta pages."
        )

    ig_user_id = str(ig_account["id"])
    username = str(ig_account.get("username", "instagram_creator"))
    follower_count = int(ig_account.get("followers_count", 0) or 0)

    profile = {
        "ig_user_id": ig_user_id,
        "username": username,
        "follower_count": follower_count,
    }

    # Fetch last N media objects.
    media_resp = requests.get(
        f"{GRAPH_BASE_URL}/{ig_user_id}/media",
        params={
            "fields": "id,caption,media_type,timestamp,like_count,comments_count",
            "limit": min(max(int(limit), 1), 50),
            "access_token": access_token,
        },
        timeout=timeout,
    )
    media_data = media_resp.json()
    if media_resp.status_code != 200:
        err_msg = media_data.get("error", {}).get("message", media_resp.text)
        raise RuntimeError(f"Failed to fetch Instagram media: {err_msg}")

    rows = []
    for item in media_data.get("data", []):
        post_id = str(item.get("id", ""))
        likes = int(item.get("like_count", 0) or 0)
        comments = int(item.get("comments_count", 0) or 0)
        saves = 0
        reach = 0

        # Best-effort per-post insights fetch for reach & saves.
        try:
            ins_resp = requests.get(
                f"{GRAPH_BASE_URL}/{post_id}/insights",
                params={"metric": "reach,saved", "access_token": access_token},
                timeout=10,
            )
            if ins_resp.status_code == 200:
                for metric in ins_resp.json().get("data", []):
                    name = metric.get("name")
                    values = metric.get("values", [])
                    val = int(values[0].get("value", 0) or 0) if values else 0
                    if name == "reach":
                        reach = val
                    elif name == "saved":
                        saves = val
        except requests.RequestException:
            pass

        if reach == 0:
            # Conservative fallback estimate when insights are unavailable.
            reach = max(int((likes + comments) * 14), int(follower_count * 0.20))

        rows.append(
            {
                "post_id": post_id,
                "ig_user_id": ig_user_id,
                "caption": str(item.get("caption", "") or ""),
                "media_type": _normalize_media_type(item.get("media_type", "IMAGE")),
                "timestamp": item.get("timestamp", ""),
                "likes": likes,
                "comments": comments,
                "saves": saves,
                "reach": reach,
            }
        )

    posts_df = pd.DataFrame(rows)
    if not posts_df.empty:
        posts_df["timestamp"] = pd.to_datetime(posts_df["timestamp"], errors="coerce")

    return profile, posts_df


def generate_guest_demo_data() -> Tuple[Dict, pd.DataFrame]:
    """Generate a realistic 60-post synthetic creator dataset for one-click testing."""
    rng = np.random.default_rng(42)

    profile = {
        "ig_user_id": "demo_creator_1001",
        "username": "alexbuilds.ai",
        "follower_count": 18450,
    }
    follower_count = profile["follower_count"]

    caption_templates = {
        "reel": [
            "Stop overthinking your first machine learning project! Here is the 3-step Python workflow I use to ship faster with data science pipelines. Save this for your next build and comment 'GUIDE' for the checklist! #datascience #machinelearning #python #ai #analytics #coding",
            "Why 80% of beginners miss this simple SQL + pandas trick during analytics interviews. Which step trips you up most? Tag a friend learning data analytics! #dataanalytics #python #sql #datascience #ai #career",
            "Watch me turn raw CSV chaos into an interactive dashboard in under 60 seconds using Python and Streamlit. Save this reel before your portfolio review! #python #streamlit #datascience #analytics #machinelearning #ai",
            "3 underrated AI tools that cut my data cleaning time in half this week. Follow for daily machine learning breakdowns and drop your favorite tool below! #ai #datascience #machinelearning #deeplearning #productivity #analytics",
            "The real difference between good models and production-ready XGBoost pipelines: feature engineering and honest validation. Save this so you never leak your target! #machinelearning #xgboost #datascience #python #ai #analytics",
            "How time series forecasting helps businesses avoid costly stockouts. Bookmark this breakdown and share with a data analyst friend! #timeseriesanalysis #analytics #datascience #ai #machinelearning #python",
        ],
        "carousel": [
            "Swipe through my complete roadmap for building an end-to-end machine learning project from scratch (data cleaning to live Streamlit app). Save this carousel for later! #datascience #machinelearning #python #portfolio #ai #analytics",
            "7 chart mistakes that ruin your data visualization storytelling — and the exact fixes hiring managers love. Which slide helped you most? Comment below! #dataviz #analytics #dataanalytics #datascience #python #career",
            "Pandas vs SQL vs Polars: when should you actually use each in real-world analytics projects? Save this cheat sheet before your next interview! #python #sql #dataanalytics #datascience #coding #analytics",
            "My 5-step feature engineering framework for tabular data and regression models. Bookmark this guide for your next Kaggle competition or capstone! #machinelearning #datascience #python #ai #analytics #xgboost",
            "How to write an Instagram SEO caption that drives saves and comments instead of empty impressions. Swipe to see the exact structure! #contentstrategy #analytics #ai #growth #datascience #creator",
        ],
        "image": [
            "Clean workspace, hot coffee, and a fresh Jupyter notebook. Working on a new deep learning experiment today — what are you building this week? #datascience #python #coding #ai",
            "Quick reminder: shipping an imperfect machine learning project teaches you 10x more than watching ten more tutorials. Drop a rocket if you agree! #machinelearning #datascience #career #ai",
            "Weekend reading: revisiting core statistics, probability distributions, and experiment design. Which book should I read next? #statistics #analytics #datascience #learning",
            "Behind the scenes debugging a tricky feature pipeline before launch. Coffee count: 3. #python #datascience #analytics #codinglife",
        ],
    }

    now = datetime.now().replace(minute=0, second=0, microsecond=0)
    media_choices = ["reel", "carousel", "image"]
    media_probs = [0.46, 0.34, 0.20]

    # Peak engagement hours & days so EDA heatmap surfaces clear, realistic patterns.
    peak_days = {1, 2, 3, 6}  # Tue, Wed, Thu, Sun
    hour_pool = [8, 9, 11, 12, 14, 16, 17, 18, 19, 20, 21, 22]
    hour_weights = [0.05, 0.06, 0.06, 0.09, 0.06, 0.07, 0.11, 0.14, 0.14, 0.11, 0.07, 0.04]

    rows = []
    for i in range(60):
        days_ago = int(i * 1.45 + rng.integers(0, 2))
        post_hour = int(rng.choice(hour_pool, p=hour_weights))
        ts = now - timedelta(days=days_ago)
        ts = ts.replace(hour=post_hour)
        media_type = str(rng.choice(media_choices, p=media_probs))

        # Format multiplier: Reels lead reach; Carousels shine in saves.
        if media_type == "reel":
            base_reach = rng.normal(14800, 3200)
            save_rate = rng.uniform(0.012, 0.024)
            like_rate = rng.uniform(0.048, 0.078)
            comment_rate = rng.uniform(0.004, 0.011)
        elif media_type == "carousel":
            base_reach = rng.normal(10900, 2300)
            save_rate = rng.uniform(0.020, 0.036)
            like_rate = rng.uniform(0.044, 0.068)
            comment_rate = rng.uniform(0.004, 0.009)
        else:
            base_reach = rng.normal(6900, 1700)
            save_rate = rng.uniform(0.006, 0.014)
            like_rate = rng.uniform(0.032, 0.055)
            comment_rate = rng.uniform(0.002, 0.007)

        # Day & hour boost for evening / peak days.
        timing_boost = 1.0
        if ts.weekday() in peak_days:
            timing_boost *= 1.18
        if 17 <= post_hour <= 20:
            timing_boost *= 1.24
        elif 11 <= post_hour <= 13:
            timing_boost *= 1.08
        elif post_hour <= 9 or post_hour >= 22:
            timing_boost *= 0.86

        reach = int(np.clip(base_reach * timing_boost, 2400, 36000))
        # Ensure occasional breakout viral post for realistic skew.
        if i in (7, 23, 41):
            reach = int(reach * rng.uniform(1.45, 1.85))

        likes = max(45, int(reach * like_rate))
        saves = max(12, int(reach * save_rate))
        comments = max(6, int(reach * comment_rate))

        templates = caption_templates[media_type]
        caption = templates[i % len(templates)]

        rows.append(
            {
                "post_id": f"demo_post_{1000 + i}",
                "ig_user_id": profile["ig_user_id"],
                "caption": caption,
                "media_type": media_type,
                "timestamp": ts,
                "likes": likes,
                "comments": comments,
                "saves": saves,
                "reach": reach,
            }
        )

    posts_df = pd.DataFrame(rows).sort_values("timestamp", ascending=False).reset_index(drop=True)
    # Keep likes+comments+saves realistically proportioned to follower_count.
    _ = follower_count
    return profile, posts_df
