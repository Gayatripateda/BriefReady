from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.analysis import router as analysis_router
from app.api.ai import router as ai_router
from app.api.auth import router as auth_router
from app.api.projects import router as projects_router
from app.config import get_cors_settings

cors_origins, cors_origin_regex = get_cors_settings()

app = FastAPI(
    title="BriefReady API",
    description="Analyze project requests and organize requirements",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ai_router)
app.include_router(analysis_router)
app.include_router(auth_router)
app.include_router(projects_router)


@app.get("/")
def home():
    return {
        "message": "BriefReady backend is running.",
        "status": "success",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}
