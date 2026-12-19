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
  // Zoom strictly onto the "19 Dec" HUD text
  "bottom-right-clock": {
    xRatio: 0.825,
    yRatio: 0.92,
    wRatio: 0.075,
    hRatio: 0.045,
  },
  // Fallback including clock if HUD scales differently
  "bottom-right": {
    xRatio: 0.80,
    yRatio: 0.905,
    wRatio: 0.14,
    hRatio: 0.07,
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
  scale = 6,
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

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, outW, outH);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  if (highContrast && preset !== "full") {
    const imgData = ctx.getImageData(0, 0, outW, outH);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // HUD date is bright/white on dark -> invert to dark text on white background
      const val = lum > 155 ? 0 : 255;
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
    }
    ctx.putImageData(imgData, 0, 0);
  }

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
  scale = 6,
  highContrast = true
): Promise<CroppedOcrImage> {
  const url = URL.createObjectURL(file);
  try {
    return await cropBottomRightDataUrl(url, preset, scale, highContrast);
  } finally {
    URL.revokeObjectURL(url);
  }
}