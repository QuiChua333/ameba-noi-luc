from typing import List, Any
import io
import json
import os
import asyncio
import random
import re

from fastapi import UploadFile
from PIL import Image

from google import genai  # <-- SDK mới
from google.genai import types

from app.core.config import settings
from app.services.image_processing import crop_and_enhance

SAVE_DIR = "./test/images_processing"
SAVE_DIR_ORIGINAL = os.path.join(SAVE_DIR, "01_original")
SAVE_DIR_CROPPED = os.path.join(SAVE_DIR, "02_cropped_enhanced")
SAVE_DIR_OPTIMIZED = os.path.join(SAVE_DIR, "03_optimized")
MODEL_NAME = getattr(settings, "GEMINI_MODEL_NAME", "gemini-2.5-pro")
BATCH_SIZE = getattr(settings, "GEMINI_BATCH_SIZE", 10)  # Process max 10 images at once
SINGLE_BATCH_THRESHOLD = getattr(settings, "GEMINI_SINGLE_BATCH_THRESHOLD", 10)  # Max images for single batch

# Constants
HEADER_LABEL = "Trục"
TABLE_NAMES = ("table1", "table2", "table3")
DEFAULT_TABLE_METADATA = [
    ("table1", "L–N"),
    ("table2", "L–Mx"),
    ("table3", "L–Qx")
]

# Tạo client 1 lần, dùng cả sync/async
_client = genai.Client(api_key=settings.GEMINI_API_KEY)
_aclient = _client.aio  # async client


async def _retry_with_backoff(func, max_retries: int = 3, base_delay: float = 1.0):
    """Retry function với exponential backoff for rate limiting"""
    for attempt in range(max_retries + 1):
        try:
            return await func()
        except Exception as e:
            error_str = str(e).lower()

            # Kiểm tra xem có phải rate limit error không
            is_rate_limit = (
                "429" in error_str or
                "resource_exhausted" in error_str or
                "quota" in error_str or
                "rate" in error_str
            )

            if not is_rate_limit or attempt == max_retries:
                # Không phải rate limit error hoặc đã hết retry
                raise e

            # Exponential backoff với jitter
            delay = base_delay * (2 ** attempt) + random.uniform(0, 1)
            print(f"Rate limit detected, retrying in {delay:.2f}s (attempt {attempt + 1}/{max_retries + 1})")
            await asyncio.sleep(delay)

    raise RuntimeError("Max retries exceeded")


def _optimize_image(image_bytes: bytes, max_width: int = 1024, max_height: int = 1024, quality: int = 85) -> bytes:
    """Tối ưu hóa ảnh để giảm token usage"""
    try:
        pil_image = Image.open(io.BytesIO(image_bytes))

        # Resize nếu ảnh quá lớn
        if pil_image.width > max_width or pil_image.height > max_height:
            pil_image.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)

        # Convert sang RGB nếu cần (để hỗ trợ JPEG compression)
        if pil_image.mode in ('RGBA', 'P'):
            pil_image = pil_image.convert('RGB')

        # Compress ảnh
        output_buffer = io.BytesIO()
        pil_image.save(output_buffer, format='JPEG', quality=quality, optimize=True)

        optimized_bytes = output_buffer.getvalue()

        # Chỉ sử dụng optimized nếu nó nhỏ hơn hoặc giảm được ít nhất 20%
        if len(optimized_bytes) < len(image_bytes) * 0.8:
            return optimized_bytes
        else:
            return image_bytes

    except Exception as e:
        print(f"Warning: Could not optimize image: {e}")
        return image_bytes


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


