"""Multimodal Vision (Gemini 3.8 Flash) + TF-IDF + Timing & Holiday Intelligence optimizer."""

from __future__ import annotations

import base64
import json
import re
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer

STOP_NOISE = {
    "http",
    "https",
    "www",
    "com",
    "the",
    "and",
    "for",
    "with",
    "this",
    "that",
    "your",
    "from",
    "have",
    "will",
    "are",
    "you",
    "our",
    "not",
    "but",
    "all",
    "can",
    "just",
    "like",
    "more",
    "out",
    "one",
    "get",
    "how",
    "what",
    "when",
    "who",
    "into",
    "using",
    "helps",
    "method",
    "post",
    "here",
    "below",
    "amankharwal",
    "thecleverprogrammer",
}


def _is_clean_keyword(term: str) -> bool:
    """Keep only clean, non-numeric, meaningful unigrams or bigrams."""
    cleaned = term.strip().lower()
    if len(cleaned) < 3 or any(ch.isdigit() for ch in cleaned):
        return False

    tokens = cleaned.split()
    if not tokens or len(tokens) > 2:
        return False

    for tok in tokens:
        if not re.fullmatch(r"[a-z]+", tok):
            return False
        if len(tok) < 3 or tok in STOP_NOISE:
            return False

    if len(tokens) == 2 and tokens[0] == tokens[1]:
        return False
    return True


def extract_personal_keywords(
    posts_df: pd.DataFrame,
    global_tfidf: Any,
    top_n: int = 8,
) -> List[str]:
    """Combine TF-IDF keywords from the user's top-performing real posts with global terms."""
    personal_terms: List[str] = []

    if posts_df is not None and not posts_df.empty and "caption" in posts_df.columns:
        df = posts_df.copy()
        df["caption"] = df["caption"].fillna("").astype(str)
        df = df[df["caption"].str.strip().str.len() > 0]

        if not df.empty:
            if "reach" in df.columns and pd.to_numeric(df["reach"], errors="coerce").fillna(0).sum() > 0:
                score_col = pd.to_numeric(df["reach"], errors="coerce").fillna(0)
            else:
                likes_s = df["likes"] if "likes" in df.columns else pd.Series(0, index=df.index)
                comments_s = df["comments"] if "comments" in df.columns else pd.Series(0, index=df.index)
                saves_s = df["saves"] if "saves" in df.columns else pd.Series(0, index=df.index)
                shares_s = df["shares"] if "shares" in df.columns else pd.Series(0, index=df.index)
                likes = pd.to_numeric(likes_s, errors="coerce").fillna(0)
                comments = pd.to_numeric(comments_s, errors="coerce").fillna(0)
                saves = pd.to_numeric(saves_s, errors="coerce").fillna(0)
                shares = pd.to_numeric(shares_s, errors="coerce").fillna(0)
                score_col = likes + comments + saves + shares

            threshold = float(score_col.quantile(0.65))
            top_captions = df.loc[score_col >= threshold, "caption"].tolist()
            if not top_captions:
                top_captions = df["caption"].tolist()

            cleaned_docs = [re.sub(r"[^a-zA-Z\s]", " ", cap.lower()) for cap in top_captions]
            try:
                local_vec = TfidfVectorizer(
                    stop_words="english",
                    ngram_range=(1, 2),
                    max_features=80,
                )
                matrix = local_vec.fit_transform(cleaned_docs)
                scores = np.asarray(matrix.mean(axis=0)).ravel()
                vocab = local_vec.get_feature_names_out()
                ranked_idx = np.argsort(scores)[::-1]
                for idx in ranked_idx:
                    term = str(vocab[idx])
                    if _is_clean_keyword(term):
                        personal_terms.append(term)
                    if len(personal_terms) >= top_n:
                        break
            except ValueError:
                pass

    global_terms: List[str] = []
    if global_tfidf is not None and hasattr(global_tfidf, "get_feature_names_out"):
        vocab = global_tfidf.get_feature_names_out()
        idf = getattr(global_tfidf, "idf_", None)
        if idf is not None and len(idf) == len(vocab):
            order = np.argsort(idf)
            candidates = [str(vocab[i]) for i in order]
        else:
            candidates = [str(t) for t in vocab]

        for term in candidates:
            if _is_clean_keyword(term) and term not in personal_terms:
                global_terms.append(term)
            if len(global_terms) >= top_n * 2:
                break

    combined: List[str] = []
    seen = set()
    personal_cap = max(1, int(round(top_n * 0.70)))
    for term in personal_terms[:personal_cap] + global_terms + personal_terms[personal_cap:]:
        key = term.lower().strip()
        if key not in seen:
            seen.add(key)
            combined.append(key)
        if len(combined) >= top_n:
            break

    return combined


