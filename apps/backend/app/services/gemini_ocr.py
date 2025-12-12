from typing import List, Any
import io
import json
import os

from fastapi import UploadFile
from PIL import Image

from google import genai  # <-- SDK mới
from google.genai import types

from app.core.config import settings

SAVE_DIR = "./test/images_crop"
MODEL_NAME = getattr(settings, "GEMINI_MODEL_NAME", "gemini-2.5-flash")

# Tạo client 1 lần, dùng cả sync/async
_client = genai.Client(api_key=settings.GEMINI_API_KEY)
_aclient = _client.aio  # async client


def extract_slice_index_from_filename(filename: str) -> int | None:
    try:
        if filename.startswith("Y"):
            head = filename.split("_", 1)[0]  # "Y3"
            num_str = head[1:]               # "3"
            return int(num_str)
    except Exception:
        pass
    return None


def _clean_model_text(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```json"):
        cleaned = cleaned.removeprefix("```json").strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.removeprefix("```").strip()
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3].strip()
    return cleaned


async def process_ocr_for_files(
    files: List[UploadFile],
    system_instruction: str,
) -> dict[str, Any]:

    if not files:
        return {
            "system_instruction": system_instruction,
            "num_files": 0,
            "items": [],
            "raw_text": "",
        }
    
    # Tạo thư mục lưu ảnh nếu chưa có
    os.makedirs(SAVE_DIR, exist_ok=True)

    prompt_parts: list[Any] = []
    items_meta: list[dict[str, Any]] = []

    for idx, uploaded_file in enumerate(files, start=1):
        # 1) Đọc bytes trực tiếp từ UploadFile (FE gửi qua multipart)
        image_bytes = await uploaded_file.read()

        # Lưu ảnh vào thư mục ../../test/images_crop
        save_path = os.path.join(SAVE_DIR, uploaded_file.filename)

        try:
            with open(save_path, "wb") as f:
                f.write(image_bytes)
        except Exception as e:
            raise RuntimeError(f"Cannot save image {uploaded_file.filename}: {e}")

        try:
            pil_image = Image.open(io.BytesIO(image_bytes))
            pil_image.load()
        except Exception as e:
            raise ValueError(
                f"Could not process image '{uploaded_file.filename}': {e}"
            )

        mime_type = uploaded_file.content_type or "image/png"

        prompt_parts.append(
            types.Part.from_bytes(
                data=image_bytes,
                mime_type=mime_type,
            )
        )

        items_meta.append(
            {
                "filename": uploaded_file.filename,
                "size_bytes": len(image_bytes),
                "meta": {
                    "slice_index": extract_slice_index_from_filename(
                        uploaded_file.filename
                    ),
                    "mime_type": mime_type,
                    "order_index": idx,
                },
            }
        )

    # Gọi Gemini 1 lần bằng async client của google-genai
    try:
        response = await _aclient.models.generate_content(
            model=MODEL_NAME,
            contents=prompt_parts,
            config=types.GenerateContentConfig(
                top_p=0.95,
                thinking_config=types.ThinkingConfig(thinking_level="low"),
                system_instruction=system_instruction,
                temperature=1,
                media_resolution=types.MediaResolution.MEDIA_RESOLUTION_LOW
            ),
    )
        # pass
    except Exception as e:
        raise RuntimeError(f"Gemini API error: {e}")

    raw_text = response.text or ""
    cleaned_text = _clean_model_text(raw_text)

    return {
        "system_instruction": system_instruction,
        "num_files": len(items_meta),
        "raw_text": cleaned_text,
    }


def build_json_bytes(data: dict) -> bytes:
    return json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8")
