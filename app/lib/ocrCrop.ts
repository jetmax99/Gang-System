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
  // Target HUD date + clock strip at bottom-right (e.g., "19 Dec  20:18:58")
  "bottom-right-clock": {
    xRatio: 0.76,
    yRatio: 0.90,
    wRatio: 0.18,
    hRatio: 0.10,
  },
  // Broader bottom-right HUD fallback
  "bottom-right": {
    xRatio: 0.65,
    yRatio: 0.84,
    wRatio: 0.35,
    hRatio: 0.16,
  },
};

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export async function cropAndZoomForOcr(
  file: File,
  preset: OcrCropPreset = "bottom-right-clock",
  scale = 3.5,
  highContrast = true
): Promise<CroppedOcrImage> {
  const img = await loadImageFromFile(file);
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
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (highContrast) {
    ctx.filter = "grayscale(1) contrast(1.8) brightness(1.15)";
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: outW,
    height: outH,
    preset,
  };
}