"""TF-IDF niche keyword mining and Google Gemini closed-loop caption optimizer."""

from __future__ import annotations

import re
from typing import Any, Dict, List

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
                likes = pd.to_numeric(df.get("likes", 0), errors="coerce").fillna(0)
                comments = pd.to_numeric(df.get("comments", 0), errors="coerce").fillna(0)
                saves = pd.to_numeric(df.get("saves", 0), errors="coerce").fillna(0)
                shares = pd.to_numeric(df.get("shares", 0), errors="coerce").fillna(0)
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


def optimize_caption_closed_loop(
    draft_caption: str,
    media_type: str,
    target_keywords: List[str],
    gemini_api_key: str = "",
    day_of_week: str = "",
    post_hour: int | None = None,
) -> Dict[str, str]:
    """Rewrite a rough Instagram draft using Google Gemini (`gemini-2.5-flash`, fallback `gemini-2.0-flash`)."""
    api_key = (gemini_api_key or "").strip()
    if not api_key:
        raise RuntimeError(
            "AI Caption Studio is temporarily unavailable right now. Please try again shortly."
        )

    keywords_str = ", ".join(target_keywords[:8]) if target_keywords else "creator growth, analytics"
    timing_str = ""
    if day_of_week and post_hour is not None:
        timing_str = f"{day_of_week} at {int(post_hour):02d}:00"
    elif day_of_week:
        timing_str = day_of_week
    else:
        timing_str = "peak audience hour"

    prompt = f"""You are an elite Instagram growth strategist and SEO copywriter.
Rewrite the following rough draft caption for an Instagram {media_type.upper()} post scheduled for {timing_str} so it maximizes reach, saves, shares, and comments.

Original draft caption:
\"\"\"{draft_caption.strip()}\"\"\"

Creator's top historical performing niche keywords:
{keywords_str}

Return ONLY the final ready-to-paste Instagram caption (no intro text, no quotes, no markdown labels, no bullet numbering) structured cleanly as:
1. A scroll-stopping opening hook BEFORE the "More..." cutoff (strictly under 115 characters on the first line) using curiosity, tension, or a bold takeaway tailored to a {media_type} posted on {timing_str}.
2. Short, scannable body lines (with line breaks) that preserve the creator's authentic voice and naturally weave in searchable Instagram SEO phrasing using 3–5 of the niche keywords above.
3. A clear save-and-share-focused Call-to-Action (encouraging viewers to save/bookmark this post for later) plus an engaging question that sparks replies.
4. A final line containing 6–8 balanced hashtags combining broad discoverability tags and focused niche tags tied to the creator's topic."""

    from google import genai

    client = genai.Client(api_key=api_key)
    last_error: Exception | None = None

    for model_name in ("gemini-3.8-flash", "gemini-2.5-flash", "gemini-2.0-flash"):
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
            )
            rewritten = (getattr(response, "text", "") or "").strip()
            if rewritten:
                return {
                    "caption": rewritten,
                    "engine": model_name,
                    "note": "Tailored using your top-performing topics and planned posting slot.",
                }
            last_error = RuntimeError(f"{model_name} returned an empty response.")
        except Exception as exc:
            print(f"DEBUG Gemini ({model_name}) failed: {type(exc).__name__}: {exc}", flush=True)
            last_error = exc

    raise RuntimeError(
        "AI Caption Studio is temporarily busy right now. Please try again in a moment."
    ) from last_error
