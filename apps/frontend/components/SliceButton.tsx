"use client";
import React from "react";
import { UploadItem, CropRect, SliceItem } from "@/types";
import { sliceImageWithRect } from "@/utils/imageSlice";

export default function SliceButton({
  uploads,
  cropRect,
  onDone,
}: {
  uploads: UploadItem[];
  cropRect: CropRect | null;
  onDone: (items: SliceItem[]) => void;
}) {
  const handleClick = async () => {
    if (!cropRect) return alert("Hãy vẽ box A trước.");

    const out: SliceItem[] = [];

    for (const up of uploads) {
      const blobs = await sliceImageWithRect(up.file, cropRect);

      blobs.forEach((blob, idx) => {
        out.push({
          id: `${up.id}-${idx}`,
          src: URL.createObjectURL(blob),
          originalName: up.file.name,
          index: idx + 1,
        });
      });
    }

    onDone(out);
  };

  return (
    <button
      onClick={handleClick}
      style={{
        padding: "8px 16px",
        background: "#2563eb",
        color: "white",
        borderRadius: 4,
      }}
    >
      Xử lý
    </button>
  );
}
