"""SQLite persistence layer for InstaPulse AI (production Meta OAuth 2.0)."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
import sqlite3
from typing import Any, Dict, Iterable, Mapping, Optional

import pandas as pd

DB_PATH = Path(__file__).resolve().parent / "instapulse.db"

POST_COLUMNS = [
    "post_id",
    "ig_user_id",
    "caption",
    "media_type",
    "media_product_type",
    "media_url",
    "thumbnail_url",
    "permalink",
    "insights_available",
    "reach_available",
    "views_available",
    "saves_available",
    "shares_available",
    "insights_error",
    "timestamp",
    "likes",
    "comments",
    "saves",
    "shares",
    "reach",
    "views",
]


def _get_connection(db_path: Path = DB_PATH) -> sqlite3.Connection:
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    return conn


def _get_table_columns(conn: sqlite3.Connection, table: str) -> set[str]:
    return {row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, col_def: str) -> None:
    if column not in _get_table_columns(conn, table):
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_def}")


def init_db(db_path: Path = DB_PATH) -> None:
    """Create or migrate the `users` and `posts` tables in `instapulse.db`."""
    with _get_connection(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                ig_user_id TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                profile_pic TEXT,
                long_lived_token TEXT,
                token_expires_at TEXT,
                follower_count INTEGER NOT NULL DEFAULT 0,
                media_count INTEGER,
                account_multiplier REAL NOT NULL DEFAULT 1.0,
                last_synced TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS posts (
                post_id TEXT PRIMARY KEY,
                ig_user_id TEXT NOT NULL,
                caption TEXT,
                media_type TEXT,
                timestamp TEXT,
                likes INTEGER NOT NULL DEFAULT 0,
                comments INTEGER NOT NULL DEFAULT 0,
                saves INTEGER NOT NULL DEFAULT 0,
                shares INTEGER NOT NULL DEFAULT 0,
                reach INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (ig_user_id) REFERENCES users (ig_user_id)
            )
            """
        )

        # Safe migrations for pre-existing instapulse.db schemas.
        user_cols = _get_table_columns(conn, "users")
        _ensure_column(conn, "users", "profile_pic", "TEXT")
        _ensure_column(conn, "users", "long_lived_token", "TEXT")
        _ensure_column(conn, "users", "token_expires_at", "TEXT")
        _ensure_column(conn, "users", "media_count", "INTEGER")
        if "profile_picture_url" in user_cols:
            conn.execute(
                """
                UPDATE users
                SET profile_pic = COALESCE(NULLIF(profile_pic, ''), profile_picture_url)
                WHERE profile_picture_url IS NOT NULL AND profile_picture_url != ''
                """
            )
        if "access_token" in user_cols:
            conn.execute(
                """
                UPDATE users
                SET long_lived_token = COALESCE(NULLIF(long_lived_token, ''), access_token)
                WHERE access_token IS NOT NULL AND access_token != ''
                """
            )

        _ensure_column(conn, "posts", "shares", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "posts", "views", "INTEGER")
        _ensure_column(conn, "posts", "media_product_type", "TEXT NOT NULL DEFAULT ''")
        _ensure_column(conn, "posts", "media_url", "TEXT NOT NULL DEFAULT ''")
        _ensure_column(conn, "posts", "thumbnail_url", "TEXT NOT NULL DEFAULT ''")
        _ensure_column(conn, "posts", "permalink", "TEXT NOT NULL DEFAULT ''")
        _ensure_column(conn, "posts", "insights_available", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "posts", "reach_available", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "posts", "views_available", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "posts", "saves_available", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "posts", "shares_available", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "posts", "insights_error", "TEXT NOT NULL DEFAULT ''")
        conn.commit()


