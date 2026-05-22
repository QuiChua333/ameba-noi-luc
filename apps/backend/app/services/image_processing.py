"""Image preprocessing: crop whitespace, enhance content for OCR"""

import io
from dataclasses import dataclass

import numpy as np
from PIL import Image, ImageEnhance, ImageOps


@dataclass
class WhiteBandRemovalConfig:
    """Configuration for white band removal and stitching."""
    white_threshold: int = 230  # Giảm từ 245 → bảo vệ chi tiết nhỏ (dấu thập phân)
    min_nonwhite_pixels_per_row: int = 2  # Giảm từ 5 → phát hiện dấu/ký tự nhỏ
    min_block_height: int = 5  # Giảm từ 10 → cho phép block nhỏ (ký tự đơn)
    padding: int = 3  # Giảm từ 5 → tránh thêm quá nhiều blank space
    gap: int = 8  # Giảm từ 10 → gap tự nhiên hơn


def _get_content_bbox(image: Image.Image, threshold: int = 220) -> tuple[int, int, int, int] | None:
    """
    Detect bounding box of non-white content in image.
    Uses row/column scanning to find actual content boundaries.

    Args:
    - image: PIL Image (RGB or RGBA)
    - threshold: pixel value below which is considered "content" (0-255). Lower threshold preserves small details.

    Returns: (left, top, right, bottom) or None if image is all white
    """
    # Convert to RGB if needed
    if image.mode != 'RGB':
        image = image.convert('RGB')

    # Convert to grayscale for easier analysis
    img_gray = image.convert('L')
    pixels = img_gray.load()

    width, height = image.size

    # Find top: scan from top to find first row with content
    top = None
    for y in range(height):
        if any(pixels[x, y] < threshold for x in range(width)):
            top = y
            break

    if top is None:
        return None  # Image is all white

    # Find bottom: scan from bottom to find last row with content
    bottom = None
    for y in range(height - 1, -1, -1):
        if any(pixels[x, y] < threshold for x in range(width)):
            bottom = y
            break

    # Find left: scan from left to find first column with content
    left = None
    for x in range(width):
        if any(pixels[x, y] < threshold for y in range(height)):
            left = x
            break

    # Find right: scan from right to find last column with content
    right = None
    for x in range(width - 1, -1, -1):
        if any(pixels[x, y] < threshold for y in range(height)):
            right = x
            break

    if left is None or right is None or top is None or bottom is None:
        return None

    return (left, top, right + 1, bottom + 1)  # +1 for right/bottom to include the pixel


def remove_white_bands_and_stitch(
    image_bytes: bytes,
    config: WhiteBandRemovalConfig | None = None
) -> bytes:
    """
    Remove internal white gaps (VERTICALLY ONLY) between content blocks and stitch them back together.

    Preserves the original image width and X-axis coordinates. No horizontal cropping or centering.

    Workflow:
    1. Detect horizontal content blocks (rows with non-white pixels)
    2. Remove vertical white gaps between blocks
    3. Stitch blocks vertically with gap space between them
    4. Keep original width - no left/right cropping
    5. No horizontal centering

    Args:
    - image_bytes: Raw image bytes
    - config: WhiteBandRemovalConfig object (uses defaults if None)

    Returns: Stitched image bytes (PNG format)
    """
    config = config or WhiteBandRemovalConfig()

    try:
        image = Image.open(io.BytesIO(image_bytes))

        # Convert directly to grayscale
        if image.mode != 'L':
            image = image.convert('L')

        img_array = np.array(image)
        h, w = img_array.shape

        # Find non-white pixels
        nonwhite_mask = img_array < config.white_threshold
        row_nonwhite_count = np.sum(nonwhite_mask, axis=1)

        # Identify rows with content
        content_rows = row_nonwhite_count >= config.min_nonwhite_pixels_per_row

        # Find consecutive content blocks
        blocks = []
        in_block = False
        start = 0

        for y, has_content in enumerate(content_rows):
            if has_content and not in_block:
                start = y
                in_block = True
            elif not has_content and in_block:
                end = y - 1
                if end - start + 1 >= config.min_block_height:
                    blocks.append((start, end))
                in_block = False

        if in_block:
            end = h - 1
            if end - start + 1 >= config.min_block_height:
                blocks.append((start, end))

        if not blocks:
            # No content blocks found, return original
            return image_bytes

        # Crop blocks vertically only (keep original width)
        cropped_blocks = []

        for y1, y2 in blocks:
            # Add vertical padding only (top/bottom)
            top = max(0, y1 - config.padding)
            bottom = min(h, y2 + config.padding + 1)

            # Take full width, only crop vertically
            block = img_array[top:bottom, :]  # Keep all columns [row, ALL_columns]
            cropped_blocks.append(block)

        # Calculate stitched image dimensions
        # Width stays same as original input, only height changes
        stitched_width = w  # Keep original width
        total_height = sum(block.shape[0] for block in cropped_blocks) + config.gap * (len(cropped_blocks) - 1)

        # Create white canvas (grayscale)
        stitched_array = np.full((total_height, stitched_width), 255, dtype=np.uint8)

        # Place blocks on canvas (NO CENTERING - place blocks as-is from left)
        current_y = 0
        for block in cropped_blocks:
            bh, bw = block.shape[:2]
            # Place from left (column 0), no horizontal centering or adjustment
            # bw should equal stitched_width since we keep all columns
            stitched_array[current_y:current_y + bh, 0:bw] = block
            current_y += bh + config.gap

        # Convert grayscale to RGB and save
        stitched_rgb = np.stack([stitched_array] * 3, axis=2)
        stitched_image = Image.fromarray(stitched_rgb, mode='RGB')
        output = io.BytesIO()
        stitched_image.save(output, format='PNG')
        return output.getvalue()

    except Exception as e:
        print(f"Warning: Could not remove white bands: {e}")
        return image_bytes


