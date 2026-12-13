import hashlib
import json
import os
import secrets
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator

SESSION_DURATION_SECONDS = 30 * 24 * 60 * 60
PASSWORD_ITERATIONS = 600_000
_DUMMY_SALT = b"briefready-auth-check"
_DUMMY_PASSWORD_HASH = hashlib.pbkdf2_hmac(
    "sha256",
    b"invalid-password",
    _DUMMY_SALT,
    PASSWORD_ITERATIONS,
)


class AccountAlreadyExists(Exception):
    pass


def _database_path() -> Path:
    configured_path = os.getenv("BRIEFREADY_DB_PATH", "").strip()
    if configured_path:
        path = Path(configured_path).expanduser()
    else:
        path = Path(__file__).resolve().parents[1] / "data" / "briefready.sqlite3"
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def _connect() -> sqlite3.Connection:
    connection = sqlite3.connect(_database_path(), timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 10000")
    connection.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_salt BLOB NOT NULL,
            password_hash BLOB NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS user_sessions (
            token_hash TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS user_sessions_expiry
            ON user_sessions(expires_at);
        CREATE TABLE IF NOT EXISTS projects (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            workspace_json TEXT NOT NULL,
            share_token_hash TEXT UNIQUE
        );
        CREATE INDEX IF NOT EXISTS projects_owner_updated
            ON projects(user_id, updated_at DESC);
        """
    )
    return connection


@contextmanager
def _connection() -> Iterator[sqlite3.Connection]:
    connection = _connect()
    try:
        with connection:
            yield connection
    finally:
        connection.close()


def _now_timestamp() -> int:
    return int(datetime.now(timezone.utc).timestamp())


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _password_hash(password: str, salt: bytes) -> bytes:
    return hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PASSWORD_ITERATIONS,
    )


def create_account(email: str, password: str) -> tuple[dict[str, str], str]:
    user_id = str(uuid.uuid4())
    token = secrets.token_urlsafe(32)
    salt = secrets.token_bytes(16)
    created_at = _now_iso()
    try:
        with _connection() as connection:
            connection.execute(
                """
                INSERT INTO users (id, email, password_salt, password_hash, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (user_id, email, salt, _password_hash(password, salt), created_at),
            )
            connection.execute(
                "INSERT INTO user_sessions (token_hash, user_id, expires_at) "
                "VALUES (?, ?, ?)",
                (
                    _token_hash(token),
                    user_id,
                    _now_timestamp() + SESSION_DURATION_SECONDS,
                ),
            )
    except sqlite3.IntegrityError as exc:
        if "users.email" in str(exc):
            raise AccountAlreadyExists from None
        raise

    return {"id": user_id, "email": email}, token


def authenticate_account(email: str, password: str) -> tuple[dict[str, str], str] | None:
    token = secrets.token_urlsafe(32)
    with _connection() as connection:
        user = connection.execute(
            "SELECT id, email, password_salt, password_hash FROM users WHERE email = ?",
            (email,),
        ).fetchone()
        salt = bytes(user["password_salt"]) if user else _DUMMY_SALT
        stored_hash = bytes(user["password_hash"]) if user else _DUMMY_PASSWORD_HASH
        if not secrets.compare_digest(_password_hash(password, salt), stored_hash):
            return None

        connection.execute(
            "DELETE FROM user_sessions WHERE expires_at <= ?",
            (_now_timestamp(),),
        )
        connection.execute(
            "INSERT INTO user_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            (
                _token_hash(token),
                user["id"],
                _now_timestamp() + SESSION_DURATION_SECONDS,
            ),
        )

    return {"id": user["id"], "email": user["email"]}, token


def get_account_for_token(token: str) -> dict[str, str] | None:
    with _connection() as connection:
        row = connection.execute(
            """
            SELECT users.id, users.email
            FROM user_sessions
            JOIN users ON users.id = user_sessions.user_id
            WHERE user_sessions.token_hash = ? AND user_sessions.expires_at > ?
            """,
            (_token_hash(token), _now_timestamp()),
        ).fetchone()
    return {"id": row["id"], "email": row["email"]} if row else None


def revoke_session(token: str) -> None:
    with _connection() as connection:
        connection.execute(
            "DELETE FROM user_sessions WHERE token_hash = ?",
            (_token_hash(token),),
        )


def create_project(
    user_id: str,
    title: str,
    workspace: dict,
) -> dict:
    project_id = str(uuid.uuid4())
    created_at = _now_iso()
    workspace["savedBriefId"] = project_id
    with _connection() as connection:
        connection.execute(
            """
            INSERT INTO projects
                (id, user_id, title, created_at, updated_at, workspace_json)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                project_id,
                user_id,
                title,
                created_at,
                created_at,
                json.dumps(workspace, ensure_ascii=False, separators=(",", ":")),
            ),
        )
    return {
        "id": project_id,
        "title": title,
        "createdAt": created_at,
        "updatedAt": created_at,
        "shareEnabled": False,
        "workspace": workspace,
    }


def list_projects(user_id: str) -> list[dict]:
    with _connection() as connection:
        rows = connection.execute(
            """
            SELECT id, title, created_at, updated_at, workspace_json,
                   share_token_hash
            FROM projects WHERE user_id = ? ORDER BY updated_at DESC
            """,
            (user_id,),
        ).fetchall()
    return [_project_from_row(row) for row in rows]


def get_project(user_id: str, project_id: str) -> dict | None:
    with _connection() as connection:
        row = connection.execute(
            """
            SELECT id, title, created_at, updated_at, workspace_json,
                   share_token_hash
            FROM projects WHERE user_id = ? AND id = ?
            """,
            (user_id, project_id),
        ).fetchone()
    return _project_from_row(row) if row else None


def update_project(
    user_id: str,
    project_id: str,
    title: str,
    workspace: dict,
) -> dict | None:
    updated_at = _now_iso()
    workspace["savedBriefId"] = project_id
    with _connection() as connection:
        cursor = connection.execute(
            """
            UPDATE projects
            SET title = ?, updated_at = ?, workspace_json = ?
            WHERE user_id = ? AND id = ?
            """,
            (
                title,
                updated_at,
                json.dumps(workspace, ensure_ascii=False, separators=(",", ":")),
                user_id,
                project_id,
            ),
        )
        if cursor.rowcount == 0:
            return None
        row = connection.execute(
            """
            SELECT id, title, created_at, updated_at, workspace_json,
                   share_token_hash
            FROM projects WHERE user_id = ? AND id = ?
            """,
            (user_id, project_id),
        ).fetchone()
    return _project_from_row(row)


def delete_project(user_id: str, project_id: str) -> bool:
    with _connection() as connection:
        cursor = connection.execute(
            "DELETE FROM projects WHERE user_id = ? AND id = ?",
            (user_id, project_id),
        )
    return cursor.rowcount > 0


def set_project_share(
    user_id: str,
    project_id: str,
    share_token: str | None,
) -> bool:
    token_hash = _token_hash(share_token) if share_token else None
    with _connection() as connection:
        cursor = connection.execute(
            """
            UPDATE projects SET share_token_hash = ?
            WHERE user_id = ? AND id = ?
            """,
            (token_hash, user_id, project_id),
        )
    return cursor.rowcount > 0


def get_shared_project(share_token: str) -> dict | None:
    with _connection() as connection:
        row = connection.execute(
            """
            SELECT id, title, updated_at, workspace_json
            FROM projects WHERE share_token_hash = ?
            """,
            (_token_hash(share_token),),
        ).fetchone()
    if not row:
        return None
    return {
        "id": row["id"],
        "title": row["title"],
        "updatedAt": row["updated_at"],
        "workspace": json.loads(row["workspace_json"]),
    }


def _project_from_row(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "title": row["title"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
        "shareEnabled": bool(row["share_token_hash"]),
        "workspace": json.loads(row["workspace_json"]),
    }
