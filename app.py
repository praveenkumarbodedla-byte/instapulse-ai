"""InstaPulse AI — Closed-Loop Instagram Reach & Engagement Optimizer."""

from __future__ import annotations

import os
from typing import Any, Dict, List

import pandas as pd
import plotly.express as px
import streamlit as st

from ai_optimizer import extract_personal_keywords, optimize_caption_closed_loop
from database import init_db, load_user_posts, save_user_posts, save_user_session
from graph_api import (
    exchange_code_for_long_lived_token,
    fetch_live_instagram_data,
    generate_guest_demo_data,
    get_oauth_login_url,
)
from ml_engine import (
    compute_account_multiplier,
    get_feature_importances,
    load_ml_artifacts,
    predict_post_performance,
)

DAY_ORDER = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
]

IG_GRADIENT_CSS = """
<style>
    .hero-banner {
        background: linear-gradient(115deg, #405DE6 0%, #833AB4 28%, #C13584 55%, #E1306C 74%, #F77737 90%, #FCAF45 100%);
        padding: 1.75rem 2rem;
        border-radius: 18px;
        color: #FFFFFF;
        margin-bottom: 1.5rem;
        box-shadow: 0 10px 28px rgba(193, 53, 132, 0.22);
    }
    .hero-banner h1 {
        margin: 0 0 0.35rem 0;
        font-size: 2.1rem;
        font-weight: 800;
        letter-spacing: -0.02em;
        color: #FFFFFF;
    }
    .hero-banner p {
        margin: 0;
        font-size: 1.02rem;
        opacity: 0.94;
        color: #FFFFFF;
    }
    .onboard-card {
        border: 1px solid rgba(131, 58, 180, 0.25);
        border-radius: 16px;
        padding: 1.5rem;
        background: linear-gradient(180deg, rgba(131, 58, 180, 0.06) 0%, rgba(252, 175, 69, 0.03) 100%);
        margin-bottom: 1rem;
    }
    .kw-chip {
        display: inline-block;
        padding: 0.24rem 0.62rem;
        margin: 0.18rem 0.18rem 0.18rem 0;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 600;
        background: rgba(193, 53, 132, 0.14);
        color: #E1306C;
        border: 1px solid rgba(225, 48, 108, 0.28);
    }
    .section-pill {
        display: inline-block;
        padding: 0.18rem 0.6rem;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        background: rgba(64, 93, 230, 0.14);
        color: #6B82FF;
        margin-bottom: 0.4rem;
    }
    .metric-box {
        border: 1px solid rgba(128, 128, 128, 0.22);
        border-radius: 14px;
        padding: 1rem 1.1rem;
        background: rgba(128, 128, 128, 0.04);
    }
</style>
"""


def _get_config_value(key: str, default: str = "") -> str:
    """Safely read a config value from Streamlit secrets or environment variables."""
    try:
        if key in st.secrets:
            return str(st.secrets[key]).strip()
    except Exception:
        pass
    return str(os.environ.get(key, default)).strip()


@st.cache_resource(show_spinner="Loading XGBoost & TF-IDF artifacts...")
def get_artifacts():
    return load_ml_artifacts()


def _activate_session(
    profile: Dict[str, Any],
    posts_df: pd.DataFrame,
    access_token: str,
    source_label: str,
    tfidf_vectorizer: Any,
) -> None:
    """Persist user + posts to SQLite and populate Streamlit session state."""
    ig_user_id = str(profile["ig_user_id"])
    username = str(profile["username"])
    follower_count = int(profile["follower_count"])
    multiplier = compute_account_multiplier(posts_df, follower_count)

    save_user_session(
        ig_user_id=ig_user_id,
        username=username,
        access_token=access_token,
        follower_count=follower_count,
        account_multiplier=multiplier,
    )
    save_user_posts(ig_user_id, posts_df)
    persisted_df = load_user_posts(ig_user_id)
    keywords = extract_personal_keywords(persisted_df, tfidf_vectorizer, top_n=8)

    st.session_state["connected"] = True
    st.session_state["ig_user_id"] = ig_user_id
    st.session_state["username"] = username
    st.session_state["follower_count"] = follower_count
    st.session_state["account_multiplier"] = multiplier
    st.session_state["source_label"] = source_label
    st.session_state["posts_df"] = persisted_df
    st.session_state["top_keywords"] = keywords
    st.session_state.pop("opt_result", None)


