export type OcrCropPreset = "bottom-right-clock" | "bottom-right" | "full";

export interface CropBox {
  xRatio: number;
  yRatio: number;
  wRatio: number;
  hRatio: number;
}

export interface CroppedOcrImage {
  dataUrl: string;
  width: number;
  height: number;
  preset: OcrCropPreset;
}

const PRESET_BOXES: Record<Exclude<OcrCropPreset, "full">, CropBox> = {
  // Covers the bottom-right HUD date + clock strip cleanly across resolutions
  "bottom-right-clock": {
    xRatio: 0.72,
    yRatio: 0.87,
    wRatio: 0.26,
    hRatio: 0.13,
  },
  // Wider fallback if HUD scale shifts slightly
  "bottom-right": {
    xRatio: 0.65,
    yRatio: 0.82,
    wRatio: 0.35,
    hRatio: 0.18,
  },
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export async function cropBottomRightDataUrl(
  dataUrl: string,
  preset: OcrCropPreset = "bottom-right-clock",
  scale = 4.5,
  highContrast = true
): Promise<CroppedOcrImage> {
  const img = await loadImage(dataUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (preset !== "full") {
    const box = PRESET_BOXES[preset];
    sx = Math.max(0, Math.floor(srcW * box.xRatio));
    sy = Math.max(0, Math.floor(srcH * box.yRatio));
    sw = Math.max(1, Math.min(srcW - sx, Math.floor(srcW * box.wRatio)));
    sh = Math.max(1, Math.min(srcH - sy, Math.floor(srcH * box.hRatio)));
  }

  const outW = Math.max(1, Math.round(sw * scale));
  const outH = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  // White padding helps Tesseract single-line/block OCR on small HUD text
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, outW, outH);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (highContrast) {
    ctx.filter = "grayscale(1) contrast(1.35) brightness(1.1)";
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: outW,
    height: outH,
    preset,
  };
}

export async function cropAndZoomForOcr(
  file: File,
  preset: OcrCropPreset = "bottom-right-clock",
  scale = 4.5,
  highContrast = true
): Promise<CroppedOcrImage> {
  const url = URL.createObjectURL(file);
  try {
    return await cropBottomRightDataUrl(url, preset, scale, highContrast);
  } finally {
    URL.revokeObjectURL(url);
  }
}