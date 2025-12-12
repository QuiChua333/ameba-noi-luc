"use client";

import type { UploadItem } from "@/types";
import * as pdfjsLib from "pdfjs-dist";

// CẤU HÌNH WORKER: dùng file đã copy vào /public
pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";

// Lấy số trang PDF
export async function getPdfNumPages(file: File): Promise<number> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  return pdf.numPages;
}

// Convert các trang PDF thành UploadItem[] (ảnh PNG)
export async function pdfToUploadItems(
  file: File,
  pages?: number[]
): Promise<UploadItem[]> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const uploadItems: UploadItem[] = [];
  const targetPages =
    pages && pages.length
      ? pages
      : Array.from({ length: pdf.numPages }, (_, i) => i + 1);

  let baseId = Date.now();

  for (const pageNum of targetPages) {
    if (pageNum < 1 || pageNum > pdf.numPages) continue;

    const page = await pdf.getPage(pageNum);

    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const targetScale = 4 * dpr; // 3–4 là khá nét, tùy bạn chỉnh

    const viewport = page.getViewport({ scale: targetScale });

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({
      canvasContext: ctx,
      viewport,
    }).promise;

    const blob: Blob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => {
        if (!b) reject("Cannot create blob from canvas");
        else resolve(b);
      }, "image/png");
    });

    const imgFile = new File(
      [blob],
      `${file.name.replace(/\.pdf$/i, "")}_p${pageNum}.png`,
      { type: "image/png" }
    );

    const url = URL.createObjectURL(imgFile);

    uploadItems.push({
      id: baseId++,
      file: imgFile,
      url,
    });
  }

  return uploadItems;
}
