export type CropRect = {
  x: number;     // 0–1
  y: number;     // 0–1
  width: number; // 0–1
  height: number;// 0–1
};

export type UploadItem = {
  id: number;
  file: File;
  url: string;
};

export type SliceItem = {
  id: string;
  src: string;
  originalName: string;
  index: number; // Y-index
};
