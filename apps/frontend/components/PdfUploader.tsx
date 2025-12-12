"use client";

import React, { useState } from "react";
import { UploadItem } from "@/types";
import { getPdfNumPages, pdfToUploadItems } from "@/utils/pdfToImages";

type PdfInfo = {
  file: File;
  numPages: number;
};

const RANGE_MODE_THRESHOLD = 20; // ❗ PDF > 20 trang thì dùng input range

function parsePageRanges(input: string, maxPage: number): number[] {
  const set = new Set<number>();

  input
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((token) => {
      const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
      if (rangeMatch) {
        let start = parseInt(rangeMatch[1], 10);
        let end = parseInt(rangeMatch[2], 10);
        if (isNaN(start) || isNaN(end)) return;
        if (start > end) [start, end] = [end, start];
        start = Math.max(1, start);
        end = Math.min(maxPage, end);
        for (let p = start; p <= end; p++) set.add(p);
        return;
      }

      const num = parseInt(token, 10);
      if (!isNaN(num) && num >= 1 && num <= maxPage) {
        set.add(num);
      }
    });

  return Array.from(set).sort((a, b) => a - b);
}

export default function PdfUploader({
  onUpload,
}: {
  onUpload: (items: UploadItem[]) => void;
}) {
  const [pdfInfo, setPdfInfo] = useState<PdfInfo | null>(null);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [rangeInput, setRangeInput] = useState<string>("");
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const useRangeMode =
    pdfInfo && pdfInfo.numPages > RANGE_MODE_THRESHOLD;

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setLoadingPdf(true);
    setPdfInfo(null);
    setSelectedPages([]);
    setRangeInput("");

    try {
      const numPages = await getPdfNumPages(file);
      setPdfInfo({ file, numPages });

      if (numPages > RANGE_MODE_THRESHOLD) {
        // gợi ý mặc định 1-10
        const defaultRange = "1-10";
        setRangeInput(defaultRange);
        setSelectedPages(parsePageRanges(defaultRange, numPages));
      }
    } catch (err: any) {
      console.error(err);
      setError("Không đọc được file PDF.");
    } finally {
      setLoadingPdf(false);
    }
  };

  const togglePage = (page: number) => {
    setSelectedPages((prev) =>
      prev.includes(page)
        ? prev.filter((p) => p !== page)
        : [...prev, page].sort((a, b) => a - b)
    );
  };

  const handleSelectAll = () => {
    if (!pdfInfo) return;
    const allPages = Array.from(
      { length: pdfInfo.numPages },
      (_, i) => i + 1
    );
    setSelectedPages(allPages);
    if (useRangeMode) {
      setRangeInput(`1-${pdfInfo.numPages}`);
    }
  };

  const handleClearAll = () => {
    setSelectedPages([]);
    if (useRangeMode) setRangeInput("");
  };

  const handleRangeChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!pdfInfo) return;
    const value = e.target.value;
    setRangeInput(value);
    const pages = parsePageRanges(value, pdfInfo.numPages);
    setSelectedPages(pages);
  };

  const handleConvert = async () => {
    if (!pdfInfo || !selectedPages.length || converting) return;

    setConverting(true);
    setError(null);

    try {
      const result = await pdfToUploadItems(pdfInfo.file, selectedPages);
      onUpload(result);
    } catch (err: any) {
      console.error(err);
      setError("Có lỗi khi convert PDF sang ảnh.");
    } finally {
      setConverting(false);
    }
  };

  const selectedCount = selectedPages.length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {/* nút chọn PDF */}
      <label
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          padding: "10px 18px",
          borderRadius: 999,
          border: "1px solid #2563eb",
          background: "#eef2ff",
          color: "#111827",
          fontSize: 14,
          fontWeight: 600,
          cursor: "pointer",
          boxShadow: "0 4px 10px rgba(37,99,235,0.2)",
        }}
      >
        <span>Upload PDF</span>
        <span style={{ fontSize: 11, color: "#4b5563" }}>(một file)</span>
        <input
          type="file"
          accept="application/pdf"
          onChange={handleFileChange}
          style={{ display: "none" }}
        />
      </label>

      {loadingPdf && (
        <div style={{ fontSize: 13, color: "#6b7280" }}>
          Đang đọc file PDF...
        </div>
      )}

      {pdfInfo && (
        <div
          style={{
            borderRadius: 12,
            border: "1px solid #d1d5db",
            background: "#f9fafb",
            padding: 10,
            fontSize: 13,
            color: "#374151",
          }}
        >
          <div
            style={{
              marginBottom: 6,
              fontWeight: 600,
            }}
          >
            {pdfInfo.file.name} – {pdfInfo.numPages} trang
          </div>

          {/* Thanh thao tác chung */}
          <div
            style={{
              display: "flex",
              gap: 8,
              marginBottom: 8,
              fontSize: 12,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <button
              type="button"
              onClick={handleSelectAll}
              style={{
                padding: "4px 10px",
                borderRadius: 999,
                border: "1px solid #2563eb",
                background: "#dbeafe",
                color: "#1d4ed8",
                cursor: "pointer",
              }}
            >
              Chọn tất cả
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              style={{
                padding: "4px 10px",
                borderRadius: 999,
                border: "1px solid #d1d5db",
                background: "#ffffff",
                color: "#4b5563",
                cursor: "pointer",
              }}
            >
              Bỏ chọn tất cả
            </button>
            <span style={{ color: "#6b7280" }}>
              Đang chọn: <strong>{selectedCount}</strong> trang
            </span>
          </div>

          {/* KHỐI CHỌN TRANG – cùng style & minHeight cho cả 2 mode */}
          <div
            style={{
              borderRadius: 10,
              background: "#ffffff",
              border: "1px solid #e5e7eb",
              padding: 8,
              minHeight: 96, // ❗ đảm bảo 2 mode nhìn “dài” tương đương
            }}
          >
            {useRangeMode ? (
              // ============ MODE RANGE (PDF > 20 trang) ============
              <div style={{ marginBottom: 4 }}>
                <div
                  style={{
                    fontSize: 12,
                    color: "#6b7280",
                    marginBottom: 4,
                  }}
                >
                  PDF có nhiều trang ({pdfInfo.numPages}). Nhập khoảng
                  trang cần convert, ví dụ:{" "}
                  <code>1-5, 10, 20-25</code> (dấu <code>-</code> cho
                  khoảng, <code>,</code> để ngăn cách).
                </div>
                <input
                  value={rangeInput}
                  onChange={handleRangeChange}
                  placeholder="Ví dụ: 1-5, 10, 20-25"
                  style={{
                    width: "100%",
                    borderRadius: 8,
                    border: "1px solid #d1d5db",
                    padding: 8,
                    fontSize: 13,
                    fontFamily: "inherit",
                    outline: "none",
                  }}
                />
              </div>
            ) : (
              // ============ MODE BUTTON (PDF ≤ 20 trang) ============
              <>
                <div
                  style={{
                    marginBottom: 6,
                    fontSize: 12,
                    color: "#6b7280",
                  }}
                >
                  Chọn các trang cần convert sang ảnh (PDF nhỏ hơn hoặc
                  bằng {RANGE_MODE_THRESHOLD} trang).
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 6,
                  }}
                >
                  {Array.from(
                    { length: pdfInfo.numPages },
                    (_, i) => i + 1
                  ).map((page) => {
                    const checked = selectedPages.includes(page);
                    return (
                      <button
                        key={page}
                        type="button"
                        onClick={() => togglePage(page)}
                        style={{
                          minWidth: 32,
                          padding: "4px 8px",
                          borderRadius: 999,
                          border: checked
                            ? "1px solid #2563eb"
                            : "1px solid #d1d5db",
                          background: checked ? "#2563eb" : "#ffffff",
                          color: checked ? "#ffffff" : "#111827",
                          fontSize: 12,
                          cursor: "pointer",
                        }}
                      >
                        {page}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* nút convert */}
          <button
            type="button"
            onClick={handleConvert}
            disabled={!selectedPages.length || converting}
            style={{
              marginTop: 10,
              padding: "6px 14px",
              borderRadius: 999,
              border: "1px solid #2563eb",
              background:
                !selectedPages.length || converting
                  ? "#bfdbfe"
                  : "#2563eb",
              color: "#ffffff",
              fontSize: 13,
              fontWeight: 600,
              cursor:
                !selectedPages.length || converting
                  ? "not-allowed"
                  : "pointer",
              opacity:
                !selectedPages.length || converting ? 0.7 : 1,
            }}
          >
            {converting
              ? "Đang convert PDF..."
              : "Convert trang đã chọn sang ảnh & bắt đầu Bước 1"}
          </button>
        </div>
      )}

      {error && (
        <div
          style={{
            fontSize: 12,
            color: "#b91c1c",
            background: "#fef2f2",
            borderRadius: 8,
            border: "1px solid #fecaca",
            padding: 8,
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