def _disconnect_session() -> None:
    for key in (
        "connected",
        "ig_user_id",
        "username",
        "follower_count",
        "account_multiplier",
        "source_label",
        "posts_df",
        "top_keywords",
        "opt_result",
    ):
        st.session_state.pop(key, None)


def _pct_lift(before: float, after: float) -> str:
    if before <= 0:
        return "0.0%"
    delta = ((after - before) / before) * 100.0
    sign = "+" if delta > 0 else ""
    return f"{sign}{delta:.1f}%"


def _render_hero_banner() -> None:
    st.markdown(
        """
        <div class="hero-banner">
            <h1>📈 InstaPulse AI</h1>
            <p>Closed-Loop Instagram Reach &amp; Engagement Optimization — powered by XGBoost, TF-IDF SEO Mining, and Google Gemini 2.5 Flash.</p>
        </div>
        """,
        unsafe_allow_html=True,
    )


def _handle_oauth_callback(tfidf_vectorizer: Any) -> None:
    """Detect `?code=...` in query params and exchange it for live Instagram data."""
    if st.session_state.get("connected"):
        return

    code = st.query_params.get("code")
    if not code:
        return

    app_id = _get_config_value("META_APP_ID") or st.session_state.get("oauth_app_id", "")
    app_secret = _get_config_value("META_APP_SECRET") or st.session_state.get("oauth_app_secret", "")
    redirect_uri = (
        _get_config_value("META_REDIRECT_URI", "http://localhost:8501")
        or st.session_state.get("oauth_redirect_uri", "http://localhost:8501")
    )

    if not app_id or not app_secret:
        st.warning(
            "Detected an OAuth callback `?code=...`, but `META_APP_ID` / `META_APP_SECRET` are not configured "
            "in Streamlit secrets or environment variables. Add them or use Guest Demo mode below."
        )
        return

    try:
        with st.spinner("Exchanging Meta OAuth token and syncing your last 50 Instagram posts..."):
            long_token = exchange_code_for_long_lived_token(
                app_id=app_id,
                app_secret=app_secret,
                redirect_uri=redirect_uri,
                code=str(code),
            )
            profile, posts_df = fetch_live_instagram_data(long_token)
            _activate_session(
                profile=profile,
                posts_df=posts_df,
                access_token=long_token,
                source_label="Instagram Graph API",
                tfidf_vectorizer=tfidf_vectorizer,
            )
            st.query_params.clear()
            st.rerun()
    except Exception as exc:
        st.error(f"Instagram OAuth sync failed: {exc}")
        st.query_params.clear()


def _render_onboarding(tfidf_vectorizer: Any) -> None:
    st.markdown("### Step 1: Connect Your Instagram Account")
    st.caption(
        "Choose a live Meta OAuth 2.0 connection or jump straight into a realistic 60-post creator dataset."
    )

    col_demo, col_oauth = st.columns(2, gap="large")

    with col_demo:
        st.markdown(
            """
            <div class="onboard-card">
                <span class="section-pill">Instant Evaluation</span>
                <h3>🧪 Try Guest Demo</h3>
                <p>Explore the complete closed-loop platform immediately using a synthetic 60-post AI &amp; Data Science creator profile (<strong>@alexbuilds.ai</strong>) with realistic Reels, Carousels, and audience timing patterns.</p>
            </div>
            """,
            unsafe_allow_html=True,
        )
        if st.button("🚀 Launch Guest Demo", type="primary", width="stretch"):
            profile, posts_df = generate_guest_demo_data()
            _activate_session(
                profile=profile,
                posts_df=posts_df,
                access_token="guest_demo_token",
                source_label="Guest Demo Dataset",
                tfidf_vectorizer=tfidf_vectorizer,
            )
            st.rerun()

    with col_oauth:
        st.markdown(
            """
            <div class="onboard-card">
                <span class="section-pill">Live Creator Data</span>
                <h3>🔗 Connect with Instagram (OAuth 2.0)</h3>
                <p>Authenticate via Facebook / Instagram Graph API to pull your live Business or Creator account metrics, follower count, and last 50 posts with a 60-day long-lived token.</p>
            </div>
            """,
            unsafe_allow_html=True,
        )

        default_app_id = _get_config_value("META_APP_ID")
        default_redirect = _get_config_value("META_REDIRECT_URI", "http://localhost:8501")

        with st.expander("Configure Meta App Credentials", expanded=not bool(default_app_id)):
            app_id_in = st.text_input("Meta App ID", value=default_app_id, placeholder="e.g. 123456789012345")
            redirect_in = st.text_input("OAuth Redirect URI", value=default_redirect)
            st.caption(
                "Set `META_APP_SECRET` in `.streamlit/secrets.toml` or as an environment variable "
                "before completing the callback exchange."
            )

        if app_id_in.strip() and redirect_in.strip():
            st.session_state["oauth_app_id"] = app_id_in.strip()
            st.session_state["oauth_redirect_uri"] = redirect_in.strip()
            login_url = get_oauth_login_url(app_id_in.strip(), redirect_in.strip())
            st.link_button(
                "Authorize via Meta OAuth 2.0",
                login_url,
                width="stretch",
            )
        else:
            st.button(
                "Authorize via Meta OAuth 2.0",
                disabled=True,
                width="stretch",
                help="Enter your Meta App ID and Redirect URI above to enable OAuth login.",
            )


