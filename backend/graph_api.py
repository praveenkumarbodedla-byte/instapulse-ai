"""Production Meta Instagram Graph API OAuth 2.0 integration (no synthetic/demo fallbacks)."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Tuple
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

import pandas as pd
import requests
from requests.adapters import HTTPAdapter

_THREAD_SESSION: requests.Session | None = None


def _get_http_session() -> requests.Session:
    """Shared keep-alive HTTP session with pooled connections for Graph API calls."""
    global _THREAD_SESSION
    if _THREAD_SESSION is None:
        sess = requests.Session()
        adapter = HTTPAdapter(pool_connections=12, pool_maxsize=12)
        sess.mount("https://", adapter)
        sess.mount("http://", adapter)
        _THREAD_SESSION = sess
    return _THREAD_SESSION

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


def ensure_oauth_scopes(url: str, required_scopes: Tuple[str, ...] = DEFAULT_SCOPES) -> str:
    """Guarantee that an OAuth login URL requests every required scope (notably `instagram_manage_insights`)."""
    raw = str(url or "").strip()
    if not raw:
        return raw
    try:
        parsed = urlparse(raw)
        pairs = parse_qsl(parsed.query, keep_blank_values=True)
        found_scope = False
        new_pairs: List[Tuple[str, str]] = []
        for k, v in pairs:
            if k == "scope":
                found_scope = True
                existing = [s.strip() for s in v.split(",") if s.strip()]
                for req in required_scopes:
                    if req not in existing:
                        existing.append(req)
                new_pairs.append((k, ",".join(existing)))
            else:
                new_pairs.append((k, v))
        if not found_scope:
            new_pairs.append(("scope", ",".join(required_scopes)))
        return urlunparse(parsed._replace(query=urlencode(new_pairs, safe=",")))
    except Exception:
        return raw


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


def _log_granted_permissions(access_token: str, timeout: int = 10) -> Dict[str, List[str]]:
    """Log granted vs. declined Meta permissions without exposing the token."""
    summary: Dict[str, List[str]] = {"granted": [], "declined": []}
    try:
        resp = requests.get(
            f"{GRAPH_BASE_URL}/me/permissions",
            params={"access_token": access_token},
            timeout=timeout,
        )
        data = resp.json() if resp.content else {}
        if resp.status_code != 200:
            err = data.get("error", {}) if isinstance(data, dict) else {}
            print(
                f"DEBUG /me/permissions failed status={resp.status_code} "
                f"code={err.get('code')} message={err.get('message')}",
                flush=True,
            )
            return summary
        for row in data.get("data", []) or []:
            perm = str(row.get("permission") or "")
            status = str(row.get("status") or "")
            if perm and status == "granted":
                summary["granted"].append(perm)
            elif perm and status in ("declined", "expired"):
                summary["declined"].append(perm)
        print(
            f"DEBUG /me/permissions granted={summary['granted']} declined={summary['declined']}",
            flush=True,
        )
    except requests.RequestException as exc:
        print(f"DEBUG /me/permissions exception={type(exc).__name__}", flush=True)
    return summary


def _format_graph_error(resp_status: int, payload: Any) -> Tuple[str, Optional[int], bool]:
    """Extract a redacted, human-readable error string and whether it indicates missing permission."""
    err = payload.get("error", {}) if isinstance(payload, dict) else {}
    code = err.get("code")
    subcode = err.get("error_subcode")
    etype = err.get("type", "")
    msg = str(err.get("message") or "").strip()
    trace = err.get("fbtrace_id", "")
    is_perm = code in (10, 200, 210, 283) or "permission" in msg.lower() or "instagram_manage_insights" in msg.lower()
    if is_perm and "instagram_manage_insights" not in msg.lower():
        readable = f"Permission denied ({code}): {msg or 'Missing instagram_manage_insights permission'}"
    else:
        readable = msg or f"HTTP {resp_status}"
    log_str = (
        f"status={resp_status} code={code} subcode={subcode} type={etype} "
        f"message={msg} fbtrace_id={trace}"
    )
    return (readable if not msg else readable), code, is_perm if is_perm else ("not authorized" in msg.lower())


def _fetch_post_insights(
    post_id: str,
    access_token: str,
    page_access_token: str = "",
    timeout: int = 12,
) -> Dict[str, Any]:
    """Fetch official v21/v22 reach, views, saved, shares, and total_interactions separately.

    Never fabricates zero for unavailable metrics and never merges views into reach.
    Logs safe, redacted API error details without exposing tokens.
    """
    metrics: Dict[str, Any] = {
        "reach": None,
        "views": None,
        "saved": None,
        "shares": None,
        "total_interactions": None,
        "reach_available": False,
        "views_available": False,
        "saves_available": False,
        "shares_available": False,
        "available": False,
        "error": "",
        "permission_error": False,
    }

    def _parse(resp_json: Dict[str, Any]) -> int:
        parsed_count = 0
        for metric in resp_json.get("data", []) or []:
            name = metric.get("name")
            values = metric.get("values", [])
            if not values:
                continue
            raw_val = values[0].get("value")
            if raw_val is None:
                continue
            try:
                val = int(raw_val)
            except (ValueError, TypeError):
                continue
            if name in ("reach", "views", "saved", "shares", "total_interactions"):
                metrics[name] = val
                if name == "reach":
                    metrics["reach_available"] = True
                elif name == "views":
                    metrics["views_available"] = True
                elif name == "saved":
                    metrics["saves_available"] = True
                elif name == "shares":
                    metrics["shares_available"] = True
                parsed_count += 1
        if parsed_count > 0:
            metrics["available"] = True
        return parsed_count

    tokens_to_try = [t for t in [access_token, page_access_token] if t]
    # De-duplicate while preserving order.
    dedup_tokens: List[str] = []
    for tok in tokens_to_try:
        if tok not in dedup_tokens:
            dedup_tokens.append(tok)

    metric_attempts = (
        "reach,views,saved,shares,total_interactions",
        "reach,views,saved,shares",
        "reach,saved,shares,total_interactions",
        "reach,saved,shares",
        "reach,saved",
    )

    last_error = ""
    saw_perm_error = False

    for token_idx, tok in enumerate(dedup_tokens):
        tok_label = "user_token" if token_idx == 0 else "page_token"
        for metric_list in metric_attempts:
            try:
                ins_resp = _get_http_session().get(
                    f"{GRAPH_BASE_URL}/{post_id}/insights",
                    params={"metric": metric_list, "access_token": tok},
                    timeout=timeout,
                )
                body = ins_resp.json() if ins_resp.content else {}
                if ins_resp.status_code == 200:
                    count = _parse(body)
                    print(
                        f"DEBUG insights OK post={post_id} token={tok_label} metrics={metric_list} "
                        f"parsed={count} reach={metrics['reach']} views={metrics['views']} "
                        f"saved={metrics['saved']} shares={metrics['shares']}",
                        flush=True,
                    )
                    # If views wasn't in the successful batch, try fetching views individually (v21/v22 safe).
                    if not metrics["views_available"]:
                        try:
                            vr = _get_http_session().get(
                                f"{GRAPH_BASE_URL}/{post_id}/insights",
                                params={"metric": "views", "access_token": tok},
                                timeout=timeout,
                            )
                            if vr.status_code == 200:
                                _parse(vr.json())
                        except requests.RequestException:
                            pass
                    return metrics

                err_msg, code, is_perm = _format_graph_error(ins_resp.status_code, body)
                print(
                    f"DEBUG insights FAIL post={post_id} token={tok_label} metrics={metric_list} "
                    f"status={ins_resp.status_code} code={code} err={err_msg}",
                    flush=True,
                )
                last_error = err_msg
                if is_perm or code == 190:
                    saw_perm_error = is_perm
                    # Don't spam more metric combinations on an unprivileged or expired token.
                    break
            except requests.RequestException as exc:
                last_error = f"Network error contacting Instagram Insights ({type(exc).__name__})"
                print(
                    f"DEBUG insights EXC post={post_id} token={tok_label} err={type(exc).__name__}",
                    flush=True,
                )
                break

        # Final per-metric probe on non-permission failures (e.g., if one metric isn't supported for this media type).
        if not saw_perm_error and not metrics["available"]:
            for single_metric in ("reach", "views", "saved", "shares"):
                try:
                    sr = _get_http_session().get(
                        f"{GRAPH_BASE_URL}/{post_id}/insights",
                        params={"metric": single_metric, "access_token": tok},
                        timeout=timeout,
                    )
                    if sr.status_code == 200:
                        _parse(sr.json())
                    else:
                        err_msg, code, is_perm = _format_graph_error(sr.status_code, sr.json() if sr.content else {})
                        print(
                            f"DEBUG insights single FAIL post={post_id} metric={single_metric} "
                            f"status={sr.status_code} code={code} err={err_msg}",
                            flush=True,
                        )
                        last_error = err_msg
                        if is_perm:
                            saw_perm_error = True
                            break
                except requests.RequestException:
                    continue
            if metrics["available"]:
                return metrics

    metrics["error"] = last_error or "Instagram Insights unavailable for this post."
    metrics["permission_error"] = saw_perm_error
    return metrics


def _fetch_audience_active_hours(
    ig_user_id: str,
    access_token: str,
    timeout: int = 10,
) -> List[Dict[str, Any]]:
    """Best-effort fetch of audience online hours via `online_followers`."""
    try:
        resp = _get_http_session().get(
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
    linked_page_token = ""

    perms_summary = _log_granted_permissions(access_token)

    pages_list = pages_response.get("data", []) or []
    for page in pages_list:
        page_name = str(page.get("name") or page.get("id") or "Unnamed Page")
        if page_name not in found_page_names:
            found_page_names.append(page_name)
        candidate = _extract_linked_ig(page)
        if candidate:
            ig_account = candidate
            linked_page_token = str(page.get("access_token") or "")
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
                                linked_page_token = str(page.get("access_token") or "")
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

    # Pull fresh profile details directly from the IG node only if missing from /me/accounts.
    if not (ig_account.get("username") and ig_account.get("followers_count") is not None and ig_account.get("media_count") is not None):
        try:
            prof_resp = _get_http_session().get(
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

    # Fetch last 50–100 posts with pagination using pooled keep-alive session.
    http = _get_http_session()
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
        media_resp = http.get(next_url, params=next_params, timeout=timeout)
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

    items_slice = media_items[:target_limit]

    # Skip hammering every post if /me/permissions already reported instagram_manage_insights declined.
    perm_declined = "instagram_manage_insights" in (perms_summary.get("declined") or [])

    def _build_row(item: Dict[str, Any], insights: Dict[str, Any]) -> Dict[str, Any]:
        post_id = str(item.get("id", ""))
        likes = int(item.get("like_count", 0) or 0)
        comments = int(item.get("comments_count", 0) or 0)
        raw_media_type = str(item.get("media_type", "IMAGE") or "IMAGE")
        product_type = str(item.get("media_product_type", "") or "").upper()
        return {
            "post_id": post_id,
            "ig_user_id": ig_user_id,
            "caption": str(item.get("caption", "") or ""),
            "media_type": _normalize_media_type(raw_media_type, product_type),
            "media_product_type": product_type,
            "media_url": str(item.get("media_url", "") or ""),
            "thumbnail_url": str(item.get("thumbnail_url", "") or ""),
            "permalink": str(item.get("permalink", "") or ""),
            "insights_available": bool(insights["available"]),
            "reach_available": bool(insights["reach_available"]),
            "views_available": bool(insights["views_available"]),
            "saves_available": bool(insights["saves_available"]),
            "shares_available": bool(insights["shares_available"]),
            "insights_error": str(insights.get("error") or ""),
            "timestamp": item.get("timestamp", ""),
            "likes": likes,
            "comments": comments,
            "saves": insights["saved"],
            "shares": insights["shares"],
            "reach": insights["reach"],
            "views": insights["views"],
        }

    empty_perm_insights = {
        "reach": None,
        "views": None,
        "saved": None,
        "shares": None,
        "total_interactions": None,
        "reach_available": False,
        "views_available": False,
        "saves_available": False,
        "shares_available": False,
        "available": False,
        "error": "Missing instagram_manage_insights permission",
        "permission_error": True,
    }

    rows: List[Dict[str, Any]] = []
    if perm_declined or not items_slice:
        rows = [_build_row(item, empty_perm_insights) for item in items_slice]
        active_hours = _fetch_audience_active_hours(ig_user_id, access_token)
    else:
        # Controlled parallel Insights + active_hours fetching (max 6 concurrent workers).
        workers = min(6, max(2, len(items_slice)))
        insights_by_idx: Dict[int, Dict[str, Any]] = {}
        with ThreadPoolExecutor(max_workers=workers) as pool:
            active_future = pool.submit(_fetch_audience_active_hours, ig_user_id, access_token)
            future_map = {
                pool.submit(
                    _fetch_post_insights,
                    str(item.get("id", "")),
                    access_token,
                    linked_page_token,
                ): idx
                for idx, item in enumerate(items_slice)
            }
            for fut in as_completed(future_map):
                idx = future_map[fut]
                try:
                    insights_by_idx[idx] = fut.result()
                except Exception as exc:
                    insights_by_idx[idx] = {
                        **empty_perm_insights,
                        "error": f"Insights fetch error ({type(exc).__name__})",
                        "permission_error": False,
                    }
            try:
                active_hours = active_future.result()
            except Exception:
                active_hours = []

        rows = [
            _build_row(item, insights_by_idx.get(idx, empty_perm_insights))
            for idx, item in enumerate(items_slice)
        ]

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

    return profile, posts_df, active_hours
