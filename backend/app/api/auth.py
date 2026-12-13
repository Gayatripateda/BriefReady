from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.api.rate_limit import InMemoryRateLimiter
from app.schemas import (
    AccountResponse,
    AuthResponse,
    LoginRequest,
    RegisterRequest,
)
from app.storage import (
    AccountAlreadyExists,
    authenticate_account,
    create_account,
    get_account_for_token,
    revoke_session,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
bearer_scheme = HTTPBearer(auto_error=False)
auth_rate_limiter = InMemoryRateLimiter(requests_per_window=10, window_seconds=60)


def _check_rate_limit(request: Request) -> None:
    client_id = request.client.host if request.client else "unknown"
    if not auth_rate_limiter.is_allowed(client_id):
        raise HTTPException(
            status_code=429,
            detail="Too many account requests. Please try again in a minute.",
            headers={"Retry-After": "60"},
        )


def get_current_account(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> AccountResponse:
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Sign in to access this resource.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    account = get_account_for_token(credentials.credentials)
    if account is None:
        raise HTTPException(
            status_code=401,
            detail="Your session is invalid or has expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return AccountResponse(**account)


@router.post("/register", response_model=AuthResponse, status_code=201)
def register(request: RegisterRequest, http_request: Request) -> AuthResponse:
    _check_rate_limit(http_request)
    try:
        account, token = create_account(request.email, request.password)
    except AccountAlreadyExists:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists.",
        ) from None
    return AuthResponse(access_token=token, user=AccountResponse(**account))


@router.post("/login", response_model=AuthResponse)
def login(request: LoginRequest, http_request: Request) -> AuthResponse:
    _check_rate_limit(http_request)
    authenticated = authenticate_account(request.email, request.password)
    if authenticated is None:
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    account, token = authenticated
    return AuthResponse(access_token=token, user=AccountResponse(**account))


@router.get("/me", response_model=AccountResponse)
def get_me(account: AccountResponse = Depends(get_current_account)) -> AccountResponse:
    return account


@router.post("/logout", status_code=204)
def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    account: AccountResponse = Depends(get_current_account),
) -> None:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Sign in to log out.")
    revoke_session(credentials.credentials)
