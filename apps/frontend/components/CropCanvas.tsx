"use client";
import React, { useRef, useState } from "react";
import { CropRect } from "@/types";

const MIN_DELTA = 0.003;

export default function CropCanvas({
  image,
  cropRect,
  setCropRect,
}: {
  image: string;
  cropRect: CropRect | null;
  setCropRect: (r: CropRect | null) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);

  const getRelativePos = (e: React.MouseEvent) => {
    if (!containerRef.current) return null;
    const r = containerRef.current.getBoundingClientRect();
    let x = (e.clientX - r.left) / r.width;
    let y = (e.clientY - r.top) / r.height;
    x = Math.min(Math.max(0, x), 1);
    y = Math.min(Math.max(0, y), 1);
    return { x, y };
  };

  // Click trái: chọn điểm 1, click lần 2: chọn điểm 2 => kết thúc box
  const handleMouseDown = (e: React.MouseEvent) => {
    const pos = getRelativePos(e);
    if (!pos) return;

    if (!start) {
      // chọn điểm đầu tiên
      setStart(pos);
      setCropRect(null); // reset box cũ nếu có
    } else {
      // chọn điểm thứ 2 -> kết thúc box
      const width = Math.abs(pos.x - start.x);
      const height = Math.abs(pos.y - start.y);

      if (width < MIN_DELTA || height < MIN_DELTA) {
        // box quá nhỏ => bỏ
        setStart(null);
        setCropRect(null);
        return;
      }

      setCropRect({
        x: Math.min(pos.x, start.x),
        y: Math.min(pos.y, start.y),
        width,
        height,
      });
      setStart(null);
    }
  };

  // Khi đã chọn điểm 1, di chuột sẽ hiện box preview
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!start) return;
    const pos = getRelativePos(e);
    if (!pos) return;

    const width = Math.abs(pos.x - start.x);
    const height = Math.abs(pos.y - start.y);
    if (width < MIN_DELTA || height < MIN_DELTA) return;

    setCropRect({
      x: Math.min(pos.x, start.x),
      y: Math.min(pos.y, start.y),
      width,
      height,
    });
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation(); // không cho click dính vào canvas
    setStart(null);
    setCropRect(null);
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      style={{
        position: "relative",
        borderRadius: 12,
        border: "1px solid #c7d2fe",
        cursor: "crosshair",
        overflow: "hidden",
        background: "#e5f0ff",
        userSelect: "none",
      }}
    >
      <img
        src={image}
        style={{
          width: "100%", // thu nhỏ hiển thị, nhưng vẫn giữ tỉ lệ
          height: "auto",
          display: "block",
          objectFit: "contain",
        }}
      />

      {cropRect && (
        <div
          style={{
            position: "absolute",
            left: `${cropRect.x * 100}%`,
            top: `${cropRect.y * 100}%`,
            width: `${cropRect.width * 100}%`,
            height: `${cropRect.height * 100}%`,
            border: "2px solid #2563eb",
            backgroundColor: "rgba(37,99,235,0.18)",
            pointerEvents: "none",
          }}
        />
      )}

      {(cropRect || start) && (
        <button
          type="button"
          onClick={handleClear}
          style={{
            position: "absolute",
            top: 8,
            right: 8,
            padding: "4px 10px",
            borderRadius: 999,
            border: "1px solid #e5e7eb",
            background: "#f9fafb",
            fontSize: 12,
            color: "#111827",
            cursor: "pointer",
          }}
        >
          Xóa box
        </button>
      )}
    </div>
  );
}
