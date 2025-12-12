import { CropRect } from "@/types";

export const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject("Cannot create blob");
        else resolve(blob);
      },
      "image/png"
    );
  });
};

export const sliceImageWithRect = async (
  file: File,
  rect: CropRect
): Promise<Blob[]> => {
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.src = url;

  await new Promise((res, rej) => {
    img.onload = () => res(null);
    img.onerror = (e) => rej(e);
  });

  const imgW = img.width;
  const imgH = img.height;

  const sx = rect.x * imgW;
  const syStart = rect.y * imgH;
  const sw = rect.width * imgW;
  const sh = rect.height * imgH;

  if (sw <= 1 || sh <= 1) {
    URL.revokeObjectURL(url);
    throw new Error("Crop box quá nhỏ");
  }

  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d")!;
  const blobs: Blob[] = [];

  let i = 0;
  while (true) {
    const sy = syStart + i * sh;
    if (sy + sh > imgH) break; // hết ảnh thì dừng

    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    blobs.push(await canvasToBlob(canvas));

    i++;
    if (i > 100) break; // safety
  }

  URL.revokeObjectURL(url);
  return blobs;
};
