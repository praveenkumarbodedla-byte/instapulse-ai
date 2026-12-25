# InstaPulse AI

**InstaPulse AI** is a full-stack, closed-loop Instagram reach and engagement optimization studio built for creators using **Meta OAuth 2.0**, **XGBoost**, **SHAP**, **TF-IDF**, and **Google Gemini 2.5 Flash**.

## Overview

InstaPulse AI connects directly to an Instagram Business or Creator account via Meta's official Graph API (`v21.0`), stores a persistent 60-day long-lived access token in SQLite, analyzes historical post performance, explains model predictions with `shap.TreeExplainer`, and closes the optimization loop by rewriting rough draft captions with Gemini 2.5 Flash and re-scoring them through XGBoost.

## Key Features

- **Official Meta OAuth 2.0 Popup Flow:** Opens authentication in a centered popup window and delivers the authorization code back via `window.postMessage` while keeping the app visible.
- **60-Day Long-Lived Token & Auto-Refresh:** Exchanges short-lived tokens for 60-day long-lived tokens, stores them securely in `backend/instapulse.db`, and silently refreshes returning creators via `POST /api/session/refresh`.
- **Live Algorithm Insights (EDA):**
  - Format breakdown (`Reels` vs. `Carousels` vs. `Images`) powered by Recharts.
  - Interactive Day × Hour audience engagement heatmap.
  - Live `online_followers` hourly activity when returned by the Graph API.
- **SHAP Explainable AI:** Computes mean `|SHAP value|` attributions on `backend/base_engagement_model.pkl` using `shap.TreeExplainer`, with toggles for actionable SHAP features, raw SHAP features, and XGBoost gain importance.
- **Closed-Loop Pre-Post Simulator & Gemini Optimizer:**
  - Predicts baseline `Reach`, `Likes + Saves`, and `Engagement Rate` scaled by the creator's `Personal Account Multiplier`.
  - Mines top niche TF-IDF keywords from the creator's highest-performing real posts.
  - Rewrites drafts via **Google Gemini (`gemini-2.5-flash`)** with a scroll-stopping hook, SEO keywords, save/comment CTA, and broad + niche hashtags, then re-scores the output through XGBoost.
- **Instagram Dark Mode UI:** Pure OLED `#000000` aesthetic with `#121212` cards, `#262626` borders, Story-ring avatar, custom `<InstaPulseLogo />` SVG, and 1-click copy.

## Architecture Summary

```text
instapulse-ai/
├── backend/
│   ├── main.py                     # FastAPI server, CORS, OAuth & ML endpoints
│   ├── database.py                 # SQLite persistence (users, 60-day tokens, posts)
│   ├── graph_api.py                # Meta OAuth 2.0 & Instagram Graph API v21.0 client
│   ├── ml_engine.py                # XGBoost inference, multiplier, SHAP TreeExplainer
│   ├── ai_optimizer.py             # TF-IDF keyword mining & Gemini 2.5 Flash rewriter
│   ├── base_engagement_model.pkl   # Trained XGBoost regressor
│   ├── model_features.pkl          # Exact feature schema expected by XGBoost
│   ├── tfidf_vectorizer.pkl        # Fitted TF-IDF vectorizer
│   └── requirements.txt            # Python backend dependencies
├── frontend/
│   ├── vite.config.js              # DevTunnel allowedHosts + /api proxy to :8000
│   ├── index.html                  # App shell & custom SVG favicon
│   └── src/
│       ├── api.js                  # Backend REST client
│       ├── App.jsx                 # Popup OAuth bridge & 60-day auto-refresh shell
│       ├── index.css               # Instagram OLED dark mode theme tokens
│       └── components/
│           ├── InstaPulseLogo.jsx  # Custom gradient camera + pulse SVG brand mark
│           ├── OnboardingModal.jsx # Meta OAuth 2.0 login screen
│           ├── TopKpiBar.jsx       # Sticky header, Story-ring avatar, Gemini drawer
│           ├── AnalyticsView.jsx   # Recharts EDA, heatmap, SHAP chart
│           └── CoPilotView.jsx     # Split-screen simulator & Gemini caption optimizer
├── .gitignore
└── README.md
```

## API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check & configuration flags |
| `GET` | `/api/oauth/url` | Returns `META_LOGIN_URL` from `backend/.env` |
| `POST` | `/api/oauth/callback` | Exchanges OAuth `code` for a 60-day token, syncs profile + last 50–100 posts + insights |
| `POST` | `/api/session/refresh` | Silently refreshes posts, multiplier, and keywords using the stored 60-day token |
| `POST` | `/api/simulate-and-optimize` | Runs baseline XGBoost scoring, Gemini caption rewrite, and closed-loop re-scoring |

## Environment Configuration

Create `backend/.env` (never commit this file — it is ignored by `.gitignore`):

```env
META_APP_ID=your_meta_app_id
META_APP_SECRET=your_meta_app_secret
META_REDIRECT_URI=https://your-devtunnel-or-domain/
META_LOGIN_URL=https://www.facebook.com/dialog/oauth?...
GEMINI_API_KEY=your_google_gemini_api_key
```

## Local Setup

### 1. Backend (`FastAPI`)

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --reload --port 8000
```

The API will run at `http://127.0.0.1:8000` (interactive docs at `/docs`).

### 2. Frontend (`React + Vite + Tailwind CSS`)

```bash
cd frontend
npm install
npm run dev
```

The dev server runs at `http://localhost:5173` and proxies all `/api/*` requests to `http://127.0.0.1:8000`. `allowedHosts: true` is enabled in `frontend/vite.config.js` for VS Code Dev Tunnels / HTTPS OAuth callbacks.

### Production Build

```bash
cd frontend
npm run build
```

## Deployment Notes

- The three trained `.pkl` artifacts inside `backend/` are intentionally tracked in Git so hosts like **Render** can load them automatically on startup.
- For production static hosting of `frontend/dist`, set `VITE_API_URL` to your deployed FastAPI backend URL (defaults to `https://instapulse-ai.onrender.com`).
