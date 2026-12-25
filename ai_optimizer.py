"""TF-IDF keyword extraction and Google Gemini closed-loop caption optimizer."""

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
    """Combine TF-IDF keywords from a creator's top posts with clean global terms."""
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
                score_col = likes + comments + saves

            threshold = float(score_col.quantile(0.65))
            top_captions = df.loc[score_col >= threshold, "caption"].tolist()
            if not top_captions:
                top_captions = df["caption"].tolist()

            # Strip hashtag symbol so keywords read cleanly.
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
            # Prefer informative mid-to-high frequency niche terms over ultra-rare noise.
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
    # Blend personal winners first (up to ~65%), then clean global TF-IDF terms.
    personal_cap = max(1, int(round(top_n * 0.65)))
    for term in personal_terms[:personal_cap] + global_terms + personal_terms[personal_cap:]:
        key = term.lower().strip()
        if key not in seen:
            seen.add(key)
            combined.append(key)
        if len(combined) >= top_n:
            break

    return combined


def _rule_based_rewrite(
    draft_caption: str,
    media_type: str,
    target_keywords: List[str],
) -> str:
    """Clean rule-based fallback rewriter when no Gemini API key is available."""
    cleaned = re.sub(r"#\w+", "", str(draft_caption or "")).strip()
    cleaned = re.sub(r"\s+", " ", cleaned)
    if not cleaned:
        cleaned = "Here is the workflow I wish I knew sooner to get better results with less friction."
    else:
        cleaned = cleaned[0].upper() + cleaned[1:]
        if cleaned[-1] not in ".!?":
            cleaned += "."

    fmt = str(media_type or "reel").lower()
    hooks = {
        "reel": "Wait — don't scroll past this. Here's the exact breakdown most creators miss:",
        "carousel": "Save this guide before your next project. Swipe through the essentials:",
        "image": "Quick reality check that completely changed my workflow:",
    }
    hook = hooks.get(fmt, hooks["reel"])

    kws = [kw for kw in (target_keywords or []) if _is_clean_keyword(kw)]
    seo_picks = kws[:3] if kws else ["analytics", "strategy", "growth"]

    seo_line = (
        f"Focusing on {', '.join(seo_picks)} makes a measurable difference when you want "
        "consistent reach, higher saves, and real audience conversations."
    )

    cta_line = (
        "Save this post so you have it ready later, and comment which tip you're trying first?"
    )

    existing_tags = [t.lower() for t in re.findall(r"#([a-zA-Z0-9_]+)", str(draft_caption or ""))]
    tag_pool = []
    for kw in kws:
        tag = re.sub(r"[^a-zA-Z0-9]", "", kw.lower())
        if len(tag) >= 3 and tag not in tag_pool:
            tag_pool.append(tag)
    for tag in existing_tags:
        if tag not in tag_pool:
            tag_pool.append(tag)
    for fallback_tag in ("datascience", "ai", "analytics", "instagramtips", "contentstrategy"):
        if len(tag_pool) >= 6:
            break
        if fallback_tag not in tag_pool:
            tag_pool.append(fallback_tag)

    hashtags = " ".join(f"#{t}" for t in tag_pool[:6])

    return f"{hook}\n\n{cleaned}\n\n{seo_line}\n\n{cta_line}\n\n{hashtags}"


def optimize_caption_closed_loop(
    draft_caption: str,
    media_type: str,
    target_keywords: List[str],
    gemini_api_key: str = "",
) -> Dict[str, str]:
    """Rewrite a rough Instagram draft using Gemini 2.5 Flash or a rule-based fallback.

    Returns a dictionary with keys: `caption`, `engine`, `note`.
    """
    api_key = (gemini_api_key or "").strip()
    keywords_str = ", ".join(target_keywords[:8]) if target_keywords else "analytics, growth, ai"

    if not api_key:
        return {
            "caption": _rule_based_rewrite(draft_caption, media_type, target_keywords),
            "engine": "rule-based-fallback",
            "note": "No Google Gemini API key provided — used the built-in closed-loop rule-based optimizer.",
        }

    prompt = f"""You are an expert Instagram growth strategist and SEO copywriter.
Rewrite the following rough draft caption for an Instagram {media_type.upper()} post so it maximizes reach, saves, and comments.

Draft caption:
\"\"\"{draft_caption.strip()}\"\"\"

Requirements:
1. Open with a punchy, scroll-stopping hook tailored to a {media_type} (first line under 120 characters).
2. Keep the creator's core idea authentic, clear, and easy to skim with short paragraphs.
3. Naturally weave in 3–5 of these high-performing Instagram SEO keywords: {keywords_str}.
4. Keep the total caption body engaging and positive (roughly 220–550 characters before hashtags).
5. End with a strong save/comment Call-to-Action including a specific question.
6. Include exactly 5–7 focused, relevant hashtags on the final line.
7. Output ONLY the final ready-to-paste caption with no intro, quotes, or markdown formatting."""

    try:
        from google import genai

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
        )
        rewritten = (getattr(response, "text", "") or "").strip()
        if not rewritten:
            raise RuntimeError("Gemini returned an empty caption.")

        return {
            "caption": rewritten,
            "engine": "gemini-2.5-flash",
            "note": "Optimized via Google Gemini 2.5 Flash using your top niche TF-IDF keywords.",
        }
    except Exception as exc:
        return {
            "caption": _rule_based_rewrite(draft_caption, media_type, target_keywords),
            "engine": "rule-based-fallback",
            "note": f"Gemini API call failed ({exc}); fell back to the built-in rule-based optimizer.",
        }
