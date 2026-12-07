from app.config import get_ai_provider
from app.services.providers.gemini import (
    MAX_OUTPUT_TOKENS,
    MAX_STRUCTURED_OUTPUT_TOKENS,
    GeminiProviderError,
    generate_gemini_reply,
)


class AIServiceError(Exception):
    def __init__(self, status_code: int, detail: str):
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)


def _generate_reply(
    prompt: str,
    *,
    max_output_tokens: int = MAX_OUTPUT_TOKENS,
    response_mime_type: str | None = None,
    response_schema: dict[str, object] | None = None,
    system_instruction: str | None = None,
) -> str:
    provider = get_ai_provider()
    if provider != "gemini":
        raise AIServiceError(503, "The configured AI provider is not supported.")

    try:
        return generate_gemini_reply(
            prompt,
            max_output_tokens=max_output_tokens,
            response_mime_type=response_mime_type,
            response_schema=response_schema,
            system_instruction=system_instruction,
        )
    except GeminiProviderError as exc:
        raise AIServiceError(exc.status_code, exc.detail) from None


def generate_reply(prompt: str) -> str:
    return _generate_reply(prompt)


def generate_structured_reply(
    prompt: str,
    *,
    system_instruction: str,
    response_schema: dict[str, object] | None = None,
) -> str:
    return _generate_reply(
        prompt,
        max_output_tokens=MAX_STRUCTURED_OUTPUT_TOKENS,
        response_mime_type="application/json",
        response_schema=response_schema,
        system_instruction=system_instruction,
    )
