import asyncio
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import ValidationError
from starlette.requests import Request

from app.api.analysis import analyze
from app.api.rate_limit import InMemoryRateLimiter
from app.config import get_cors_settings
from app.main import app, health
from app.schemas import AnalysisRequest, AnalysisResponse
from app.services.analysis_service import AnalysisServiceError


def create_request(client_host="198.51.100.11"):
    return Request(
        {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1",
            "method": "POST",
            "scheme": "http",
            "path": "/api/analyze",
            "raw_path": b"/api/analyze",
            "query_string": b"",
            "root_path": "",
            "headers": [],
            "client": (client_host, 12345),
            "server": ("testserver", 80),
        }
    )


def valid_analysis():
    return AnalysisResponse(
        stated=["The client needs a public website."],
        unclear=[],
        to_be_confirmed=["Target launch date"],
        project_brief={
            "project_name": "Studio website",
            "client_name": None,
            "objective": "Create a public website.",
            "target_audience": None,
            "scope": ["Public website"],
            "experience": None,
            "timeline": None,
            "open_items": ["Target launch date"],
        },
        deliverables=["Public website"],
        clarification_questions=[
            {
                "question": "When should the website launch?",
                "reason": "The request does not provide a target date.",
            }
        ],
    )


class AnalysisApiTests(unittest.TestCase):
    def setUp(self):
        self.rate_limiter_patcher = patch(
            "app.api.analysis.analysis_rate_limiter",
            InMemoryRateLimiter(requests_per_window=10, window_seconds=60),
        )
        self.rate_limiter_patcher.start()
        self.addCleanup(self.rate_limiter_patcher.stop)

    def test_analysis_route_is_registered_with_request_and_response_models(self):
        operation = app.openapi()["paths"]["/api/analyze"]["post"]

        self.assertIn("requestBody", operation)
        self.assertIn("200", operation["responses"])
        self.assertIn("AnalysisResponse", str(operation["responses"]["200"]))

    def test_health_route_returns_healthy_status(self):
        self.assertIn("/health", app.openapi()["paths"])
        self.assertEqual(health(), {"status": "healthy"})

    def test_analysis_returns_the_validated_structured_result(self):
        expected = valid_analysis()
        clarification_context = "Question: launch date? Answer: September."
        with patch(
            "app.api.analysis.analyze_project_request",
            return_value=expected,
        ) as analyze_request:
            response = analyze(
                AnalysisRequest(
                    request_text="  Build a public website.  ",
                    clarification_context=clarification_context,
                ),
                create_request(),
            )

        self.assertEqual(response, expected)
        analyze_request.assert_called_once_with(
            "Build a public website.",
            clarification_context,
        )

    def test_analysis_rejects_empty_or_oversized_request_text(self):
        for request_text in ("", "   ", "a" * 4001):
            with self.subTest(request_text_length=len(request_text)):
                with self.assertRaises(ValidationError):
                    AnalysisRequest(request_text=request_text)
        with self.assertRaises(ValidationError):
            AnalysisRequest(
                request_text="Build a public website.",
                clarification_context="a" * 4001,
            )

    def test_analysis_returns_a_safe_provider_failure(self):
        with patch(
            "app.api.analysis.analyze_project_request",
            side_effect=AnalysisServiceError(
                503, "Gemini is not configured on the backend."
            ),
        ):
            with self.assertRaises(HTTPException) as raised:
                analyze(
                    AnalysisRequest(request_text="Build a public website."),
                    create_request(),
                )

        self.assertEqual(raised.exception.status_code, 503)
        self.assertEqual(
            raised.exception.detail,
            "Gemini is not configured on the backend.",
        )

    def test_analysis_rate_limits_requests_per_client(self):
        with (
            patch(
                "app.api.analysis.analysis_rate_limiter",
                InMemoryRateLimiter(requests_per_window=1, window_seconds=60),
            ),
            patch(
                "app.api.analysis.analyze_project_request",
                return_value=valid_analysis(),
            ) as analyze_request,
        ):
            analyze(AnalysisRequest(request_text="First request."), create_request())
            with self.assertRaises(HTTPException) as raised:
                analyze(
                    AnalysisRequest(request_text="Second request."),
                    create_request(),
                )

        self.assertEqual(raised.exception.status_code, 429)
        self.assertEqual(raised.exception.headers["Retry-After"], "60")
        self.assertEqual(analyze_request.call_count, 1)


class CorsTests(unittest.TestCase):
    def test_unconfigured_origins_use_local_vite_defaults(self):
        with patch.dict(
            "os.environ",
            {"APP_ENV": "development", "CORS_ORIGINS": ""},
        ):
            origins, origin_regex = get_cors_settings()

        self.assertEqual(
            origins,
            ["http://localhost:5173", "http://127.0.0.1:5173"],
        )
        self.assertEqual(
            origin_regex,
            r"^https?://(localhost|127\.0\.0\.1):517[0-9]$",
        )

    def test_configured_origins_are_normalized_and_disable_development_regex(self):
        with patch.dict(
            "os.environ",
            {
                "CORS_ORIGINS": (
                    " https://briefready.example/ , https://api-client.example "
                )
            },
        ):
            origins, origin_regex = get_cors_settings()

        self.assertEqual(
            origins,
            ["https://briefready.example", "https://api-client.example"],
        )
        self.assertIsNone(origin_regex)

    def test_production_requires_configured_origins(self):
        with patch.dict(
            "os.environ",
            {"APP_ENV": "production", "CORS_ORIGINS": ""},
        ):
            with self.assertRaisesRegex(ValueError, "must be configured"):
                get_cors_settings()

    def test_invalid_configured_origin_fails_clearly(self):
        with patch.dict(
            "os.environ",
            {
                "APP_ENV": "development",
                "CORS_ORIGINS": "https://briefready.example/path",
            },
        ):
            with self.assertRaisesRegex(ValueError, "without paths"):
                get_cors_settings()

    def test_vite_fallback_port_passes_cors_preflight(self):
        origin = b"http://127.0.0.1:5174"
        scope = {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1",
            "method": "OPTIONS",
            "scheme": "http",
            "path": "/api/analyze",
            "raw_path": b"/api/analyze",
            "query_string": b"",
            "root_path": "",
            "headers": [
                (b"origin", origin),
                (b"access-control-request-method", b"POST"),
                (b"access-control-request-headers", b"content-type"),
            ],
            "client": ("127.0.0.1", 12345),
            "server": ("127.0.0.1", 8000),
        }
        messages = []

        async def receive():
            return {"type": "http.request", "body": b"", "more_body": False}

        async def send(message):
            messages.append(message)

        asyncio.run(app(scope, receive, send))

        response = messages[0]
        self.assertEqual(response["status"], 200)
        self.assertEqual(
            dict(response["headers"])[b"access-control-allow-origin"],
            origin,
        )
