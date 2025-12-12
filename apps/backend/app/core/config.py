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
    GEMINI_MODEL_NAME: str = "gemini-2.5-pro"

    class Config:
        env_file = ".env"


settings = Settings()
