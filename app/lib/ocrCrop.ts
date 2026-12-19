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
  // Original colors, shifted slightly down onto the HUD date + clock row
  "bottom-right-clock": {
    xRatio: 0.81,
    yRatio: 0.915,
    wRatio: 0.11,
    hRatio: 0.075,
  },
  // Slightly wider fallback if HUD sits higher or farther left
  "bottom-right": {
    xRatio: 0.73,
    yRatio: 0.89,
    wRatio: 0.25,
    hRatio: 0.105,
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
  scale = 4,
  highContrast = false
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

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (highContrast && preset !== "full") {
    ctx.filter = "contrast(1.15) brightness(1.05)";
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
  scale = 4,
  highContrast = false
): Promise<CroppedOcrImage> {
  const url = URL.createObjectURL(file);
  try {
    return await cropBottomRightDataUrl(url, preset, scale, highContrast);
  } finally {
    URL.revokeObjectURL(url);
  }
}