def _parse_markdown_tables(markdown: str) -> dict[str, list[list[str]]]:
    """Parse markdown text to extract 3 tables (L-N, L-Mx, L-Qx)"""
    tables = {"table1": [], "table2": [], "table3": []}

    # Simple table extraction: split by ## and process each section
    sections = markdown.split("##")

    for section in sections:
        # Extract table rows from section
        table_rows = []
        for line in section.split("\n"):
            line = line.strip()
            if line.startswith("|") and line.endswith("|"):
                # Skip separator lines
                if line.count("-") > 2:
                    continue
                # Parse row
                cells = [cell.strip() for cell in line.split("|")[1:-1]]
                if cells:
                    table_rows.append(cells)

        if table_rows and len(table_rows) > 0:
            # Determine which table this belongs to
            if "BẢNG 1" in section or "L–N" in section or "L-N" in section:
                tables["table1"] = table_rows
            elif "BẢNG 2" in section or "L–Mx" in section or "L-Mx" in section or "L–My" in section or "L-My" in section:
                tables["table2"] = table_rows
            elif "BẢNG 3" in section or "L–Qx" in section or "L-Qx" in section or "L–Qy" in section or "L-Qy" in section:
                tables["table3"] = table_rows

    return tables


def _merge_markdown_tables(
    all_results: list[str],
    table_metadata: list[tuple[str, str]] | None = None,
) -> str:
    """
    Merge 3 markdown tables from multiple batch results.
    Strategy: First-match - if (Y,X) exists in multiple batches, use value from first batch.
    """
    if not all_results:
        return ""

    if len(all_results) == 1:
        # Single batch, return as-is
        return all_results[0]

    # Dictionary to store merged tables: {table_name: {row_header: {col_header: value}}}
    merged_tables = {
        "table1": {},
        "table2": {},
        "table3": {}
    }

    all_x_labels = set()
    all_y_labels = set()

    # Process each batch result
    for batch_idx, batch_result in enumerate(all_results):
        tables = _parse_markdown_tables(batch_result)

        for table_name in TABLE_NAMES:
            table_rows = tables[table_name]
            if not table_rows or len(table_rows) < 2:
                continue

            # Header row is first row (X-labels)
            header_row = table_rows[0]

            # Process data rows (Y-labels first column, values in other columns)
            for row_idx in range(1, len(table_rows)):
                row = table_rows[row_idx]
                if not row:
                    continue

                y_label = row[0]  # First column is Y-label
                if not y_label or y_label == HEADER_LABEL:
                    continue

                all_y_labels.add(y_label)

                # Create row dict if not exists (first-match strategy)
                if y_label not in merged_tables[table_name]:
                    merged_tables[table_name][y_label] = {}

                # Process each X-column
                for col_idx in range(1, len(header_row)):
                    x_label = header_row[col_idx]
                    if x_label and x_label != HEADER_LABEL:
                        all_x_labels.add(x_label)
                        value = row[col_idx] if col_idx < len(row) else "null"

                        # First-match: only set if not already set
                        if x_label not in merged_tables[table_name][y_label]:
                            merged_tables[table_name][y_label][x_label] = value

    if not all_x_labels or not all_y_labels:
        return all_results[0]  # Fallback if parsing failed

    # Sort labels naturally (X1, X2, X3a, X3-1, X7b, X10)
    def natural_sort_key(label: str):
        # Split into numeric and non-numeric parts
        parts = []
        for match in re.finditer(r'(\d+|[a-zA-Z-_]+)', label):
            part = match.group()
            if part.isdigit():
                parts.append((0, int(part)))  # Sort numbers numerically
            else:
                parts.append((1, part))  # Sort strings lexicographically
        return parts

    sorted_x_labels = sorted(all_x_labels, key=natural_sort_key)
    sorted_y_labels = sorted(all_y_labels, key=natural_sort_key)

    # Build markdown output
    output = []

    resolved_table_metadata = table_metadata or DEFAULT_TABLE_METADATA

    for table_idx, (table_name, table_type) in enumerate(resolved_table_metadata, 1):
        output.append(f"## BẢNG {table_idx} — {table_type}\n")

        # Header row
        header = [HEADER_LABEL] + sorted_x_labels
        output.append("| " + " | ".join(header) + " |")
        output.append("| " + " | ".join(["---"] * len(header)) + " |")

        # Data rows
        table_data = merged_tables[table_name]
        for y_label in sorted_y_labels:
            row_values = [f"**{y_label}**"]
            for x_label in sorted_x_labels:
                value = table_data.get(y_label, {}).get(x_label, "null")
                row_values.append(value)
            output.append("| " + " | ".join(row_values) + " |")

        output.append("")  # Empty line between tables

    return "\n".join(output)


