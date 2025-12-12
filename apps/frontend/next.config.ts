import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // CẤU HÌNH CHO TURBOPACK
  turbopack: {
    resolveAlias: {
      // Khi pdfjs require("canvas"), Turbopack sẽ load file stub này
      canvas: "./stubs/canvas.ts",
    },
  },
};

export default nextConfig;
