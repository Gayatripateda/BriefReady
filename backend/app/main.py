from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.analysis import router as analysis_router
from app.api.ai import router as ai_router

app = FastAPI(
    title="BriefReady API",
    description="Analyze project requests and organize requirements",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1):517[0-9]$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ai_router)
app.include_router(analysis_router)

@app.get("/")
def home():
    return {
        "message": "BriefReady backend is running.",
        "status": "success"
    }

@app.get("/health")
def health():
    return {"status": "healthy"}