async def _process_batch(
    batch_parts: list[Any],
    system_instruction: str,
    batch_number: int
) -> str:
    """Xử lý một batch images"""
    print(f"Processing batch {batch_number} with {len(batch_parts)} images...")

    async def _call_gemini_batch():
        return await _aclient.models.generate_content(
            model=MODEL_NAME,
            contents=batch_parts,
            config=types.GenerateContentConfig(
                top_p=0.95,
                system_instruction=system_instruction,
                temperature=1,
                media_resolution=types.MediaResolution.MEDIA_RESOLUTION_LOW
            ),
        )

    try:
        response = await _retry_with_backoff(_call_gemini_batch, max_retries=3, base_delay=1.0)
        return response.text or ""
    except Exception as e:
        error_str = str(e).lower()

        # Cung cấp thông báo lỗi cụ thể cho rate limiting
        if "429" in error_str or "resource_exhausted" in error_str or "quota" in error_str:
            if "free_tier" in error_str:
                raise RuntimeError(
                    f"Gemini API free tier quota exceeded for batch {batch_number}. "
                    f"Please wait a moment and try again, or consider upgrading to a paid plan. "
                    f"Original error: {e}"
                )
            else:
                raise RuntimeError(
                    f"Gemini API rate limit exceeded for batch {batch_number}. Please try again in a few moments. "
                    f"Original error: {e}"
                )
        else:
            raise RuntimeError(f"Gemini API error for batch {batch_number}: {e}")


