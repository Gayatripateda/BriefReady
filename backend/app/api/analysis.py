from fastapi import APIRouter, HTTPException, Request

from app.api.rate_limit import InMemoryRateLimiter
from app.schemas import AnalysisRequest, AnalysisResponse
from app.services.analysis_service import (
    AnalysisServiceError,
    analyze_project_request,
)

router = APIRouter(prefix="/api", tags=["Analysis"])
analysis_rate_limiter = InMemoryRateLimiter(
    requests_per_window=10,
    window_seconds=60,
)


@router.post("/analyze", response_model=AnalysisResponse)
def analyze(request: AnalysisRequest, http_request: Request) -> AnalysisResponse:
    request_text = request.request_text.strip()
    if not request_text:
        raise HTTPException(
            status_code=422,
            detail="Request text must not be empty.",
        )

    client_id = http_request.client.host if http_request.client else "unknown"
    if not analysis_rate_limiter.is_allowed(client_id):
        raise HTTPException(
            status_code=429,
            detail="Too many analysis requests. Please try again in a minute.",
            headers={"Retry-After": "60"},
        )

    try:
        return analyze_project_request(
            request_text,
            request.clarification_context,
        )
    except AnalysisServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from None
