"""SQLite persistence layer for InstaPulse AI."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
import sqlite3
from typing import Iterable, Mapping, Optional

import pandas as pd

DB_PATH = Path(__file__).resolve().parent / "instapulse.db"

POST_COLUMNS = [
    "post_id",
    "ig_user_id",
    "caption",
    "media_type",
    "timestamp",
    "likes",
    "comments",
    "saves",
    "reach",
]


def _get_connection(db_path: Path = DB_PATH) -> sqlite3.Connection:
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Path = DB_PATH) -> None:
    """Create the `users` and `posts` tables if they do not already exist."""
    with _get_connection(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                ig_user_id TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                access_token TEXT,
                follower_count INTEGER NOT NULL DEFAULT 0,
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
                reach INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (ig_user_id) REFERENCES users (ig_user_id)
            )
            """
        )
        conn.commit()


def save_user_session(
    ig_user_id: str,
    username: str,
    access_token: str,
    follower_count: int,
    account_multiplier: float,
    last_synced: Optional[str] = None,
    db_path: Path = DB_PATH,
) -> None:
    """Insert or update a connected Instagram user session."""
    init_db(db_path)
    synced_ts = last_synced or datetime.now(timezone.utc).isoformat(timespec="seconds")

    with _get_connection(db_path) as conn:
        conn.execute(
            """
            INSERT INTO users (
                ig_user_id,
                username,
                access_token,
                follower_count,
                account_multiplier,
                last_synced
            )
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(ig_user_id) DO UPDATE SET
                username = excluded.username,
                access_token = excluded.access_token,
                follower_count = excluded.follower_count,
                account_multiplier = excluded.account_multiplier,
                last_synced = excluded.last_synced
            """,
            (
                str(ig_user_id),
                str(username),
                str(access_token or ""),
                int(follower_count),
                float(account_multiplier),
                synced_ts,
            ),
        )
        conn.commit()


def save_user_posts(
    ig_user_id: str,
    posts: pd.DataFrame | Iterable[Mapping],
    db_path: Path = DB_PATH,
) -> int:
    """Persist a user's posts to SQLite using upsert semantics.

    Returns the number of post rows written.
    """
    init_db(db_path)

    if isinstance(posts, pd.DataFrame):
        records = posts.to_dict(orient="records")
    else:
        records = list(posts)

    if not records:
        return 0

    rows = []
    for row in records:
        ts_val = row.get("timestamp", "")
        if hasattr(ts_val, "isoformat"):
            ts_str = ts_val.isoformat()
        else:
            ts_str = str(ts_val)

        rows.append(
            (
                str(row.get("post_id", "")),
                str(ig_user_id),
                str(row.get("caption", "") or ""),
                str(row.get("media_type", "image") or "image").lower(),
                ts_str,
                int(row.get("likes", 0) or 0),
                int(row.get("comments", 0) or 0),
                int(row.get("saves", 0) or 0),
                int(row.get("reach", 0) or 0),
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
                timestamp,
                likes,
                comments,
                saves,
                reach
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(post_id) DO UPDATE SET
                ig_user_id = excluded.ig_user_id,
                caption = excluded.caption,
                media_type = excluded.media_type,
                timestamp = excluded.timestamp,
                likes = excluded.likes,
                comments = excluded.comments,
                saves = excluded.saves,
                reach = excluded.reach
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
            SELECT post_id, ig_user_id, caption, media_type, timestamp,
                   likes, comments, saves, reach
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
    for col in ("likes", "comments", "saves", "reach"):
        df[col] = pd.to_numeric(df[col], errors="coerce").fillna(0).astype(int)
    df["media_type"] = df["media_type"].astype(str).str.lower()
    df["caption"] = df["caption"].fillna("").astype(str)
    return df
