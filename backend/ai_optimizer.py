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
) -> Dict[str, str]:
    """Rewrite a rough Instagram draft using Google Gemini (`gemini-2.5-flash`)."""
    api_key = (gemini_api_key or "").strip()
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is missing. Configure it in backend/.env or the Gemini Key drawer."
        )

    keywords_str = ", ".join(target_keywords[:8]) if target_keywords else "creator growth, analytics"

    prompt = f"""You are an expert Instagram growth strategist and SEO copywriter.
Rewrite the following rough draft caption for an Instagram {media_type.upper()} post so it maximizes reach, saves, shares, and comments.

Draft caption:
\"\"\"{draft_caption.strip()}\"\"\"

Requirements:
1. Open with a scroll-stopping hook tailored to a {media_type} (first line under 120 characters).
2. Preserve the creator's authentic voice and core message with clean, scannable line breaks.
3. Naturally weave in 3–5 of these real high-performing Instagram SEO keywords from the creator's top posts: {keywords_str}.
4. Keep the caption body engaging and positive (roughly 220–550 characters before hashtags).
5. End with a clear save/comment Call-to-Action including a specific question.
6. On the final line, include 6–8 hashtags mixing **broad** discoverability tags and **niche** tags tailored to these keywords.
7. Output ONLY the final ready-to-paste caption with no intro, quotes, or markdown formatting."""

    from google import genai

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
    )
    rewritten = (getattr(response, "text", "") or "").strip()
    if not rewritten:
        raise RuntimeError("Google Gemini returned an empty caption.")

    return {
        "caption": rewritten,
        "engine": "gemini-2.5-flash",
        "note": "Rewritten via Google Gemini 2.5 Flash using your real historical top TF-IDF keywords.",
    }
