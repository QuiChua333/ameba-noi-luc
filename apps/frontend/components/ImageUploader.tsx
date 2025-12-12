"use client";
import React from "react";
import { UploadItem } from "@/types";

export default function ImageUploader({
  onUpload,
}: {
  onUpload: (items: UploadItem[]) => void;
}) {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const out: UploadItem[] = Array.from(files).map((file, idx) => ({
      id: Date.now() + idx,
      file,
      url: URL.createObjectURL(file),
    }));

    onUpload(out);
  };

  return (
    <label
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "10px 18px",
        borderRadius: 999,
        border: "1px solid #2563eb",
        background: "#eef2ff",     // sáng, không còn đen
        color: "#111827",
        fontSize: 14,
        fontWeight: 600,
        cursor: "pointer",
        boxShadow: "0 4px 10px rgba(37,99,235,0.2)",
      }}
    >
      <span>Upload images</span>
      <span style={{ fontSize: 11, color: "#4b5563" }}>
        (chọn nhiều ảnh một lần)
      </span>
      <input
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileChange}
        style={{ display: "none" }}
      />
    </label>
  );
}
