from typing import List

from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import Response

from app.core.config import settings
from app.services.gemini_ocr import process_ocr_for_files, build_json_bytes
from app.services.prompt_builder import (
    parse_prompt_config,
    build_prompt_from_case,
    build_table_metadata_from_config,
)

router = APIRouter()


@router.post("/ocr-gemini")
async def ocr_gemini_endpoint(
    prompt: str = Form(""),                          # FE gửi JSON string
    label_hint: str = Form("", alias="labelHint"),   # vẫn dùng nếu muốn
    files: List[UploadFile] = File(...),
):
    if not files:
        raise HTTPException(status_code=400, detail="No files uploaded")

    # Nếu prompt là JSON (mới: N/Qx|Qy/Mx|My, cũ: V/H/R) -> build theo template
    system_instruction: str
    table_metadata: list[tuple[str, str]] | None = None

    prompt_raw = prompt.strip()

    if prompt_raw:
        try:
            prompt_cfg = parse_prompt_config(prompt_raw)
            system_instruction = build_prompt_from_case(prompt_cfg)
            table_metadata = build_table_metadata_from_config(prompt_cfg)
            
        except Exception as exc:
                raise HTTPException(status_code=500, detail=str(exc))
    else:
        system_instruction = settings.DEFAULT_SYSTEM_INSTRUCTION

    try:

        result_json = await process_ocr_for_files(
            files=files,
            system_instruction=system_instruction,
            table_metadata=table_metadata,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

    json_bytes = build_json_bytes(result_json)
    filename = "ocr_result.json"

    headers = {
        "x-filename": filename,
        "Content-Disposition": f'attachment; filename="{filename}"',
    }

    return Response(
        content=json_bytes,
        media_type="application/json",
        headers=headers,
    )