def _render_sidebar() -> str:
    """Render creator status sidebar and return the configured Gemini API key."""
    with st.sidebar:
        st.markdown("### Connected Creator")
        st.markdown(f"**@{st.session_state['username']}**")
        st.caption(
            f"Source: `{st.session_state['source_label']}` · "
            f"{len(st.session_state['posts_df'])} posts synced"
        )

        c1, c2 = st.columns(2)
        c1.metric("Followers", f"{st.session_state['follower_count']:,}")
        c2.metric("Multiplier", f"{st.session_state['account_multiplier']:.2f}x")
        st.caption("Account multiplier compares your mean engagement rate against the 4.30% global baseline (clipped 0.4×–3.0×).")

        st.divider()
        st.markdown("### AI Optimizer Config")
        default_gemini = _get_config_value("GEMINI_API_KEY")
        gemini_api_key = st.text_input(
            "Google Gemini API Key",
            value=default_gemini,
            type="password",
            placeholder="AIza...",
            help="Powers Gemini 2.5 Flash caption rewrites. Leave blank to use the built-in rule-based fallback.",
        )

        st.divider()
        st.markdown("### Top Niche TF-IDF Keywords")
        keywords: List[str] = st.session_state.get("top_keywords", [])
        if keywords:
            chips_html = "".join(f'<span class="kw-chip">{kw}</span>' for kw in keywords)
            st.markdown(chips_html, unsafe_allow_html=True)
        else:
            st.caption("No keywords extracted yet.")

        st.divider()
        if st.button("🔌 Disconnect Account", width="stretch"):
            _disconnect_session()
            st.rerun()

    return gemini_api_key