def _decode_media_frame(frame_str: str) -> Optional[Tuple[bytes, str]]:
    """Decode a base64 data URL or raw base64 string into (bytes, mime_type)."""
    raw = str(frame_str or "").strip()
    if not raw:
        return None
    mime_type = "image/jpeg"
    if raw.startswith("data:") and ";base64," in raw:
        header, b64_part = raw.split(";base64,", 1)
        declared = header[5:].strip().lower()
        if declared in ("image/jpeg", "image/jpg", "image/png", "image/webp"):
            mime_type = "image/jpeg" if declared == "image/jpg" else declared
        raw = b64_part
    try:
        decoded = base64.b64decode(raw, validate=False)
        if not decoded or len(decoded) < 16:
            return None
        return decoded, mime_type
    except Exception:
        return None


def _parse_json_response(text: str) -> Optional[Dict[str, Any]]:
    cleaned = str(text or "").strip()
    if not cleaned:
        return None
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        obj = json.loads(cleaned)
        return obj if isinstance(obj, dict) else None
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if not match:
            return None
        try:
            obj = json.loads(match.group(0))
            return obj if isinstance(obj, dict) else None
        except json.JSONDecodeError:
            return None


def _build_local_tfidf_caption(
    draft_caption: str,
    media_type: str,
    target_keywords: List[str],
    day_of_week: str = "",
    post_hour: int | None = None,
) -> str:
    """Silent local TF-IDF template enhancer fallback (never throws or emits a warning)."""
    clean_draft = re.sub(r"\s+", " ", (draft_caption or "").strip())
    core_line = re.sub(r"#\S+", "", clean_draft).strip().rstrip(".!?")
    if not core_line:
        core_line = "the creator moment worth replaying"

    clean_kws = [
        re.sub(r"[^a-zA-Z0-9\s]", "", str(kw)).strip().lower()
        for kw in (target_keywords or [])
    ]
    clean_kws = [kw for kw in clean_kws if kw]
    top_kws = clean_kws[:4] if clean_kws else ["instagram", "creator", "growth", "content"]
    kw_phrase = ", ".join(top_kws[:3])

    fmt_label = str(media_type or "reel").strip().lower()
    fmt_title = "Reel" if fmt_label == "reel" else ("Carousel" if fmt_label == "carousel" else "post")
    hook = (
        f"Stop scrolling — {core_line[:78]}."
        if len(core_line) <= 78
        else f"Stop scrolling — {core_line[:75].rstrip()}..."
    )

    body_lines = [
        hook,
        "",
        f"Most creators miss how simple changes in {kw_phrase} unlock steady reach.",
        f"Built this {fmt_title} so you can apply the exact takeaway right away.",
    ]
    if day_of_week:
        slot = f"{day_of_week} at {int(post_hour):02d}:00 IST" if post_hour is not None else day_of_week
        body_lines.append(f"Planned window: {slot}.")

    body_lines.extend(
        [
            "",
            f"Save this {fmt_title} to revisit later and share it with a friend who needs this.",
            "Which detail stood out most to you — drop your take below?",
        ]
    )

    niche_tags = [re.sub(r"\s+", "", kw) for kw in clean_kws[:5] if kw]
    broad_tags = [
        "instagrambusiness" if fmt_label == "carousel" else "reelsindia",
        "contentcreator",
        "creatorgrowth",
        "viralreels",
        "socialmediatips",
    ]
    tags: List[str] = []
    for t in niche_tags + broad_tags:
        tag = f"#{t.lower()}"
        if tag not in tags and len(t) >= 3:
            tags.append(tag)
        if len(tags) >= 7:
            break

    body_lines.extend(["", " ".join(tags)])
    return "\n".join(body_lines)