def save_user_session(
    ig_user_id: str,
    username: str,
    long_lived_token: str,
    follower_count: int,
    account_multiplier: float,
    profile_pic: Optional[str] = None,
    token_expires_at: Optional[str] = None,
    last_synced: Optional[str] = None,
    media_count: Optional[int] = None,
    db_path: Path = DB_PATH,
) -> None:
    """Insert or update a connected Instagram creator session and 60-day token."""
    init_db(db_path)
    synced_ts = last_synced or datetime.now(timezone.utc).isoformat(timespec="seconds")
    safe_media_count = int(media_count) if media_count is not None else None

    with _get_connection(db_path) as conn:
        user_cols = _get_table_columns(conn, "users")
        cols = [
            "ig_user_id",
            "username",
            "profile_pic",
            "long_lived_token",
            "token_expires_at",
            "follower_count",
            "media_count",
            "account_multiplier",
            "last_synced",
        ]
        vals = [
            str(ig_user_id),
            str(username),
            str(profile_pic or ""),
            str(long_lived_token or ""),
            str(token_expires_at or ""),
            int(follower_count),
            safe_media_count,
            float(account_multiplier),
            synced_ts,
        ]
        # Keep legacy columns synchronized if an older table exists.
        if "profile_picture_url" in user_cols:
            cols.append("profile_picture_url")
            vals.append(str(profile_pic or ""))
        if "access_token" in user_cols:
            cols.append("access_token")
            vals.append(str(long_lived_token or ""))

        placeholders = ", ".join("?" for _ in cols)
        col_list = ", ".join(cols)
        updates = ", ".join(f"{c} = excluded.{c}" for c in cols if c != "ig_user_id")

        conn.execute(
            f"""
            INSERT INTO users ({col_list})
            VALUES ({placeholders})
            ON CONFLICT(ig_user_id) DO UPDATE SET {updates}
            """,
            vals,
        )
        conn.commit()


def get_user_session(ig_user_id: str, db_path: Path = DB_PATH) -> Optional[Dict[str, Any]]:
    """Retrieve a stored creator session including its 60-day long-lived token."""
    init_db(db_path)
    with _get_connection(db_path) as conn:
        row = conn.execute(
            """
            SELECT ig_user_id, username, profile_pic, long_lived_token,
                   token_expires_at, follower_count, media_count, account_multiplier, last_synced
            FROM users
            WHERE ig_user_id = ?
            """,
            (str(ig_user_id),),
        ).fetchone()
        return dict(row) if row else None


