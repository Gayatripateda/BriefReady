import asyncio
import hashlib
import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from app.api.rate_limit import InMemoryRateLimiter
from app.main import app


def workspace_payload():
    return {
        "requestText": "Students can watch courses and teachers can upload lessons.",
        "brief": {
            "projectName": "Learning platform",
            "client": "",
            "objective": "Create an online learning platform.",
            "audience": "Students and teachers",
            "scope": "Watch courses\nUpload lessons",
            "experience": "",
            "timeline": "",
            "openItems": "Course access model",
        },
        "deliverables": [
            {"id": "delivery-1", "text": "Course viewer", "checked": False}
        ],
        "questions": [
            {
                "id": "question-access",
                "question": "Can courses be viewed without an account?",
                "context": "The request does not define course access.",
                "answer": "",
                "priority": "High",
                "resolved": False,
                "priorityExplanation": "Access changes the authentication scope.",
                "impactAreas": ["scope", "implementation"],
                "dependsOn": ["question-prerequisite"],
                "historyOnly": False,
                "evidence": [
                    {"phrase": "Students can watch courses", "start": 0, "end": 26}
                ],
            }
        ],
        "clarificationAnswers": [
            {
                "question": "Who can watch courses?",
                "context": "Access was unclear.",
                "answer": "Enrolled students only.",
                "evidence": [
                    {"phrase": "Students can watch courses", "start": 0, "end": 26}
                ],
            }
        ],
        "analysis": {
            "stated": ["Students can watch courses."],
            "unclear": [],
            "to_be_confirmed": ["Course access model"],
            "project_brief": {
                "project_name": "Learning platform",
                "client_name": None,
                "objective": "Create an online learning platform.",
                "target_audience": "Students and teachers",
                "scope": ["Watch courses", "Upload lessons"],
                "experience": None,
                "timeline": None,
                "open_items": ["Course access model"],
            },
            "deliverables": ["Course viewer"],
            "clarification_questions": [
                {
                    "id": "question-access",
                    "question": "Can courses be viewed without an account?",
                    "reason": "The request does not define course access.",
                    "evidence": [
                        {
                            "phrase": "Students can watch courses",
                            "start": 0,
                            "end": 26,
                        }
                    ],
                    "priority": "High",
                    "priority_explanation": "Access changes the authentication scope.",
                    "impact_areas": ["scope", "implementation"],
                    "depends_on": [],
                }
            ],
            "extracted_requirements": [
                {
                    "id": "req-stated-course-view",
                    "text": "Students can watch courses.",
                    "kind": "stated",
                    "evidence": [
                        {
                            "phrase": "Students can watch courses",
                            "start": 0,
                            "end": 26,
                        }
                    ],
                }
            ],
        },
        "savedBriefId": "",
        "reviewStatus": "draft",
        "reviewChecklist": {
            "requirements": True,
            "brief": True,
            "deliverables": False,
            "questions": True,
        },
        "confirmedAt": None,
    }


def asgi_request(method, path, payload=None, token=None):
    body = json.dumps(payload).encode("utf-8") if payload is not None else b""
    headers = [(b"content-type", b"application/json")]
    if token:
        headers.append((b"authorization", f"Bearer {token}".encode("ascii")))
    scope = {
        "type": "http",
        "asgi": {"version": "3.0", "spec_version": "2.3"},
        "http_version": "1.1",
        "method": method,
        "scheme": "http",
        "path": path,
        "raw_path": path.encode("ascii"),
        "query_string": b"",
        "root_path": "",
        "headers": headers,
        "client": ("198.51.100.21", 12345),
        "server": ("testserver", 80),
    }
    messages = []
    received = False

    async def receive():
        nonlocal received
        if received:
            return {"type": "http.disconnect"}
        received = True
        return {"type": "http.request", "body": body, "more_body": False}

    async def send(message):
        messages.append(message)

    asyncio.run(app(scope, receive, send))
    response = messages[0]
    response_body = b"".join(
        message.get("body", b"")
        for message in messages
        if message["type"] == "http.response.body"
    )
    return response["status"], json.loads(response_body) if response_body else None