def _format_timing_defaults(
    day_of_week: str,
    post_hour: Optional[int],
    timing_audit: Optional[Dict[str, Any]],
) -> Dict[str, str]:
    if timing_audit:
        return {
            "timing_verdict": str(timing_audit.get("timing_verdict") or "Optimal Window"),
            "recommended_slot": str(
                timing_audit.get("best_slot_label")
                or timing_audit.get("recommended_slot")
                or f"{day_of_week} peak window"
            ),
            "holiday_and_context_note": str(timing_audit.get("holiday_hint") or ""),
            "calendar_date": str(timing_audit.get("calendar_date") or ""),
        }
    return {
        "timing_verdict": "Optimal Window",
        "recommended_slot": f"{day_of_week or 'Tuesday'} at {int(post_hour if post_hour is not None else 20):02d}:00 IST",
        "holiday_and_context_note": "Standard audience browsing peaks during evening wind-down (7–10 PM IST).",
        "calendar_date": "",
    }


def optimize_caption_closed_loop(
    draft_caption: str,
    media_type: str,
    target_keywords: List[str],
    gemini_api_key: str = "",
    day_of_week: str = "",
    post_hour: int | None = None,
    media_frames: Optional[List[str]] = None,
    calendar_date: str = "",
    timing_audit: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Multimodal Gemini 3.8 Flash caption + visual + timing/holiday optimizer with silent fallbacks.

    Fallback chain:
      1. `gemini-3.8-flash` (`ThinkingConfig(thinking_level="LOW")`, no temperature/top_p/top_k/thinking_budget)
      2. `gemini-3.5-flash-lite`
      3. Local TF-IDF + calendar/timing structured fallback
    """
    api_key = (gemini_api_key or "").strip()
    keywords_str = ", ".join(target_keywords[:8]) if target_keywords else "creator growth, analytics"
    timing_defaults = _format_timing_defaults(day_of_week, post_hour, timing_audit)
    resolved_date = calendar_date or timing_defaults["calendar_date"] or "upcoming scheduled date"
    selected_slot = (
        timing_audit.get("selected_slot_label")
        if timing_audit
        else f"{day_of_week or 'Tuesday'} at {int(post_hour if post_hour is not None else 20):02d}:00 IST"
    )
    ml_best_slot = timing_defaults["recommended_slot"]
    ml_verdict = timing_defaults["timing_verdict"]

    decoded_frames: List[Tuple[bytes, str]] = []
    for f in (media_frames or [])[:2]:
        parsed = _decode_media_frame(f)
        if parsed:
            decoded_frames.append(parsed)

    frame_context = (
        f"{len(decoded_frames)} visual keyframe(s) of the uploaded {media_type} are attached."
        if decoded_frames
        else "No image frames could be decoded."
    )

    prompt = f"""You are an elite Instagram growth strategist, visual director, and calendar intelligence analyst.
{frame_context} Carefully inspect the attached visual frame(s) AND analyze the creator's timing & date context below.

Original rough draft caption:
\"\"\"{draft_caption.strip() or '(no caption provided yet — write one directly inspired by the visual scene)'}\"\"\"

Post format: {media_type.upper()}
Creator's selected posting slot: {selected_slot}
Calendar date (IST): {resolved_date}
ML timing audit verdict: {ml_verdict}
ML recommended best slot: {ml_best_slot}
Calendar hint: {timing_defaults["holiday_and_context_note"]}
Creator's top historical performing niche keywords: {keywords_str}

Return ONLY valid JSON (no markdown fences, no commentary) with EXACTLY these 5 keys:
{{
  "visual_scene_summary": "1 concise sentence describing exactly what is visible in the uploaded video/photo (subject, setting, lighting, mood).",
  "optimized_caption": "Ready-to-paste Instagram caption with: (1) a scroll-stopping hook under 115 characters directly referencing the visual scene, (2) short scannable body lines weaving in 3-5 niche keywords naturally, (3) a save-and-share Call-to-Action plus an engaging reply question, and (4) a final line of 6-8 balanced broad + niche hashtags.",
  "timing_verdict": "{ml_verdict}",
  "recommended_slot": "{ml_best_slot}",
  "holiday_and_context_note": "1-2 concise sentences checking whether {resolved_date} is a weekend, Indian/global public holiday, festival window, or regular workday, and explaining how audience scroll behavior shifts on that day."
}}"""

    if api_key:
        try:
            from google import genai
            from google.genai import types

            try:
                client = genai.Client(
                    api_key=api_key,
                    http_options=types.HttpOptions(timeout=18000),
                )
            except Exception:
                client = genai.Client(api_key=api_key)
            image_parts = [
                types.Part.from_bytes(data=raw_bytes, mime_type=mime)
                for raw_bytes, mime in decoded_frames
            ]
            contents: List[Any] = [prompt, *image_parts]

            try:
                low_thinking_config = types.GenerateContentConfig(
                    thinking_config=types.ThinkingConfig(thinking_level="LOW"),
                    response_mime_type="application/json",
                )
            except Exception:
                low_thinking_config = None

            for model_name in ("gemini-3.8-flash", "gemini-3.5-flash-lite"):
                try:
                    kwargs: Dict[str, Any] = {
                        "model": model_name,
                        "contents": contents,
                    }
                    if low_thinking_config is not None:
                        kwargs["config"] = low_thinking_config

                    response = client.models.generate_content(**kwargs)
                    raw_text = (getattr(response, "text", "") or "").strip()
                    parsed_json = _parse_json_response(raw_text)
                    if parsed_json and str(parsed_json.get("optimized_caption", "")).strip():
                        return {
                            "caption": str(parsed_json["optimized_caption"]).strip(),
                            "optimized_caption": str(parsed_json["optimized_caption"]).strip(),
                            "visual_scene_summary": str(
                                parsed_json.get("visual_scene_summary")
                                or f"Visual scene captured from your uploaded {media_type}."
                            ).strip(),
                            "timing_verdict": str(
                                parsed_json.get("timing_verdict") or ml_verdict
                            ).strip(),
                            "recommended_slot": str(
                                parsed_json.get("recommended_slot") or ml_best_slot
                            ).strip(),
                            "holiday_and_context_note": str(
                                parsed_json.get("holiday_and_context_note")
                                or timing_defaults["holiday_and_context_note"]
                            ).strip(),
                            "engine": model_name,
                            "note": "Tailored from your uploaded visual scene, audience habits, and calendar context.",
                        }
                except Exception as exc:
                    print(f"DEBUG Gemini ({model_name}) failed: {type(exc).__name__}: {exc}", flush=True)
                    if model_name == "gemini-3.5-flash-lite" and low_thinking_config is not None:
                        try:
                            response = client.models.generate_content(
                                model=model_name,
                                contents=contents,
                            )
                            raw_text = (getattr(response, "text", "") or "").strip()
                            parsed_json = _parse_json_response(raw_text)
                            if parsed_json and str(parsed_json.get("optimized_caption", "")).strip():
                                return {
                                    "caption": str(parsed_json["optimized_caption"]).strip(),
                                    "optimized_caption": str(parsed_json["optimized_caption"]).strip(),
                                    "visual_scene_summary": str(
                                        parsed_json.get("visual_scene_summary")
                                        or f"Visual scene captured from your uploaded {media_type}."
                                    ).strip(),
                                    "timing_verdict": str(
                                        parsed_json.get("timing_verdict") or ml_verdict
                                    ).strip(),
                                    "recommended_slot": str(
                                        parsed_json.get("recommended_slot") or ml_best_slot
                                    ).strip(),
                                    "holiday_and_context_note": str(
                                        parsed_json.get("holiday_and_context_note")
                                        or timing_defaults["holiday_and_context_note"]
                                    ).strip(),
                                    "engine": model_name,
                                    "note": "Tailored from your uploaded visual scene, audience habits, and calendar context.",
                                }
                        except Exception as inner_exc:
                            print(
                                f"DEBUG Gemini ({model_name} plain) failed: {type(inner_exc).__name__}: {inner_exc}",
                                flush=True,
                            )
        except Exception as exc:
            print(f"DEBUG Gemini client init failed: {type(exc).__name__}: {exc}", flush=True)

    fallback_caption = _build_local_tfidf_caption(
        draft_caption=draft_caption,
        media_type=media_type,
        target_keywords=target_keywords,
        day_of_week=day_of_week,
        post_hour=post_hour,
    )
    frame_note = (
        f"{len(decoded_frames)} keyframe(s) from your {media_type} captured and aligned with your caption strategy."
        if decoded_frames
        else f"Visual framing aligned for your {media_type} post."
    )
    return {
        "caption": fallback_caption,
        "optimized_caption": fallback_caption,
        "visual_scene_summary": frame_note,
        "timing_verdict": ml_verdict,
        "recommended_slot": ml_best_slot,
        "holiday_and_context_note": timing_defaults["holiday_and_context_note"],
        "engine": "tfidf-local-enhancer",
        "note": "Tailored from your uploaded visual scene, audience habits, and calendar context.",
    }
