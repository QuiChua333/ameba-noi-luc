from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    APP_NAME: str = Field(default="OCR Gemini Backend")
    DEFAULT_SYSTEM_INSTRUCTION: str = Field(
        default=(
            "Bạn là kỹ sư kết cấu. Hãy dùng OCR/LLM để đọc nội dung trên các hình ảnh bản vẽ, "
            "tập trung vào toạ độ, nhịp, nội lực, ký hiệu và ghi chú liên quan đến tải trọng. "
            "Trả về JSON có cấu trúc rõ ràng."
        )
    )

    GEMINI_API_KEY: str | None = Field(default=None)
    GEMINI_MODEL_NAME: str = "gemini-2.5-flash"
    GEMINI_BATCH_SIZE: int = Field(default=10, description="Max images per batch to avoid rate limits")
    GEMINI_SINGLE_BATCH_THRESHOLD: int = Field(default=10, description="Max images to send in single batch without splitting")

    class Config:
        env_file = ".env"


settings = Settings()