class ProjectApiTests(unittest.TestCase):
    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)
        self.database_path = Path(self.temporary_directory.name) / "projects.sqlite3"
        self.environment = patch.dict(
            "os.environ",
            {"BRIEFREADY_DB_PATH": str(self.database_path)},
        )
        self.environment.start()
        self.addCleanup(self.environment.stop)
        self.rate_limiter = patch(
            "app.api.auth.auth_rate_limiter",
            InMemoryRateLimiter(requests_per_window=100, window_seconds=60),
        )
        self.rate_limiter.start()
        self.addCleanup(self.rate_limiter.stop)

    def register(self, email):
        status, response = asgi_request(
            "POST",
            "/api/auth/register",
            {"email": email, "password": "a-strong-password"},
        )
        self.assertEqual(status, 201)
        return response["access_token"]

    def test_accounts_authenticate_and_project_access_is_owner_scoped(self):
        owner_token = self.register("Owner@example.test")
        other_token = self.register("other@example.test")

        with closing(sqlite3.connect(self.database_path)) as connection:
            password_hash = connection.execute(
                "SELECT password_hash FROM users WHERE email = ?",
                ("owner@example.test",),
            ).fetchone()[0]
            session_hash = connection.execute(
                "SELECT token_hash FROM user_sessions WHERE user_id = "
                "(SELECT id FROM users WHERE email = ?)",
                ("owner@example.test",),
            ).fetchone()[0]
        self.assertNotEqual(password_hash, b"a-strong-password")
        self.assertEqual(
            session_hash,
            hashlib.sha256(owner_token.encode("utf-8")).hexdigest(),
        )

        status, response = asgi_request(
            "POST",
            "/api/projects",
            {"workspace": workspace_payload()},
            owner_token,
        )
        self.assertEqual(status, 201)
        project_id = response["id"]
        self.assertEqual(response["workspace"]["savedBriefId"], project_id)

        status, second_session = asgi_request(
            "POST",
            "/api/auth/login",
            {"email": "owner@example.test", "password": "a-strong-password"},
        )
        self.assertEqual(status, 200)
        status, projects_on_second_session = asgi_request(
            "GET",
            "/api/projects",
            token=second_session["access_token"],
        )
        self.assertEqual(status, 200)
        self.assertEqual(projects_on_second_session[0]["id"], project_id)

        status, response = asgi_request(
            "GET", "/api/projects", token=other_token
        )
        self.assertEqual(status, 200)
        self.assertEqual(response, [])

        status, _ = asgi_request(
            "GET", f"/api/projects/{project_id}", token=other_token
        )
        self.assertEqual(status, 404)

        status, _ = asgi_request(
            "PUT",
            f"/api/projects/{project_id}",
            {"workspace": workspace_payload()},
            other_token,
        )
        self.assertEqual(status, 404)

        updated_workspace = workspace_payload()
        updated_workspace["brief"]["objective"] = "Edited project objective."
        status, response = asgi_request(
            "PUT",
            f"/api/projects/{project_id}",
            {"workspace": updated_workspace},
            owner_token,
        )
        self.assertEqual(status, 200)
        self.assertEqual(
            response["workspace"]["brief"]["objective"],
            "Edited project objective.",
        )
        self.assertEqual(
            response["workspace"]["analysis"]["extracted_requirements"][0]["id"],
            "req-stated-course-view",
        )
        self.assertEqual(
            response["workspace"]["analysis"]["extracted_requirements"][0][
                "evidence"
            ][0]["phrase"],
            "Students can watch courses",
        )
        self.assertEqual(
            response["workspace"]["questions"][0]["priorityExplanation"],
            "Access changes the authentication scope.",
        )
        self.assertEqual(
            response["workspace"]["questions"][0]["dependsOn"],
            ["question-prerequisite"],
        )
        self.assertEqual(
            response["workspace"]["clarificationAnswers"][0]["evidence"][0][
                "phrase"
            ],
            "Students can watch courses",
        )

        status, response = asgi_request(
            "GET", "/api/projects", token=owner_token
        )
        self.assertEqual(status, 200)
        self.assertEqual(len(response), 1)
        self.assertEqual(
            response[0]["workspace"]["requestText"],
            workspace_payload()["requestText"],
        )

    def test_missing_authentication_is_rejected(self):
        status, response = asgi_request("GET", "/api/projects")

        self.assertEqual(status, 401)
        self.assertIn("Sign in", response["detail"])

    def test_share_link_exposes_only_curated_brief_and_can_be_revoked(self):
        owner_token = self.register("share@example.test")
        status, project = asgi_request(
            "POST",
            "/api/projects",
            {"workspace": workspace_payload()},
            owner_token,
        )
        self.assertEqual(status, 201)

        status, share = asgi_request(
            "POST",
            f"/api/projects/{project['id']}/share",
            token=owner_token,
        )
        self.assertEqual(status, 200)
        share_token = share["share_token"]
        with closing(sqlite3.connect(self.database_path)) as connection:
            stored_share_hash = connection.execute(
                "SELECT share_token_hash FROM projects WHERE id = ?",
                (project["id"],),
            ).fetchone()[0]
        self.assertEqual(
            stored_share_hash,
            hashlib.sha256(share_token.encode("utf-8")).hexdigest(),
        )

        status, shared = asgi_request(
            "GET", f"/api/shared/{share_token}"
        )
        self.assertEqual(status, 200)
        self.assertEqual(shared["title"], "Learning platform")
        self.assertEqual(shared["brief"]["objective"], "Create an online learning platform.")
        self.assertNotIn("requestText", shared)
        self.assertNotIn("analysis", shared)
        self.assertNotIn("clarificationAnswers", shared)

        status, _ = asgi_request(
            "DELETE",
            f"/api/projects/{project['id']}/share",
            token=owner_token,
        )
        self.assertEqual(status, 204)
        status, _ = asgi_request("GET", f"/api/shared/{share_token}")
        self.assertEqual(status, 404)

    def test_delete_removes_a_project_only_for_its_owner(self):
        owner_token = self.register("delete@example.test")
        other_token = self.register("not-owner@example.test")
        status, project = asgi_request(
            "POST",
            "/api/projects",
            {"workspace": workspace_payload()},
            owner_token,
        )
        self.assertEqual(status, 201)

        status, _ = asgi_request(
            "DELETE",
            f"/api/projects/{project['id']}",
            token=other_token,
        )
        self.assertEqual(status, 404)

        status, _ = asgi_request(
            "DELETE",
            f"/api/projects/{project['id']}",
            token=owner_token,
        )
        self.assertEqual(status, 204)
        status, _ = asgi_request(
            "GET",
            f"/api/projects/{project['id']}",
            token=owner_token,
        )
        self.assertEqual(status, 404)

    def test_login_rejects_bad_credentials_and_logout_revokes_session(self):
        self.register("session@example.test")
        status, _ = asgi_request(
            "POST",
            "/api/auth/login",
            {"email": "SESSION@example.test", "password": "wrong-password"},
        )
        self.assertEqual(status, 401)

        status, login = asgi_request(
            "POST",
            "/api/auth/login",
            {"email": "SESSION@example.test", "password": "a-strong-password"},
        )
        self.assertEqual(status, 200)
        token = login["access_token"]
        status, _ = asgi_request("GET", "/api/auth/me", token=token)
        self.assertEqual(status, 200)

        status, _ = asgi_request("POST", "/api/auth/logout", token=token)
        self.assertEqual(status, 204)
        status, response = asgi_request("GET", "/api/auth/me", token=token)
        self.assertEqual(status, 401)
