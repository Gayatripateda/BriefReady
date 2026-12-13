import json
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from app.config import get_gemini_api_key, get_gemini_model

GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models"
REQUEST_TIMEOUT_SECONDS = 30
MAX_OUTPUT_TOKENS = 512
MAX_STRUCTURED_OUTPUT_TOKENS = 4096


class GeminiProviderError(Exception):
    def __init__(self, status_code: int, detail: str):
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)


def _read_provider_error(exc: HTTPError, api_key: str) -> tuple[str | None, str]:
    try:
        payload = json.loads(exc.read().decode("utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError, OSError):
        payload = {}

    provider_error = payload.get("error") if isinstance(payload, dict) else None
    if not isinstance(provider_error, dict):
        return None, ""

    category = provider_error.get("status")
    category = category if isinstance(category, str) else None
    message = provider_error.get("message")
    if not isinstance(message, str) or not message.strip():
        return category, ""
    return category, message.replace(api_key, "[redacted]")[:500]


def generate_gemini_reply(
    prompt: str,
    *,
    max_output_tokens: int = MAX_OUTPUT_TOKENS,
    response_mime_type: str | None = None,
    response_schema: dict[str, object] | None = None,
    system_instruction: str | None = None,
) -> str:
    api_key = get_gemini_api_key()
    if not api_key:
        raise GeminiProviderError(503, "Gemini is not configured on the backend.")

    model = quote(get_gemini_model(), safe="")
    generation_config: dict[str, object] = {
        "maxOutputTokens": max_output_tokens
    }
    if response_mime_type:
        generation_config["responseMimeType"] = response_mime_type
    if response_schema:
        generation_config["responseSchema"] = response_schema

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": generation_config,
    }
    if system_instruction:
        payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}

    request = Request(
        f"{GEMINI_API_URL}/{model}:generateContent",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        },
        method="POST",
    )

    try:
        with urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        if exc.code == 429:
            raise GeminiProviderError(
                429, "Gemini's rate limit was reached. Please try again later."
            ) from None
        if exc.code in (401, 403):
            raise GeminiProviderError(
                503, "Gemini rejected the backend configuration."
            ) from None
        category, message = _read_provider_error(exc, api_key)
        if exc.code == 400:
            category_text = f" ({category})" if category else ""
            message = message or "Gemini rejected the request as invalid."
            raise GeminiProviderError(
                400,
                f"Gemini rejected the request{category_text}: {message}",
            ) from None
        message_text = (
            f": {message}"
            if message
            else ""
        )
        raise GeminiProviderError(
            502,
            f"Gemini returned HTTP {exc.code}{message_text}.",
        ) from None
    except URLError as exc:
        if isinstance(exc.reason, TimeoutError):
            raise GeminiProviderError(504, "Gemini took too long to respond.") from None
        raise GeminiProviderError(502, "Could not reach Gemini.") from None
    except TimeoutError:
        raise GeminiProviderError(504, "Gemini took too long to respond.") from None
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise GeminiProviderError(502, "Gemini returned an invalid response.") from None

    if not isinstance(payload, dict):
        raise GeminiProviderError(502, "Gemini returned an invalid response.")

    candidates = payload.get("candidates")
    if (
        not isinstance(candidates, list)
        or not candidates
        or not isinstance(candidates[0], dict)
    ):
        raise GeminiProviderError(502, "Gemini returned an invalid response.")

    if candidates[0].get("finishReason") == "MAX_TOKENS":
        raise GeminiProviderError(
            502,
            "Gemini reached the structured analysis output limit. Please retry.",
        )

    content = candidates[0].get("content")
    if not isinstance(content, dict):
        raise GeminiProviderError(502, "Gemini returned an invalid response.")

    parts = content.get("parts")
    if not isinstance(parts, list):
        raise GeminiProviderError(502, "Gemini returned an invalid response.")

    text_parts = []
    for part in parts:
        if not isinstance(part, dict):
            continue
        text = part.get("text")
        if isinstance(text, str):
            text_parts.append(text)

    reply = "".join(text_parts)
    if not reply.strip():
        raise GeminiProviderError(502, "Gemini returned no text to display.")

    return reply.strip()