def _render_eda_tab(posts_df: pd.DataFrame, model: Any, model_features: List[str]) -> None:
    st.markdown("### Live Algorithm Insights")

    df = posts_df.copy()
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    df["interactions"] = df["likes"] + df["comments"] + df["saves"]
    followers = max(int(st.session_state["follower_count"]), 1)
    df["engagement_rate"] = (df["interactions"] / followers) * 100.0
    df["day_of_week"] = df["timestamp"].dt.day_name()
    df["post_hour"] = df["timestamp"].dt.hour

    format_summary = (
        df.groupby("media_type", as_index=False)
        .agg(
            avg_reach=("reach", "mean"),
            avg_saves=("saves", "mean"),
            avg_likes=("likes", "mean"),
            post_count=("post_id", "count"),
        )
        .sort_values("avg_reach", ascending=False)
    )
    top_format = format_summary.iloc[0]["media_type"].title() if not format_summary.empty else "N/A"

    k1, k2, k3, k4 = st.columns(4)
    k1.metric("Posts Analyzed", f"{len(df):,}")
    k2.metric("Avg Reach / Post", f"{df['reach'].mean():,.0f}")
    k3.metric("Avg Engagement Rate", f"{df['engagement_rate'].mean():.2f}%")
    k4.metric("Top Format by Reach", top_format)

    st.divider()
    chart_left, chart_right = st.columns([1, 1.35], gap="large")

    # (1) Format Breakdown Bar Chart
    with chart_left:
        st.markdown("#### 1. Format Breakdown (Avg Reach)")
        fmt_plot = format_summary.copy()
        fmt_plot["format_label"] = fmt_plot["media_type"].str.title()
        fig_fmt = px.bar(
            fmt_plot,
            x="format_label",
            y="avg_reach",
            color="format_label",
            text=fmt_plot["avg_reach"].round(0).astype(int),
            color_discrete_map={
                "Reel": "#E1306C",
                "Carousel": "#833AB4",
                "Image": "#F77737",
            },
            labels={"format_label": "Media Format", "avg_reach": "Average Reach"},
        )
        fig_fmt.update_traces(texttemplate="%{text:,}", textposition="outside")
        fig_fmt.update_layout(
            showlegend=False,
            height=380,
            margin=dict(t=24, b=24, l=16, r=16),
            yaxis_title="Average Reach",
            xaxis_title="",
        )
        st.plotly_chart(fig_fmt, width="stretch")

    # (2) Audience Heatmap (day_of_week vs post_hour)
    with chart_right:
        st.markdown("#### 2. Audience Heatmap (Avg Reach by Day & Hour)")
        heatmap_src = df.dropna(subset=["day_of_week", "post_hour"])
        pivot = heatmap_src.pivot_table(
            index="day_of_week",
            columns="post_hour",
            values="reach",
            aggfunc="mean",
        )
        present_days = [d for d in DAY_ORDER if d in pivot.index]
        pivot = pivot.reindex(index=present_days)
        pivot = pivot.reindex(columns=sorted(pivot.columns))

        fig_heat = px.imshow(
            pivot,
            aspect="auto",
            color_continuous_scale=[
                [0.0, "#1E1B4B"],
                [0.35, "#833AB4"],
                [0.7, "#E1306C"],
                [1.0, "#FCAF45"],
            ],
            labels={"x": "Post Hour (24-hr)", "y": "Day of Week", "color": "Avg Reach"},
        )
        fig_heat.update_layout(
            height=380,
            margin=dict(t=24, b=24, l=16, r=16),
            xaxis=dict(dtick=1),
        )
        st.plotly_chart(fig_heat, width="stretch")

    st.divider()

    # (3) Explainable AI Horizontal Bar Chart
    head_l, head_r = st.columns([2.2, 1])
    with head_l:
        st.markdown("#### 3. Explainable AI — Top XGBoost Feature Importances")
    with head_r:
        view_mode = st.radio(
            "Feature view",
            ["Actionable Features", "All Raw Features"],
            horizontal=True,
            label_visibility="collapsed",
        )

    actionable_only = view_mode == "Actionable Features"
    imp_df = get_feature_importances(
        model=model,
        model_features=model_features,
        top_n=12,
        actionable_only=actionable_only,
    )

    fig_imp = px.bar(
        imp_df,
        x="importance",
        y="display_name",
        orientation="h",
        color="importance",
        color_continuous_scale=["#405DE6", "#C13584", "#F77737"],
        labels={"importance": "XGBoost Gain Importance", "display_name": "Feature"},
    )
    fig_imp.update_layout(
        height=400,
        showlegend=False,
        coloraxis_showscale=False,
        margin=dict(t=16, b=24, l=16, r=24),
        xaxis_title="Relative Importance (Gain)",
        yaxis_title="",
    )
    st.plotly_chart(fig_imp, width="stretch")

    if actionable_only:
        st.caption(
            "Filtered view excludes raw one-hot `post_date_*` / `post_datetime_*` timestamps and "
            "`performance_bucket_label_*` columns so actionable content, audience, and timing features are visible. "
            "Switch to **All Raw Features** to inspect the unfiltered model."
        )

    with st.expander("Inspect Synced Posts Table"):
        display_cols = ["timestamp", "media_type", "reach", "likes", "comments", "saves", "caption"]
        st.dataframe(df[display_cols], width="stretch", hide_index=True)