async def process_ocr_for_files(
    files: List[UploadFile],
    system_instruction: str,
    table_metadata: list[tuple[str, str]] | None = None,
) -> dict[str, Any]:

    if not files:
        return {
            "system_instruction": system_instruction,
            "num_files": 0,
            "items": [],
            "raw_text": "",
        }
    
    # Tạo thư mục lưu ảnh nếu chưa có
    os.makedirs(SAVE_DIR_ORIGINAL, exist_ok=True)
    os.makedirs(SAVE_DIR_CROPPED, exist_ok=True)
    os.makedirs(SAVE_DIR_OPTIMIZED, exist_ok=True)

    prompt_parts: list[Any] = []
    items_meta: list[dict[str, Any]] = []

    for idx, uploaded_file in enumerate(files, start=1):
        # 1) Đọc bytes trực tiếp từ UploadFile (FE gửi qua multipart)
        image_bytes = await uploaded_file.read()

        # 2) Cắt khoảng trắng dư thừa + enhance cho OCR
        processed_bytes = crop_and_enhance(image_bytes)

        # 3) Tối ưu hóa ảnh để giảm token usage
        optimized_bytes = _optimize_image(processed_bytes)

        # Lưu ảnh tại các stage xử lý để kiểm tra
        try:
            # Stage 1: Original
            original_path = os.path.join(SAVE_DIR_ORIGINAL, uploaded_file.filename)
            with open(original_path, "wb") as f:
                f.write(image_bytes)

            # Stage 2: Cropped + Enhanced
            processed_path = os.path.join(SAVE_DIR_CROPPED, uploaded_file.filename)
            with open(processed_path, "wb") as f:
                f.write(processed_bytes)

            # Stage 3: Optimized
            optimized_path = os.path.join(SAVE_DIR_OPTIMIZED, uploaded_file.filename)
            with open(optimized_path, "wb") as f:
                f.write(optimized_bytes)
        except Exception as e:
            raise RuntimeError(f"Cannot save image {uploaded_file.filename}: {e}")

        try:
            pil_image = Image.open(io.BytesIO(optimized_bytes))
            pil_image.load()
        except Exception as e:
            raise ValueError(
                f"Could not process image '{uploaded_file.filename}': {e}"
            )

        mime_type = uploaded_file.content_type or "image/jpeg"  # Thay đổi default thành jpeg

        prompt_parts.append(
            types.Part.from_bytes(
                data=optimized_bytes,  # Sử dụng optimized bytes
                mime_type=mime_type,
            )
        )

        items_meta.append(
            {
                "filename": uploaded_file.filename,
                "original_size_bytes": len(image_bytes),
                "cropped_enhanced_size_bytes": len(processed_bytes),
                "optimized_size_bytes": len(optimized_bytes),
                "compression_ratio": round(len(optimized_bytes) / len(image_bytes) * 100, 1),
                "meta": {
                    "slice_index": extract_slice_index_from_filename(
                        uploaded_file.filename
                    ),
                    "mime_type": mime_type,
                    "order_index": idx,
                    "optimized": len(optimized_bytes) < len(image_bytes),
                    "cropped": len(processed_bytes) < len(image_bytes),
                },
            }
        )

    # Process theo batch để tránh vượt quota
    # Tuy nhiên, nếu số ảnh ít (<= threshold), gửi 1 lần để tránh split kết quả markdown
    all_results = []

    if len(prompt_parts) <= SINGLE_BATCH_THRESHOLD:
        # Gửi tất cả cùng lúc nếu <= threshold
        print(f"Processing all {len(prompt_parts)} images in single batch (below threshold of {SINGLE_BATCH_THRESHOLD})")
        batch_result = await _process_batch(prompt_parts, system_instruction, 1)
        all_results.append(batch_result)
        total_batches = 1
    else:
        # Chia thành batches nếu > threshold
        total_batches = (len(prompt_parts) + BATCH_SIZE - 1) // BATCH_SIZE
        print(f"Processing {len(prompt_parts)} images in {total_batches} batches (batch size: {BATCH_SIZE})")

        for batch_num in range(total_batches):
            start_idx = batch_num * BATCH_SIZE
            end_idx = min((batch_num + 1) * BATCH_SIZE, len(prompt_parts))
            batch_parts = prompt_parts[start_idx:end_idx]

            batch_result = await _process_batch(batch_parts, system_instruction, batch_num + 1)
            all_results.append(batch_result)

            # Thêm delay giữa các batches để tránh rate limit
            if batch_num < total_batches - 1:  # Không delay sau batch cuối
                await asyncio.sleep(0.5)

    # Merge results from all batches
    if total_batches == 1:
        # Single batch: return as-is
        combined_text = _clean_model_text(all_results[0])
    else:
        # Multiple batches: clean then merge tables
        print(f"Merging results from {total_batches} batches...")
        cleaned_results = [_clean_model_text(result) for result in all_results]
        combined_text = _merge_markdown_tables(cleaned_results, table_metadata=table_metadata)

    cleaned_text = combined_text

    # Print summary of image processing
    print(f"\n{'='*70}")
    print(f"IMAGE PROCESSING SUMMARY")
    print(f"{'='*70}")
    print(f"Total images processed: {len(items_meta)}")
    total_original = sum(item['original_size_bytes'] for item in items_meta)
    total_optimized = sum(item['optimized_size_bytes'] for item in items_meta)
    print(f"Total size - Original: {total_original:,} bytes")
    print(f"Total size - Optimized: {total_optimized:,} bytes")
    print(f"Overall compression: {round(total_optimized / total_original * 100, 1)}%")
    print(f"\nImages saved to: {SAVE_DIR}")
    print(f"  - {SAVE_DIR_ORIGINAL} (original images)")
    print(f"  - {SAVE_DIR_CROPPED} (cropped + enhanced)")
    print(f"  - {SAVE_DIR_OPTIMIZED} (optimized for API)")
    print(f"{'='*70}\n")

    return {
        "system_instruction": system_instruction,
        "num_files": len(items_meta),
        "num_batches": total_batches,
        "items": items_meta,
        "raw_text": cleaned_text,
    }


def build_json_bytes(data: dict) -> bytes:
    return json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8")