def crop_whitespace(image_bytes: bytes, margin_percent: float = 2.0) -> bytes:
    """
    Crop excess whitespace from image while preserving content.

    Args:
    - image_bytes: Raw image bytes
    - margin_percent: Keep this % margin around content (e.g., 2.0 = 2% margin)

    Returns: Cropped image bytes (PNG format)
    """
    try:
        image = Image.open(io.BytesIO(image_bytes))

        # Detect content bbox
        bbox = _get_content_bbox(image)
        if bbox is None:
            # Image is all white, return original
            return image_bytes

        left, top, right, bottom = bbox
        width = image.width
        height = image.height

        # Add margin around content
        margin_h = int(height * margin_percent / 100)
        margin_w = int(width * margin_percent / 100)

        left = max(0, left - margin_w)
        top = max(0, top - margin_h)
        right = min(width, right + margin_w)
        bottom = min(height, bottom + margin_h)

        # Crop
        cropped = image.crop((left, top, right, bottom))

        # Save to bytes
        output = io.BytesIO()
        cropped.save(output, format='PNG')
        return output.getvalue()

    except Exception as e:
        print(f"Warning: Could not crop whitespace: {e}")
        return image_bytes


def enhance_for_ocr(image_bytes: bytes, contrast: float = 1.15, brightness: float = 1.05) -> bytes:
    """
    Enhance image for better OCR: increase contrast and brightness (conservative values).

    Args:
    - image_bytes: Raw image bytes
    - contrast: Contrast factor (1.0 = no change, 1.15 = moderate enhancement)
    - brightness: Brightness factor (1.0 = no change, 1.05 = slight enhancement)

    Returns: Enhanced image bytes (grayscale PNG)
    """
    try:
        image = Image.open(io.BytesIO(image_bytes))

        # Increase contrast slightly (less aggressive to preserve small details like decimal points)
        enhancer = ImageEnhance.Contrast(image)
        image = enhancer.enhance(contrast)

        # Increase brightness slightly
        enhancer = ImageEnhance.Brightness(image)
        image = enhancer.enhance(brightness)

        # Convert to grayscale for cleaner OCR
        if image.mode != 'L':
            image = image.convert('L')

        # Save
        output = io.BytesIO()
        image.save(output, format='PNG')
        return output.getvalue()

    except Exception as e:
        print(f"Warning: Could not enhance image: {e}")
        return image_bytes


def crop_and_enhance(image_bytes: bytes) -> bytes:
    """
    Full pipeline: remove white gaps + enhance for OCR.

    Pipeline:
    1. Remove internal white gaps and stitch content blocks (using default config)
    2. Crop outer whitespace (keep 2% margin)
    3. Enhance contrast and brightness (conservative values to preserve small details)
    4. Convert to grayscale

    Returns: Processed image bytes (PNG format)
    """
    # Step 1: Remove internal white bands and stitch blocks (uses WhiteBandRemovalConfig defaults)
    stitched = remove_white_bands_and_stitch(image_bytes)

    # Step 2: Crop outer whitespace
    cropped = crop_whitespace(stitched, margin_percent=2.0)

    # Step 3: Enhance for OCR (conservative: contrast=1.15, brightness=1.05)
    enhanced = enhance_for_ocr(cropped, contrast=1.15, brightness=1.05)

    return enhanced

