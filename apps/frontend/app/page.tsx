"use client";

import { useEffect, useState } from "react";
// import ImageUploader from "@/components/ImageUploader";
import PdfUploader from "@/components/PdfUploader";
import CropCanvas from "@/components/CropCanvas";
import SliceButton from "@/components/SliceButton";
import SliceResults from "@/components/SliceResults";
import ExtractPanel from "@/components/ExtractPanel";
import { UploadItem, CropRect, SliceItem } from "@/types";

export default function Page() {
    const [uploads, setUploads] = useState<UploadItem[]>([]);
    const [selectedUploadId, setSelectedUploadId] = useState<number | null>(
        null
    );
    const [cropRect, setCropRect] = useState<CropRect | null>(null);
    const [results, setResults] = useState<SliceItem[]>([]);
    const [activeStep, setActiveStep] = useState<"slice" | "extract">("slice");

    useEffect(() => {
        if (uploads.length > 0 && !selectedUploadId) {
            setSelectedUploadId(uploads[0].id);
        }
    }, [uploads, selectedUploadId]);

    const selectedUpload =
        uploads.find((u) => u.id === selectedUploadId) ?? null;

    const handleUpload = (items: UploadItem[]) => {
        setUploads(items);
        setSelectedUploadId(items[0]?.id ?? null);
        setCropRect(null);
        setResults([]);
        setActiveStep("slice");
    };

    const handleDeleteSlice = (id: string) => {
        setResults((prev) => prev.filter((it) => it.id !== id));
    };

    return (
        <div
            style={{
                minHeight: "100vh",
                background: "#e5e7eb",
                padding: 24,
                boxSizing: "border-box",
                fontFamily:
                    "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
                color: "#111827",
            }}
        >
            <div
                style={{
                    maxWidth: 1200,
                    margin: "0 auto",
                    background: "#f9fafb",
                    borderRadius: 16,
                    padding: 24,
                    boxShadow:
                        "0 10px 30px rgba(15,23,42,0.08), 0 0 0 1px rgba(148,163,184,0.25)",
                }}
            >
                {/* Header */}
                <header
                    style={{
                        marginBottom: 24,
                    }}
                >
                    <h1
                        style={{
                            fontSize: 28,
                            fontWeight: 700,
                            margin: 0,
                            letterSpacing: 0.3,
                            color: "#111827",
                        }}
                    >
                        Technical Drawing Slice & Extraction Tool
                    </h1>

                    <p
                        style={{
                            marginTop: 8,
                            marginBottom: 0,
                            fontSize: 14,
                            color: "#6b7280",
                            maxWidth: 720, // giới hạn chiều rộng đoạn text cho dễ đọc
                            lineHeight: 1.6,
                        }}
                    >
                        Giải pháp kỹ thuật giúp chuẩn hóa vùng cắt trên nhiều
                        bản vẽ dựa trên một mẫu tham chiếu, đồng thời thực hiện
                        trích xuất thông tin từ từng vùng cắt. Kết quả được xuất
                        ra dạng Markdown, phục vụ tích hợp và xử lý hậu kỳ.
                    </p>
                </header>

                {/* Upload PDF nằm dưới header, có khoảng cách rõ ràng */}
                <div style={{ marginBottom: 24 }}>
                    <PdfUploader onUpload={handleUpload} />
                </div>

                {/* Bước 1: chọn ảnh + vẽ Box A */}
                {uploads.length > 0 && (
                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "260px 1fr",
                            gap: 20,
                            alignItems: "flex-start",
                        }}
                    >
                        {/* Sidebar danh sách ảnh upload */}
                        <div
                            style={{
                                borderRadius: 12,
                                padding: 12,
                                background: "#e5e7eb",
                                border: "1px solid #d1d5db",
                                maxHeight: "70vh",
                                overflowY: "auto",
                            }}
                        >
                            <div
                                style={{
                                    fontSize: 12,
                                    fontWeight: 600,
                                    textTransform: "uppercase",
                                    letterSpacing: 0.08,
                                    color: "#374151",
                                    marginBottom: 8,
                                }}
                            >
                                Ảnh đã upload
                            </div>
                            <div
                                style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 8,
                                }}
                            >
                                {uploads.map((up) => {
                                    const isActive = up.id === selectedUploadId;
                                    return (
                                        <button
                                            key={up.id}
                                            onClick={() => {
                                                setSelectedUploadId(up.id);
                                                setCropRect(null);
                                            }}
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: 10,
                                                padding: 8,
                                                borderRadius: 10,
                                                border: isActive
                                                    ? "1px solid #2563eb"
                                                    : "1px solid #d1d5db",
                                                background: isActive
                                                    ? "#dbeafe"
                                                    : "#f9fafb",
                                                cursor: "pointer",
                                                textAlign: "left",
                                            }}
                                        >
                                            <img
                                                src={up.url}
                                                style={{
                                                    width: 56,
                                                    height: 56,
                                                    objectFit: "cover",
                                                    borderRadius: 8,
                                                    flexShrink: 0,
                                                }}
                                            />
                                            <div
                                                style={{
                                                    fontSize: 12,
                                                    color: "#111827",
                                                    overflow: "hidden",
                                                    textOverflow: "ellipsis",
                                                    whiteSpace: "nowrap",
                                                }}
                                                title={up.file.name}
                                            >
                                                {up.file.name}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Vùng crop */}
                        <div
                            style={{
                                borderRadius: 12,
                                padding: 16,
                                background: "#ffffff",
                                border: "1px solid #e5e7eb",
                            }}
                        >
                            <p
                                style={{
                                    marginTop: 0,
                                    marginBottom: 10,
                                    fontSize: 14,
                                    color: "#6b7280",
                                }}
                            >
                                Bước 1: Chọn 1 ảnh ở bên trái, sau đó vẽ Box A
                                trên bản vẽ cần cắt. Sau khi có Box A, chuyển
                                sang Bước 2 để slice tất cả ảnh.
                            </p>

                            {selectedUpload && (
                                <div style={{ width: "80%", margin: "0 auto" }}>
                                    <CropCanvas
                                        image={selectedUpload.url}
                                        cropRect={cropRect}
                                        setCropRect={setCropRect}
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Bước 2 & 3: nằm dưới vùng crop */}
                {uploads.length > 0 && (
                    <div style={{ marginTop: 32 }}>
                        {/* Thanh chọn bước (tab) */}
                        <div
                            style={{
                                display: "inline-flex",
                                gap: 12,
                                padding: 4,
                                borderRadius: 999,
                                background: "#e5e7eb",
                                border: "1px solid #d1d5db",
                                marginBottom: 16,
                            }}
                        >
                            <button
                                type="button"
                                onClick={() => setActiveStep("slice")}
                                style={{
                                    padding: "8px 16px",
                                    borderRadius: 999,
                                    border: "none",
                                    background:
                                        activeStep === "slice"
                                            ? "#2563eb"
                                            : "transparent",
                                    color:
                                        activeStep === "slice"
                                            ? "#ffffff"
                                            : "#111827",
                                    fontSize: 14,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    transition:
                                        "background 0.15s ease, color 0.15s ease",
                                }}
                            >
                                Bước 2: Slice tất cả ảnh theo Box A
                            </button>

                            <button
                                type="button"
                                onClick={() => setActiveStep("extract")}
                                style={{
                                    padding: "8px 16px",
                                    borderRadius: 999,
                                    border: "none",
                                    background:
                                        activeStep === "extract"
                                            ? "#2563eb"
                                            : "transparent",
                                    color:
                                        activeStep === "extract"
                                            ? "#ffffff"
                                            : "#111827",
                                    fontSize: 14,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                    transition:
                                        "background 0.15s ease, color 0.15s ease",
                                }}
                            >
                                Bước 3: Trích xuất thông tin
                            </button>
                        </div>

                        {/* Khu vực nội dung từng tab (card trắng tách khỏi nền page) */}
                        <div
                            style={{
                                marginTop: 8,
                                borderRadius: 12,
                                border: "1px solid #e5e7eb",
                                background: "#ffffff",
                                padding: 16,
                            }}
                        >
                            {/* BƯỚC 2 */}
                            <div
                                style={{
                                    display:
                                        activeStep === "slice"
                                            ? "block"
                                            : "none",
                                }}
                            >
                                <p
                                    style={{
                                        marginTop: 0,
                                        marginBottom: 12,
                                        fontSize: 14,
                                        color: "#6b7280",
                                    }}
                                >
                                    Sau khi vẽ Box A, dùng Bước 2 để slice tất
                                    cả ảnh. Kết quả sẽ xuất hiện bên dưới, mỗi
                                    ảnh có nút tải về và xóa.
                                </p>

                                <div style={{ marginBottom: 16 }}>
                                    <SliceButton
                                        uploads={uploads}
                                        cropRect={cropRect}
                                        onDone={setResults}
                                    />
                                </div>

                                <SliceResults
                                    list={results}
                                    onDelete={handleDeleteSlice}
                                />
                            </div>

                            {/* BƯỚC 3 */}
                            <div
                                style={{
                                    display:
                                        activeStep === "extract"
                                            ? "block"
                                            : "none",
                                }}
                            >
                                <ExtractPanel slices={results} />
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
