"""Production Meta Instagram Graph API OAuth 2.0 integration (no synthetic/demo fallbacks)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Tuple
from urllib.parse import urlencode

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

SIXTY_DAYS_SECONDS = 60 * 24 * 60 * 60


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
) -> Dict[str, Any]:
    """Exchange an OAuth authorization code for a 60-day long-lived access token.

    Returns:
        {"access_token": str, "expires_in": int, "token_expires_at": str}
    """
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
    expires_in = int(short_data.get("expires_in", SIXTY_DAYS_SECONDS) or SIXTY_DAYS_SECONDS)
    final_token = short_token

    # Step 2: Immediately exchange for a 60-day Long-Lived Access Token.
    try:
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
        if long_resp.status_code == 200 and "access_token" in long_data:
            final_token = long_data["access_token"]
            expires_in = int(long_data.get("expires_in", SIXTY_DAYS_SECONDS) or SIXTY_DAYS_SECONDS)
    except requests.RequestException:
        pass

    token_expires_at = (
        datetime.now(timezone.utc) + timedelta(seconds=expires_in)
    ).isoformat(timespec="seconds")

    return {
        "access_token": final_token,
        "expires_in": expires_in,
        "token_expires_at": token_expires_at,
    }


def _normalize_media_type(raw_type: str, product_type: str = "") -> str:
    if str(product_type).upper() in ("REELS", "REEL"):
        return "reel"
    mapping = {
        "VIDEO": "reel",
        "REELS": "reel",
        "REEL": "reel",
        "CAROUSEL_ALBUM": "carousel",
        "CAROUSEL": "carousel",
        "IMAGE": "image",
    }
    return mapping.get(str(raw_type).upper(), "image")


def _fetch_post_insights(
    post_id: str,
    access_token: str,
    timeout: int = 10,
) -> Dict[str, Any]:
    """Fetch reach, views/plays, saved, shares, and total_interactions for a media object."""
    metrics: Dict[str, Any] = {
        "reach": 0,
        "views": 0,
        "plays": 0,
        "saved": 0,
        "shares": 0,
        "total_interactions": 0,
        "available": False,
        "returned_metrics": set(),
    }

    def _parse(resp_json: Dict[str, Any]) -> None:
        for metric in resp_json.get("data", []):
            name = metric.get("name")
            values = metric.get("values", [])
            val = int(values[0].get("value", 0) or 0) if values else 0
            if name in ("reach", "views", "plays", "saved", "shares", "total_interactions"):
                metrics[name] = val
                metrics["returned_metrics"].add(name)
        if metrics["returned_metrics"]:
            metrics["available"] = True
        # Prefer actual reach; if Reel reach is 0/absent, use plays/views when available.
        if metrics["reach"] <= 0:
            alt_reach = max(metrics["views"], metrics["plays"])
            if alt_reach > 0:
                metrics["reach"] = alt_reach

    metric_attempts = (
        "reach,saved,shares,total_interactions,views",
        "reach,saved,shares,total_interactions,plays",
        "reach,saved,shares,total_interactions",
        "reach,saved,shares,views",
        "reach,saved,shares",
        "reach,saved",
    )
    for metric_list in metric_attempts:
        try:
            ins_resp = requests.get(
                f"{GRAPH_BASE_URL}/{post_id}/insights",
                params={"metric": metric_list, "access_token": access_token},
                timeout=timeout,
            )
            if ins_resp.status_code == 200:
                _parse(ins_resp.json())
                return metrics
        except requests.RequestException:
            return metrics

    return metrics


def _fetch_audience_active_hours(
    ig_user_id: str,
    access_token: str,
    timeout: int = 10,
) -> List[Dict[str, Any]]:
    """Best-effort fetch of audience online hours via `online_followers`."""
    try:
        resp = requests.get(
            f"{GRAPH_BASE_URL}/{ig_user_id}/insights",
            params={
                "metric": "online_followers",
                "period": "lifetime",
                "access_token": access_token,
            },
            timeout=timeout,
        )
        if resp.status_code != 200:
            return []
        data = resp.json().get("data", [])
        if not data:
            return []
        values = data[0].get("values", [])
        if not values:
            return []
        hour_map = values[0].get("value", {})
        if not isinstance(hour_map, dict):
            return []
        return [
            {"hour": int(h), "followers_online": int(cnt or 0)}
            for h, cnt in sorted(hour_map.items(), key=lambda kv: int(kv[0]))
        ]
    except (requests.RequestException, ValueError, TypeError):
        return []


def _redact_tokens(obj: Any) -> Any:
    """Recursively mask any `access_token` fields before printing debug logs."""
    if isinstance(obj, dict):
        return {
            k: ("<redacted>" if k == "access_token" and v else _redact_tokens(v))
            for k, v in obj.items()
        }
    if isinstance(obj, list):
        return [_redact_tokens(item) for item in obj]
    return obj


def _extract_linked_ig(page: Dict[str, Any]) -> Dict[str, Any] | None:
    """Check both `instagram_business_account` and `connected_instagram_account` on a Page."""
    for key in ("instagram_business_account", "connected_instagram_account"):
        candidate = page.get(key)
        if isinstance(candidate, dict) and candidate.get("id"):
            return candidate
    return None


def fetch_live_instagram_data(
    access_token: str,
    limit: int = 100,
    timeout: int = 20,
) -> Tuple[Dict[str, Any], pd.DataFrame, List[Dict[str, Any]]]:
    """Fetch the linked Instagram Business/Creator profile, last 50-100 posts, and active hours."""
    if not access_token:
        raise ValueError("A valid access_token is required.")

    ig_fields = "id,username,followers_count,media_count,profile_picture_url"
    page_fields = (
        f"id,name,access_token,"
        f"instagram_business_account{{{ig_fields}}},"
        f"connected_instagram_account{{{ig_fields}}}"
    )

    # 1. Query /me/accounts for linked Facebook Pages & IG Business/Creator accounts.
    acct_resp = requests.get(
        f"{GRAPH_BASE_URL}/me/accounts",
        params={
            "fields": page_fields,
            "access_token": access_token,
        },
        timeout=timeout,
    )
    pages_response = acct_resp.json()
    print("DEBUG /me/accounts:", _redact_tokens(pages_response), flush=True)

    if acct_resp.status_code != 200:
        err_msg = pages_response.get("error", {}).get("message", acct_resp.text)
        raise RuntimeError(f"Failed to fetch linked Meta accounts: {err_msg}")

    found_page_names: List[str] = []
    ig_account: Dict[str, Any] | None = None

    pages_list = pages_response.get("data", []) or []
    for page in pages_list:
        page_name = str(page.get("name") or page.get("id") or "Unnamed Page")
        if page_name not in found_page_names:
            found_page_names.append(page_name)
        candidate = _extract_linked_ig(page)
        if candidate:
            ig_account = candidate
            break

    # 2. If /me/accounts returned empty or had no linked IG account, check Business Portfolio owned pages.
    if not ig_account:
        try:
            biz_resp = requests.get(
                f"{GRAPH_BASE_URL}/me/businesses",
                params={
                    "fields": (
                        f"id,name,"
                        f"owned_pages{{{page_fields}}},"
                        f"client_pages{{{page_fields}}}"
                    ),
                    "access_token": access_token,
                },
                timeout=timeout,
            )
            biz_data = biz_resp.json()
            print("DEBUG /me/businesses:", _redact_tokens(biz_data), flush=True)
            if biz_resp.status_code == 200:
                for biz in biz_data.get("data", []) or []:
                    for edge in ("owned_pages", "client_pages"):
                        for page in (biz.get(edge) or {}).get("data", []) or []:
                            page_name = str(page.get("name") or page.get("id") or "Unnamed Page")
                            if page_name not in found_page_names:
                                found_page_names.append(page_name)
                            candidate = _extract_linked_ig(page)
                            if candidate:
                                ig_account = candidate
                                break
                        if ig_account:
                            break
                    if ig_account:
                        break
        except requests.RequestException:
            pass

    # 3. Fallback: check /me directly for Unified Login edge cases.
    if not ig_account:
        try:
            me_resp = requests.get(
                f"{GRAPH_BASE_URL}/me",
                params={
                    "fields": (
                        f"id,name,"
                        f"instagram_business_account{{{ig_fields}}},"
                        f"connected_instagram_account{{{ig_fields}}}"
                    ),
                    "access_token": access_token,
                },
                timeout=timeout,
            )
            if me_resp.status_code == 200:
                ig_account = _extract_linked_ig(me_resp.json())
        except requests.RequestException:
            pass

    if not ig_account:
        if found_page_names:
            pages_str = ", ".join(found_page_names)
            raise RuntimeError(
                f"Found Facebook Pages [{pages_str}], but none had a Creator/Business Instagram account linked."
            )
        raise RuntimeError(
            "No Facebook Pages or linked Instagram Business/Creator accounts were returned by Meta. "
            "Ensure your Instagram account is switched to Business or Creator, linked to a Facebook Page, "
            "and selected during Meta authorization."
        )

    ig_user_id = str(ig_account["id"])
    username = str(ig_account.get("username", "instagram_creator"))
    follower_count = int(ig_account.get("followers_count", 0) or 0)
    raw_media_count = ig_account.get("media_count")
    media_count: int | None = (
        int(raw_media_count)
        if raw_media_count is not None and str(raw_media_count).strip() != ""
        else None
    )
    profile_pic = str(ig_account.get("profile_picture_url", "") or "")

    # Pull fresh profile details directly from the IG node.
    try:
        prof_resp = requests.get(
            f"{GRAPH_BASE_URL}/{ig_user_id}",
            params={"fields": ig_fields, "access_token": access_token},
            timeout=timeout,
        )
        if prof_resp.status_code == 200:
            prof_data = prof_resp.json()
            username = str(prof_data.get("username", username))
            follower_count = int(prof_data.get("followers_count", follower_count) or 0)
            if "media_count" in prof_data and prof_data.get("media_count") is not None:
                try:
                    media_count = int(prof_data["media_count"])
                except (ValueError, TypeError):
                    pass
            profile_pic = str(prof_data.get("profile_picture_url", profile_pic) or "")
    except requests.RequestException:
        pass

    profile = {
        "ig_user_id": ig_user_id,
        "username": username,
        "follower_count": follower_count,
        "media_count": media_count,
        "profile_pic": profile_pic,
    }

    # Fetch last 50–100 posts with pagination.
    target_limit = min(max(int(limit), 1), 100)
    media_items: List[Dict[str, Any]] = []
    next_url: str | None = f"{GRAPH_BASE_URL}/{ig_user_id}/media"
    next_params: Dict[str, Any] | None = {
        "fields": (
            "id,caption,media_type,media_product_type,media_url,"
            "thumbnail_url,permalink,timestamp,like_count,comments_count"
        ),
        "limit": min(target_limit, 50),
        "access_token": access_token,
    }

    while next_url and len(media_items) < target_limit:
        media_resp = requests.get(next_url, params=next_params, timeout=timeout)
        media_data = media_resp.json()
        if media_resp.status_code != 200:
            if media_items:
                break
            err_msg = media_data.get("error", {}).get("message", media_resp.text)
            raise RuntimeError(f"Failed to fetch Instagram media: {err_msg}")

        batch = media_data.get("data", [])
        if not batch:
            break
        media_items.extend(batch)
        next_url = media_data.get("paging", {}).get("next")
        next_params = None

    rows = []
    for item in media_items[:target_limit]:
        post_id = str(item.get("id", ""))
        likes = int(item.get("like_count", 0) or 0)
        comments = int(item.get("comments_count", 0) or 0)

        insights = _fetch_post_insights(post_id, access_token)
        reach = int(insights["reach"])
        saves = int(insights["saved"])
        shares = int(insights["shares"])
        returned = insights.get("returned_metrics", set())
        insights_available = bool(returned & {"reach", "views", "plays"})
        raw_media_type = str(item.get("media_type", "IMAGE") or "IMAGE")
        product_type = str(item.get("media_product_type", "") or "").upper()

        rows.append(
            {
                "post_id": post_id,
                "ig_user_id": ig_user_id,
                "caption": str(item.get("caption", "") or ""),
                "media_type": _normalize_media_type(raw_media_type, product_type),
                "media_product_type": product_type,
                "media_url": str(item.get("media_url", "") or ""),
                "thumbnail_url": str(item.get("thumbnail_url", "") or ""),
                "permalink": str(item.get("permalink", "") or ""),
                "insights_available": insights_available,
                "timestamp": item.get("timestamp", ""),
                "likes": likes,
                "comments": comments,
                "saves": saves,
                "shares": shares,
                "reach": reach,
            }
        )

    posts_df = pd.DataFrame(rows)
    if not posts_df.empty:
        try:
            from zoneinfo import ZoneInfo

            ist_tz = ZoneInfo("Asia/Kolkata")
        except Exception:
            ist_tz = timezone(timedelta(hours=5, minutes=30))
        posts_df["timestamp"] = pd.to_datetime(
            posts_df["timestamp"], errors="coerce", utc=True
        ).dt.tz_convert(ist_tz)

    active_hours = _fetch_audience_active_hours(ig_user_id, access_token)
    return profile, posts_df, active_hours