def save_user_posts(
    ig_user_id: str,
    posts: pd.DataFrame | Iterable[Mapping],
    db_path: Path = DB_PATH,
) -> int:
    """Persist real Instagram media posts and insights using upsert semantics."""
    init_db(db_path)

    if isinstance(posts, pd.DataFrame):
        records = posts.to_dict(orient="records")
    else:
        records = list(posts)

    if not records:
        return 0

    def _opt_int(val: Any) -> Optional[int]:
        if val is None or val == "":
            return None
        try:
            if pd.isna(val):
                return None
            return int(val)
        except (ValueError, TypeError):
            return None

    rows = []
    for row in records:
        ts_val = row.get("timestamp", "")
        ts_str = ts_val.isoformat() if hasattr(ts_val, "isoformat") else str(ts_val)

        reach_val = _opt_int(row.get("reach"))
        views_val = _opt_int(row.get("views"))
        saves_val = _opt_int(row.get("saves"))
        shares_val = _opt_int(row.get("shares"))

        reach_avail = 1 if bool(row.get("reach_available", reach_val is not None)) else 0
        views_avail = 1 if bool(row.get("views_available", views_val is not None)) else 0
        saves_avail = 1 if bool(row.get("saves_available", saves_val is not None)) else 0
        shares_avail = 1 if bool(row.get("shares_available", shares_val is not None)) else 0
        ins_avail = 1 if bool(row.get("insights_available", reach_avail or views_avail or saves_avail or shares_avail)) else 0

        rows.append(
            (
                str(row.get("post_id", "")),
                str(ig_user_id),
                str(row.get("caption", "") or ""),
                str(row.get("media_type", "image") or "image").lower(),
                str(row.get("media_product_type", "") or "").upper(),
                str(row.get("media_url", "") or ""),
                str(row.get("thumbnail_url", "") or ""),
                str(row.get("permalink", "") or ""),
                ins_avail,
                reach_avail,
                views_avail,
                saves_avail,
                shares_avail,
                str(row.get("insights_error", "") or ""),
                ts_str,
                int(row.get("likes", 0) or 0),
                int(row.get("comments", 0) or 0),
                int(saves_val or 0),
                int(shares_val or 0),
                int(reach_val or 0),
                views_val,
            )
        )

    with _get_connection(db_path) as conn:
        conn.executemany(
            """
            INSERT INTO posts (
                post_id,
                ig_user_id,
                caption,
                media_type,
                media_product_type,
                media_url,
                thumbnail_url,
                permalink,
                insights_available,
                reach_available,
                views_available,
                saves_available,
                shares_available,
                insights_error,
                timestamp,
                likes,
                comments,
                saves,
                shares,
                reach,
                views
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(post_id) DO UPDATE SET
                ig_user_id = excluded.ig_user_id,
                caption = excluded.caption,
                media_type = excluded.media_type,
                media_product_type = excluded.media_product_type,
                media_url = excluded.media_url,
                thumbnail_url = excluded.thumbnail_url,
                permalink = excluded.permalink,
                insights_available = excluded.insights_available,
                reach_available = excluded.reach_available,
                views_available = excluded.views_available,
                saves_available = excluded.saves_available,
                shares_available = excluded.shares_available,
                insights_error = excluded.insights_error,
                timestamp = excluded.timestamp,
                likes = excluded.likes,
                comments = excluded.comments,
                saves = excluded.saves,
                shares = excluded.shares,
                reach = excluded.reach,
                views = excluded.views
            """,
            rows,
        )
        conn.commit()

    return len(rows)


def load_user_posts(ig_user_id: str, db_path: Path = DB_PATH) -> pd.DataFrame:
    """Load all persisted posts for an Instagram account as a DataFrame."""
    init_db(db_path)

    with _get_connection(db_path) as conn:
        df = pd.read_sql_query(
            """
            SELECT post_id, ig_user_id, caption, media_type,
                   media_product_type, media_url, thumbnail_url, permalink,
                   insights_available, reach_available, views_available,
                   saves_available, shares_available, insights_error,
                   timestamp, likes, comments, saves, shares, reach, views
            FROM posts
            WHERE ig_user_id = ?
            ORDER BY timestamp DESC
            """,
            conn,
            params=(str(ig_user_id),),
        )

    if df.empty:
        return pd.DataFrame(columns=POST_COLUMNS)

    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    for col in ("likes", "comments", "saves", "shares", "reach"):
        col_s = df[col] if col in df.columns else pd.Series(0, index=df.index)
        df[col] = pd.to_numeric(col_s, errors="coerce").fillna(0).astype(int)
    views_s = df["views"] if "views" in df.columns else pd.Series(pd.NA, index=df.index)
    df["views"] = pd.to_numeric(views_s, errors="coerce")
    for flag_col in ("insights_available", "reach_available", "views_available", "saves_available", "shares_available"):
        flag_s = df[flag_col] if flag_col in df.columns else pd.Series(0, index=df.index)
        df[flag_col] = pd.to_numeric(flag_s, errors="coerce").fillna(0).astype(int).astype(bool)
    df["insights_error"] = (
        df["insights_error"].fillna("").astype(str) if "insights_error" in df.columns else ""
    )
    df["media_type"] = df["media_type"].astype(str).str.lower()
    df["media_product_type"] = df["media_product_type"].fillna("").astype(str).str.upper()
    df["media_url"] = df["media_url"].fillna("").astype(str)
    df["thumbnail_url"] = df["thumbnail_url"].fillna("").astype(str)
    df["permalink"] = df["permalink"].fillna("").astype(str)
    df["caption"] = df["caption"].fillna("").astype(str)
    return df
