import io
import json
import os
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from app.services.providers.gemini import (
    GeminiProviderError,
    generate_gemini_reply,
)


class FakeResponse:
    def __init__(self, payload):
        self.payload = payload

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        return False

    def read(self):
        return json.dumps(self.payload).encode("utf-8")


class GeminiProviderTests(unittest.TestCase):
    def test_structured_request_uses_json_mode_and_system_instruction(self):
        payload = {
            "candidates": [
                {"content": {"parts": [{"text": '{"stated":[]}'}]}}
            ]
        }

        with patch.dict(os.environ, {"GEMINI_API_KEY": "test"}):
            with patch(
                "app.services.providers.gemini.urlopen",
                return_value=FakeResponse(payload),
            ) as mocked_urlopen:
                generate_gemini_reply(
                    "Request payload",
                    max_output_tokens=2048,
                    response_mime_type="application/json",
                    response_schema={
                        "type": "OBJECT",
                        "properties": {"stated": {"type": "ARRAY"}},
                        "required": ["stated"],
                    },
                    system_instruction="Analyze only explicit information.",
                )

        request_payload = json.loads(mocked_urlopen.call_args.args[0].data)
        self.assertEqual(
            request_payload["generationConfig"]["maxOutputTokens"],
            2048,
        )
        self.assertEqual(
            request_payload["generationConfig"]["responseMimeType"],
            "application/json",
        )
        self.assertEqual(
            request_payload["generationConfig"]["responseSchema"],
            {
                "type": "OBJECT",
                "properties": {"stated": {"type": "ARRAY"}},
                "required": ["stated"],
            },
        )
        self.assertEqual(
            request_payload["systemInstruction"]["parts"][0]["text"],
            "Analyze only explicit information.",
        )

    def test_generates_reply_with_backend_key_and_configured_model(self):
        payload = {
            "candidates": [
                {"content": {"parts": [{"text": "  A useful answer.  "}]}}
            ]
        }
        env = {
            "GEMINI_API_KEY": "test",
            "GEMINI_MODEL": "gemini-test-model",
        }

        with patch.dict(os.environ, env):
            with patch(
                "app.services.providers.gemini.urlopen",
                return_value=FakeResponse(payload),
            ) as mocked_urlopen:
                reply = generate_gemini_reply("Explain APIs.")

        request = mocked_urlopen.call_args.args[0]
        self.assertEqual(reply, "A useful answer.")
        self.assertEqual(
            request.get_header("X-goog-api-key"), "test"
        )
        self.assertIn("/gemini-test-model:generateContent", request.full_url)
        self.assertEqual(
            json.loads(request.data)["contents"][0]["parts"][0]["text"],
            "Explain APIs.",
        )

    def test_missing_api_key_fails_without_calling_provider(self):
        with patch.dict(os.environ, {}, clear=True):
            with patch("app.services.providers.gemini.urlopen") as mocked_urlopen:
                with self.assertRaises(GeminiProviderError) as raised:
                    generate_gemini_reply("Hello")

        self.assertEqual(raised.exception.status_code, 503)
        mocked_urlopen.assert_not_called()

    def test_provider_rate_limit_returns_a_safe_error(self):
        error = HTTPError(
            url="https://example.invalid",
            code=429,
            msg="rate limit",
            hdrs=None,
            fp=io.BytesIO(b"provider details"),
        )

        with patch.dict(os.environ, {"GEMINI_API_KEY": "test"}):
            with patch(
                "app.services.providers.gemini.urlopen", side_effect=error
            ):
                with self.assertRaises(GeminiProviderError) as raised:
                    generate_gemini_reply("Hello")

        self.assertEqual(raised.exception.status_code, 429)
        self.assertNotIn("provider details", raised.exception.detail)

    def test_invalid_provider_request_preserves_meaningful_400_error(self):
        error = HTTPError(
            url="https://example.invalid",
            code=400,
            msg="bad request",
            hdrs=None,
            fp=io.BytesIO(
                b'{"error":{"status":"INVALID_ARGUMENT","message":"Schema has too many states."}}'
            ),
        )

        with patch.dict(os.environ, {"GEMINI_API_KEY": "test"}):
            with patch(
                "app.services.providers.gemini.urlopen", side_effect=error
            ):
                with self.assertRaises(GeminiProviderError) as raised:
                    generate_gemini_reply("Hello")

        self.assertEqual(raised.exception.status_code, 400)
        self.assertIn("INVALID_ARGUMENT", raised.exception.detail)
        self.assertIn("Schema has too many states.", raised.exception.detail)

    def test_provider_error_message_never_returns_the_api_key(self):
        api_key = "private-test-key"
        error = HTTPError(
            url="https://example.invalid",
            code=400,
            msg="bad request",
            hdrs=None,
            fp=io.BytesIO(
                json.dumps(
                    {"error": {"message": f"Rejected key {api_key}"}}
                ).encode()
            ),
        )

        with patch.dict(os.environ, {"GEMINI_API_KEY": api_key}):
            with patch(
                "app.services.providers.gemini.urlopen", side_effect=error
            ):
                with self.assertRaises(GeminiProviderError) as raised:
                    generate_gemini_reply("Hello")

        self.assertNotIn(api_key, raised.exception.detail)
        self.assertIn("[redacted]", raised.exception.detail)

    def test_upstream_server_error_includes_safe_provider_category(self):
        error = HTTPError(
            url="https://example.invalid",
            code=500,
            msg="internal error",
            hdrs=None,
            fp=io.BytesIO(
                b'{"error":{"status":"INTERNAL","message":"Temporary provider issue."}}'
            ),
        )

        with patch.dict(os.environ, {"GEMINI_API_KEY": "test"}):
            with patch(
                "app.services.providers.gemini.urlopen", side_effect=error
            ):
                with self.assertRaises(GeminiProviderError) as raised:
                    generate_gemini_reply("Hello")

        self.assertEqual(raised.exception.status_code, 502)
        self.assertIn("HTTP 500", raised.exception.detail)
        self.assertIn("Temporary provider issue.", raised.exception.detail)

    def test_invalid_provider_payload_returns_a_safe_error(self):
        with patch.dict(os.environ, {"GEMINI_API_KEY": "test"}):
            with patch(
                "app.services.providers.gemini.urlopen",
                return_value=FakeResponse([]),
            ):
                with self.assertRaises(GeminiProviderError) as raised:
                    generate_gemini_reply("Hello")

        self.assertEqual(raised.exception.status_code, 502)
        self.assertEqual(
            raised.exception.detail, "Gemini returned an invalid response."
        )

    def test_missing_text_field_returns_a_clear_error(self):
        payload = {"candidates": [{"content": {"parts": [{}]}}]}

        with patch.dict(os.environ, {"GEMINI_API_KEY": "test"}):
            with patch(
                "app.services.providers.gemini.urlopen",
                return_value=FakeResponse(payload),
            ):
                with self.assertRaises(GeminiProviderError) as raised:
                    generate_gemini_reply("Hello")

        self.assertEqual(raised.exception.status_code, 502)
        self.assertEqual(raised.exception.detail, "Gemini returned no text to display.")

    def test_max_tokens_finish_reason_reports_truncated_structured_output(self):
        payload = {
            "candidates": [
                {
                    "finishReason": "MAX_TOKENS",
                    "content": {"parts": [{"text": '{"stated":['}]},
                }
            ]
        }

        with patch.dict(os.environ, {"GEMINI_API_KEY": "test"}):
            with patch(
                "app.services.providers.gemini.urlopen",
                return_value=FakeResponse(payload),
            ):
                with self.assertRaises(GeminiProviderError) as raised:
                    generate_gemini_reply(
                        "Analyze",
                        response_mime_type="application/json",
                    )

        self.assertEqual(raised.exception.status_code, 502)
        self.assertIn("output limit", raised.exception.detail)

    def test_non_string_text_fields_are_ignored(self):
        payload = {
            "candidates": [
                {
                    "content": {
                        "parts": [
                            {"text": 42},
                            {"text": None},
                            "not an object",
                            {"text": "A valid reply."},
                        ]
                    }
                }
            ]
        }

        with patch.dict(os.environ, {"GEMINI_API_KEY": "test"}):
            with patch(
                "app.services.providers.gemini.urlopen",
                return_value=FakeResponse(payload),
            ):
                reply = generate_gemini_reply("Hello")

        self.assertEqual(reply, "A valid reply.")

    def test_empty_response_returns_a_clear_error(self):
        payload = {"candidates": [{"content": {"parts": []}}]}

        with patch.dict(os.environ, {"GEMINI_API_KEY": "test"}):
            with patch(
                "app.services.providers.gemini.urlopen",
                return_value=FakeResponse(payload),
            ):
                with self.assertRaises(GeminiProviderError) as raised:
                    generate_gemini_reply("Hello")

        self.assertEqual(raised.exception.status_code, 502)
        self.assertEqual(raised.exception.detail, "Gemini returned no text to display.")
