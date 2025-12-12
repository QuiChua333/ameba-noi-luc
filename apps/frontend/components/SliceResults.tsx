"use client";
import React, { useState } from "react";
import { SliceItem } from "@/types";

export default function SliceResults({
  list,
  onDelete,
}: {
  list: SliceItem[];
  onDelete: (id: string) => void;
}) {
  const [preview, setPreview] = useState<SliceItem | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  if (!list.length) return null;

  const openPreview = (item: SliceItem, index: number) => {
    setPreview(item);
    setPreviewIndex(index);
  };

  const closePreview = () => {
    setPreview(null);
    setPreviewIndex(null);
  };

  const goPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (previewIndex === null || !list.length) return;
    const nextIndex = (previewIndex - 1 + list.length) % list.length;
    setPreview(list[nextIndex]);
    setPreviewIndex(nextIndex);
  };

  const goNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (previewIndex === null || !list.length) return;
    const nextIndex = (previewIndex + 1) % list.length;
    setPreview(list[nextIndex]);
    setPreviewIndex(nextIndex);
  };

  return (
    <div>
      <h2 style={{ marginTop: 0, marginBottom: 12 }}> Kết quả slice</h2>
      <div
        style={{
          display: "grid",
          gap: 16,
          gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
        }}
      >
        {list.map((it, idx) => (
          <div
            key={it.id}
            style={{
              borderRadius: 12,
              border: "1px solid #e5e7eb",
              padding: 10,
              background: "#ffffff",
            }}
          >
            <div
              style={{
                fontSize: 12,
                marginBottom: 6,
                color: "#6b7280",
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <span
                style={{
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
                title={it.originalName}
              >
                {it.originalName}
              </span>
              <span>Y{it.index}</span>
            </div>

            <div
              style={{
                borderRadius: 8,
                overflow: "hidden",
                marginBottom: 8,
                background: "#f9fafb",
              }}
            >
              <img
                src={it.src}
                style={{
                  width: "100%",
                  display: "block",
                  cursor: "zoom-in", // gợi ý có thể phóng lớn
                }}
                loading="lazy"
                onDoubleClick={() => openPreview(it, idx)} // nhấp đúp để xem lớn
              />
            </div>

            {/* hàng nút bên dưới: download (trái) + delete (phải) */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              {/* nút download – dời sang vị trí bên trái (chỗ icon xem lớn cũ) */}
              <a
                href={it.src}
                download={`Y${it.index}_${it.originalName}`}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  border: "1px solid #2563eb",
                  background: "#2563eb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                title="Tải ảnh"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
              </a>

              {/* nút xóa – giữ vị trí bên phải như cũ */}
              <button
                type="button"
                onClick={() => onDelete(it.id)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  border: "1px solid #fca5a5",
                  background: "#fee2e2",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                title="Xóa"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#b91c1c"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
              </button>
            </div>
          </div>
        ))}
      </div>

      {preview && (
        <div
          onClick={closePreview}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "60vw",
              maxWidth: 900,
              maxHeight: "80vh",
              background: "#ffffff",
              borderRadius: 16,
              padding: 20,
              border: "1px solid #e5e7eb",
              boxShadow: "0 20px 45px rgba(0,0,0,0.25)",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* header modal */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10,
                gap: 10,
              }}
            >
              <button
                onClick={goPrev}
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  border: "1px solid #e5e7eb",
                  background: "#f9fafb",
                  color: "#111827",
                  cursor: "pointer",
                  fontSize: 12,
                }}
              >
                ‹ Trước
              </button>

              <div
                style={{
                  fontSize: 13,
                  color: "#111827",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  flex: 1,
                  textAlign: "center",
                }}
                title={preview.originalName}
              >
                {preview.originalName} – Y{preview.index}
              </div>

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={goNext}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 999,
                    border: "1px solid #e5e7eb",
                    background: "#f9fafb",
                    color: "#111827",
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  Sau ›
                </button>

                <button
                  onClick={closePreview}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 999,
                    border: "1px solid #e5e7eb",
                    background: "#f9fafb",
                    color: "#111827",
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  Đóng
                </button>
              </div>
            </div>

            {/* vùng ảnh trong modal */}
            <div
              style={{
                flex: 1,
                maxHeight: "70vh",
                overflow: "auto",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  background: "#f3f4f6",
                  borderRadius: 12,
                  padding: 12,
                  border: "1px solid #e5e7eb",
                }}
              >
                <img
                  src={preview.src}
                  style={{
                    maxWidth: "100%",
                    height: "auto",
                    display: "block",
                    margin: "0 auto",
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
