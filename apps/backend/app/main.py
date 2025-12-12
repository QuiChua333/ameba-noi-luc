from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.ocr_gemini import router as ocr_router
from app.core.config import settings

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
)

# CORS (tuỳ bạn chỉnh lại origin FE)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # hoặc ["http://localhost:3000", ...]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Route health check
@app.get("/")
async def health_check():
    return {"status": "ok"}


# Include router cho OCR
app.include_router(ocr_router, prefix="/api", tags=["ocr"])