def _render_simulator_tab(
    model: Any,
    model_features: List[str],
    gemini_api_key: str,
) -> None:
    st.markdown("### Pre-Post Simulator & Closed-Loop AI Caption Optimizer")
    st.caption(
        "Simulate performance before publishing, optimize your caption with TF-IDF + Gemini 2.5 Flash, "
        "and automatically re-score the result through XGBoost to close the loop."
    )

    follower_count = int(st.session_state["follower_count"])
    account_multiplier = float(st.session_state["account_multiplier"])
    target_keywords: List[str] = st.session_state.get("top_keywords", [])

    col_inputs, col_baseline = st.columns([1.15, 0.85], gap="large")

    with col_inputs:
        c1, c2, c3 = st.columns(3)
        with c1:
            media_type = st.selectbox("Media Format", ["reel", "carousel", "image"], index=0)
        with c2:
            day_of_week = st.selectbox("Day of Week", DAY_ORDER, index=2)
        with c3:
            post_hour = st.slider("Post Hour (24-hr)", 0, 23, 18)

        st.session_state.setdefault(
            "draft_caption_box",
            "new python project video showing how i built a quick dashboard #coding",
        )
        draft_caption = st.text_area(
            "Rough Draft Caption",
            height=150,
            key="draft_caption_box",
            placeholder="Write your rough draft caption here...",
        )

    baseline = predict_post_performance(
        caption=draft_caption,
        media_type=media_type,
        day_of_week=day_of_week,
        post_hour=post_hour,
        follower_count=follower_count,
        account_multiplier=account_multiplier,
        target_keywords=target_keywords,
        model=model,
        model_features=model_features,
    )

    with col_baseline:
        st.markdown("#### Baseline XGBoost Predictions")
        b1, b2, b3 = st.columns(3)
        b1.metric("Reach", f"{baseline['reach']:,}")
        b2.metric("Likes + Saves", f"{baseline['likes_plus_saves']:,}")
        b3.metric("Eng. Rate", f"{baseline['engagement_rate'] * 100:.2f}%")

        st.progress(baseline["content_score"] / 100.0, text=f"Caption Readiness Score: {baseline['content_score']}/100")

        bf = baseline["features"]
        cta_badge = "✅ CTA Detected" if bf["has_call_to_action"] else "❌ Missing CTA"
        tag_badge = f"🏷️ {bf['hashtag_count']} Hashtags"
        len_badge = f"📝 {bf['caption_length']} chars"
        sent_badge = f"💬 Sentiment: {bf['sentiment_score']:+.2f}"
        st.caption(f"{cta_badge}  ·  {tag_badge}  ·  {len_badge}  ·  {sent_badge}")

    run_clicked = st.button("✨ Run Closed-Loop Optimization", type="primary", width="stretch")
    if run_clicked:
        if not draft_caption.strip():
            st.warning("Please enter a rough draft caption before running optimization.")
        else:
            with st.spinner("Rewriting caption and re-scoring through XGBoost..."):
                opt = optimize_caption_closed_loop(
                    draft_caption=draft_caption,
                    media_type=media_type,
                    target_keywords=target_keywords,
                    gemini_api_key=gemini_api_key,
                )
                after = predict_post_performance(
                    caption=opt["caption"],
                    media_type=media_type,
                    day_of_week=day_of_week,
                    post_hour=post_hour,
                    follower_count=follower_count,
                    account_multiplier=account_multiplier,
                    target_keywords=target_keywords,
                    model=model,
                    model_features=model_features,
                )
                st.session_state["opt_result"] = {
                    "draft_snapshot": draft_caption,
                    "media_type": media_type,
                    "day_of_week": day_of_week,
                    "post_hour": post_hour,
                    "before": baseline,
                    "after": after,
                    "opt": opt,
                }

    result = st.session_state.get("opt_result")
    if result:
        st.divider()
        opt = result["opt"]
        before = result["before"]
        after = result["after"]

        engine_label = "Google Gemini 2.5 Flash" if opt["engine"] == "gemini-2.5-flash" else "Rule-Based Fallback"
        st.markdown(f"#### Closed-Loop Results · `{engine_label}`")
        st.caption(opt["note"])

        side_before, side_after = st.columns(2, gap="large")
        with side_before:
            st.markdown("**Before (Draft)**")
            m1, m2, m3 = st.columns(3)
            m1.metric("Reach", f"{before['reach']:,}")
            m2.metric("Likes + Saves", f"{before['likes_plus_saves']:,}")
            m3.metric("Eng. Rate", f"{before['engagement_rate'] * 100:.2f}%")
            st.metric("Caption Readiness Score", f"{before['content_score']} / 100")

        with side_after:
            st.markdown("**After (AI-Optimized & Re-Scored)**")
            a1, a2, a3 = st.columns(3)
            a1.metric("Reach", f"{after['reach']:,}", delta=_pct_lift(before["reach"], after["reach"]))
            a2.metric(
                "Likes + Saves",
                f"{after['likes_plus_saves']:,}",
                delta=_pct_lift(before["likes_plus_saves"], after["likes_plus_saves"]),
            )
            a3.metric(
                "Eng. Rate",
                f"{after['engagement_rate'] * 100:.2f}%",
                delta=_pct_lift(before["engagement_rate"], after["engagement_rate"]),
            )
            st.metric(
                "Caption Readiness Score",
                f"{after['content_score']} / 100",
                delta=f"{after['content_score'] - before['content_score']:+d} pts",
            )

        if abs(after["raw_prediction"] - before["raw_prediction"]) < 1e-9:
            st.info(
                "ℹ️ **Model Transparency Note:** Both drafts received the exact same raw XGBoost prediction "
                f"(`{before['raw_prediction']:.6f}` × `{account_multiplier:.2f}x`). The pre-trained "
                "`base_engagement_model.pkl` allocates most of its split gain to `performance_bucket_label_*` "
                "and `post_datetime_*` columns (which are unknown/0 pre-post). Retraining without those columns "
                "will unlock non-zero caption-level XGBoost lift; in the meantime, the **Caption Readiness Score** "
                "above tracks concrete SEO, CTA, hashtag, and sentiment improvements."
            )

        st.markdown("#### Copyable Optimized Caption")
        st.code(opt["caption"], language=None)

        bf = before["features"]
        af = after["features"]
        comparison_df = pd.DataFrame(
            [
                {
                    "Signal": "Caption Length (chars)",
                    "Before": str(bf["caption_length"]),
                    "After": str(af["caption_length"]),
                },
                {
                    "Signal": "Hashtag Count",
                    "Before": str(bf["hashtag_count"]),
                    "After": str(af["hashtag_count"]),
                },
                {
                    "Signal": "Call-to-Action",
                    "Before": "Yes" if bf["has_call_to_action"] else "No",
                    "After": "Yes" if af["has_call_to_action"] else "No",
                },
                {
                    "Signal": "Sentiment Polarity",
                    "Before": f"{bf['sentiment_score']:+.2f}",
                    "After": f"{af['sentiment_score']:+.2f}",
                },
                {
                    "Signal": "SEO Keywords Matched",
                    "Before": str(sum(1 for kw in target_keywords if kw in result["draft_snapshot"].lower())),
                    "After": str(sum(1 for kw in target_keywords if kw in opt["caption"].lower())),
                },
            ]
        )
        st.dataframe(comparison_df, width="stretch", hide_index=True)


def main() -> None:
    st.set_page_config(page_title="InstaPulse AI", page_icon="📈", layout="wide")
    st.markdown(IG_GRADIENT_CSS, unsafe_allow_html=True)
    init_db()

    model, model_features, tfidf_vectorizer = get_artifacts()
    _render_hero_banner()
    _handle_oauth_callback(tfidf_vectorizer)

    if not st.session_state.get("connected"):
        _render_onboarding(tfidf_vectorizer)
        return

    gemini_api_key = _render_sidebar()

    tab_eda, tab_sim = st.tabs(
        [
            "📊 Live Algorithm Insights (EDA)",
            "🤖 Pre-Post Simulator & AI Caption Optimizer",
        ]
    )

    with tab_eda:
        _render_eda_tab(st.session_state["posts_df"], model, model_features)

    with tab_sim:
        _render_simulator_tab(model, model_features, gemini_api_key)


if __name__ == "__main__":
    main()
