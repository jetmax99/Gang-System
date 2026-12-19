export type OcrCropPreset =
  | "bottom-right-clock"
  | "top-right"
  | "top-left"
  | "bottom-right"
  | "bottom-left"
  | "full";

export interface CropBox {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

export const OCR_PRESETS: Record<Exclude<OcrCropPreset, "full">, CropBox> = {
  // โซน 19 Dec + 20:18:58 ใน Test.jpg (เผื่อขอบนิดหน่อย)
  "bottom-right-clock": { x: 0.76, y: 0.91, w: 0.20, h: 0.085 },
  "bottom-right": { x: 0.70, y: 0.84, w: 0.30, h: 0.16 },
  "top-right": { x: 0.72, y: 0.0, w: 0.28, h: 0.22 },
  "top-left": { x: 0.0, y: 0.0, w: 0.30, h: 0.22 },
  "bottom-left": { x: 0.0, y: 0.78, w: 0.30, h: 0.22 },
};

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("ไม่สามารถโหลดรูปภาพได้"));
    };
    img.src = url;
  });
}

export async function cropAndZoomForOcr(
  file: File,
  preset: OcrCropPreset = "bottom-right-clock",
  scale = 3.5
): Promise<{ dataUrl: string; blob: Blob }> {
  const img = await loadImageFromFile(file);
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;

  const box =
    preset === "full"
      ? { x: 0, y: 0, w: 1, h: 1 }
      : OCR_PRESETS[preset];

  const sx = Math.max(0, Math.floor(natW * box.x));
  const sy = Math.max(0, Math.floor(natH * box.y));
  const sw = Math.max(1, Math.min(natW - sx, Math.floor(natW * box.w)));
  const sh = Math.max(1, Math.min(natH - sy, Math.floor(natH * box.h)));

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("ไม่สามารถสร้าง canvas ได้");

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  // ดัน contrast + ขาว-ดำ ให้ตัวอักษรสีขาวบนพื้นเข้มอ่านง่ายขึ้น
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imageData.data;
  const contrast = 1.7;
  for (let i = 0; i < d.length; i += 4) {
    const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const adj = Math.max(0, Math.min(255, (gray - 128) * contrast + 128));
    d[i] = adj;
    d[i + 1] = adj;
    d[i + 2] = adj;
  }
  ctx.putImageData(imageData, 0, 0);

  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("แปลง blob ไม่สำเร็จ"))), "image/png");
  });

  return { dataUrl, blob };
}

export async function runAutoOcrWithFallback(
  file: File,
  recognize: (source: Blob | string) => Promise<string>,
  matcher: (text: string) => boolean
): Promise<{ text: string; presetUsed: OcrCropPreset; previewDataUrl: string }> {
  const order: OcrCropPreset[] = ["bottom-right-clock", "bottom-right", "full"];
  let lastText = "";
  let lastPreview = "";

  for (const preset of order) {
    const { dataUrl, blob } = await cropAndZoomForOcr(file, preset, preset === "full" ? 1 : 3.5);
    const text = (await recognize(blob)) || "";
    lastText = text;
    lastPreview = dataUrl;
    if (matcher(text)) {
      return { text, presetUsed: preset, previewDataUrl: dataUrl };
    }
  }

  return { text: lastText, presetUsed: "full", previewDataUrl: lastPreview };
}