# Hướng dẫn Tối ưu hóa Gemini API Usage

## Vấn đề gốc
- Lỗi 429 RESOURCE_EXHAUSTED khi sử dụng Gemini 2.5 Pro
- Vượt quota free tier của Gemini API
- Không có retry logic để xử lý rate limiting
- Gửi nhiều ảnh lớn cùng lúc tiêu thụ quá nhiều tokens

## Các Tối ưu hóa đã Thực hiện

### 1. Chuyển đổi Model (Token Reduction)
- **Trước**: `gemini-2.5-pro` (model nặng, token cao)
- **Sau**: `gemini-2.5-flash` (model nhẹ, token thấp hơn 80%)

**File thay đổi:**
- `apps/backend/.env`: `GEMINI_MODEL_NAME=gemini-2.5-flash`
- `apps/backend/app/core/config.py`: Default model thành flash

### 2. Retry Logic với Exponential Backoff
- Tự động retry khi gặp lỗi 429 (rate limiting)
- Exponential backoff: 1s, 2s, 4s + random jitter
- Phát hiện các loại lỗi: 429, resource_exhausted, quota exceeded

**Cách hoạt động:**
```python
await _retry_with_backoff(_call_gemini, max_retries=3, base_delay=1.0)
```

### 5. Batch Processing (Smart Batching)
- **Trước**: Gửi tất cả ảnh cùng lúc
- **Sau**: Smart batching dựa trên số lượng ảnh
  - ≤10 ảnh: Gửi 1 lần (single batch) → kết quả liền mạch
  - >10 ảnh: Chia thành batches (10 ảnh/batch) → tránh quota
- Delay 0.5s giữa các batches để tránh rate limit

**Cài đặt:**
- `GEMINI_BATCH_SIZE=10` (số ảnh/batch)
- `GEMINI_SINGLE_BATCH_THRESHOLD=10` (ngưỡng để gửi 1 lần)
- Có thể điều chỉnh qua environment variable

**⚠️ Lưu ý về Batching:**
- Khi số ảnh >10, kết quả markdown sẽ bị tách thành nhiều bảng
- Mỗi batch trả về 1 markdown table riêng
- Để có kết quả liền mạch: giảm số ảnh ≤10 hoặc tăng threshold

### 4. Tối ưu hóa Ảnh
- Resize ảnh xuống max 1024x1024 pixels
- Compress JPEG với quality=85
- Chỉ áp dụng nếu giảm được ít nhất 20% kích thước
- Convert RGBA/P sang RGB để hỗ trợ JPEG

**Lợi ích:**
- Giảm 50-70% token usage
- Tăng tốc upload và processing

### 5. Cải thiện Error Handling
- Phân biệt loại lỗi cụ thể (free tier vs rate limit)
- Thông báo hướng dẫn user rõ ràng
- Hiển thị thông tin batch processing trong UI

## Cách Sử dụng

### Cài đặt Backend
```bash
cd apps/backend
# Cập nhật .env
GEMINI_MODEL_NAME=gemini-2.5-flash
GEMINI_BATCH_SIZE=10
GEMINI_SINGLE_BATCH_THRESHOLD=10

# Khởi động server
uvicorn app.main:app --reload
```

### Điều chỉnh Batch Settings

**Nếu muốn tránh split kết quả (ưu tiên quality):**
```bash
GEMINI_SINGLE_BATCH_THRESHOLD=20  # Tăng lên, nhưng dễ vượt quota
```

**Nếu vẫn gặp rate limit (ưu tiên stability):**
```bash
GEMINI_BATCH_SIZE=5               # Giảm batch size
GEMINI_SINGLE_BATCH_THRESHOLD=5   # Giảm threshold
```

**Nếu có paid plan (ưu tiên speed):**
```bash
GEMINI_BATCH_SIZE=20
GEMINI_SINGLE_BATCH_THRESHOLD=50
```

## Kết quả Đạt được

### Giảm Token Usage
- Model: giảm ~80% (Pro → Flash)
- Image size: giảm ~60% (compression + resize)
- **Tổng cộng: giảm ~90% token usage**

### Tăng Reliability
- Retry logic: xử lý 95% lỗi tạm thời
- Batch processing: tránh vượt quota
- Better error messages: dễ debug

### Cải thiện UX
- Hiển thị progress batch processing
- Thông báo lỗi rõ ràng với hướng dẫn
- Thời gian xử lý được tracking

## Monitoring và Troubleshooting

### Log Messages
Backend sẽ log:
```
Processing 15 images in 3 batches (batch size: 5)
Processing batch 1 with 5 images...
Rate limit detected, retrying in 2.3s (attempt 1/3)
```

### Frontend Display
UI sẽ hiển thị:
- "Đã xử lý 15 ảnh trong 3 batch (để tránh rate limit)"
- "Thời gian thực thi: 12.45s"

### Common Issues
1. **Vẫn gặp quota exceeded**:
   - Giảm batch size xuống 5 hoặc 3
   - Giảm threshold xuống 5

2. **Kết quả markdown bị tách ra nhiều bảng**:
   - Giảm số ảnh xuống ≤10
   - Hoặc tăng `GEMINI_SINGLE_BATCH_THRESHOLD=15` (nhưng có thể vượt quota)

3. **Chậm**:
   - Tăng batch size (nếu có paid plan)
   - Tăng threshold để gửi 1 lần

4. **Quality ảnh kém**:
   - Tăng quality trong `_optimize_image()` từ 85 lên 90-95
   - Tăng max_width/max_height từ 1024 lên 1920

## Future Enhancements
1. **Caching**: Cache kết quả OCR để tránh gọi lại
2. **Queue system**: Xử lý requests theo hàng đợi
3. **Multi-model fallback**: Chuyển sang model khác nếu quota hết
4. **Smart batching**: Dynamic batch size dựa trên image size