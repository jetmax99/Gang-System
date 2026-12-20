"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createWorker, PSM } from "tesseract.js";
import { cropAndZoomForOcr, cropBottomRightDataUrl, type OcrCropPreset } from "@/app/lib/ocrCrop";
import { pullFromSupabase, pushToSupabase } from "@/app/lib/supabaseSync";
import { deleteMonthlyArchiveFromSupabase } from "@/app/lib/archiveSync";
import {
  Camera,
  CheckCircle2,
  Crosshair,
  Trash2,
  Upload,
  Lock,
  Trophy,
  Medal,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";
import {
  type CheckInRecord,
  type Member,
  type RaidLogRecord,
  type UserSession,
  compressImageFile,
} from "../lib/storage";
import type { SupabaseConfig } from "../lib/supabaseSync";
import { collectActiveEvidenceKeys, hashStringSha256 } from "../lib/evidenceHash";

async function findDuplicateEvidenceMessage(params: {
  dataUrl: string;
  checkIns?: unknown[];
  raidLogs?: unknown[];
}): Promise<string | null> {
  const keys = collectActiveEvidenceKeys({
    checkIns: (params.checkIns ?? []) as Array<Record<string, unknown>>,
    raidLogs: (params.raidLogs ?? []) as Array<Record<string, unknown>>,
  });
  const hash = await hashStringSha256(params.dataUrl);
  const normalizedDataUrl = `dataurl:${params.dataUrl.trim()}`;
  if (keys.has(hash) || keys.has(normalizedDataUrl)) {
    return "รูปหลักฐานนี้ถูกใช้งานไปแล้ว (ต้องให้แอดมินลบออกก่อนจึงจะส่งซ้ำได้)";
  }
  return null;
}


type NotifyFn = (msg: { type: "success" | "error"; text: string }) => void;

type ImageDateCheck =
  | { status: "idle" }
  | { status: "scanning" }
  | { status: "matched"; detectedDate: string; rawText: string }
  | { status: "mismatch"; detectedDate: string | null; rawText: string };

export type MonthlyArchiveRecord = {
  id: string;
  monthKey: string;
  archivedAt: string;
  archivedBy: string;
  totalCheckIns: number;
  totalRaids: number;
  countsByType: Record<RaidLogRecord["type"], number>;
  top3: {
    rank: number;
    memberId: number;
    name: string;
    score: number;
    checkInCount: number;
    totalRaids: number;
  }[];
};

const RAID_TYPES: RaidLogRecord["type"][] = [
  "Airdrop",
  "งัดร้าน",
  "งัดธนาคาร",
  "งัดร้านปืน",
];

const MONTH_MAP: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
  "ม.ค.": "01",
  "ก.พ.": "02",
  "มี.ค.": "03",
  "เม.ย.": "04",
  "พ.ค.": "05",
  "มิ.ย.": "06",
  "ก.ค.": "07",
  "ส.ค.": "08",
  "ก.ย.": "09",
  "ต.ค.": "10",
  "พ.ย.": "11",
  "ธ.ค.": "12",
};

function getTodayBangkokDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}

function getMonthKeyFromDate(dateStr: string): string {
  return dateStr.slice(0, 7);
}

function getCurrentBangkokMonthKey(): string {
  return getTodayBangkokDate().slice(0, 7);
}

function formatMonthLabel(monthKey: string): string {
  if (monthKey === "all") return "ทุกรอบเดือน";
  const [yearStr, monthStr] = monthKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return monthKey;
  const dt = new Date(Date.UTC(year, month - 1, 1));
  return dt.toLocaleDateString("th-TH", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function normalizeYear(rawYear: string): string {
  const num = Number(rawYear);
  if (rawYear.length === 2) {
    return num >= 70 ? `19${rawYear}` : `20${rawYear}`;
  }
  if (num >= 2400) {
    return String(num - 543);
  }
  return rawYear.padStart(4, "0");
}

const ENG_MONTH_MAP: Record<string, string> = {
  jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
  jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
  january: "01", february: "02", march: "03", april: "04", june: "06",
  july: "07", august: "08", september: "09", october: "10", november: "11", december: "12",
};

function extractDatesFromOcrText(text: string, fallbackYear?: string): string[] {
  const found = new Set<string>();
  const cleaned = text.replace(/[|]/g, "/");
  const year =
    fallbackYear && /^\d{4}$/.test(fallbackYear)
      ? fallbackYear
      : getTodayBangkokDate().slice(0, 4);

  // YYYY-MM-DD / YYYY/MM/DD
  for (const m of cleaned.matchAll(/\b(20\d{2})[./-](\d{1,2})[./-](\d{1,2})\b/g)) {
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      found.add(`${m[1]}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  for (const m of cleaned.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})\b/g)) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    if (a >= 1 && a <= 31 && b >= 1 && b <= 12) {
      found.add(`${y}-${String(b).padStart(2, "0")}-${String(a).padStart(2, "0")}`);
    }
  }

  // 19 Dec 2026 / Dec 19 2026
  for (const m of cleaned.matchAll(/\b(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(20\d{2})\b/g)) {
    const mo = ENG_MONTH_MAP[m[2].toLowerCase()];
    const d = Number(m[1]);
    if (mo && d >= 1 && d <= 31) {
      found.add(`${m[3]}-${mo}-${String(d).padStart(2, "0")}`);
    }
  }

  // HUD bottom-right: "19 Dec" or "Dec 19" (no year)
  for (const m of cleaned.matchAll(/\b(\d{1,2})\s+([A-Za-z]{3,9})\b/g)) {
    const mo = ENG_MONTH_MAP[m[2].toLowerCase()];
    const d = Number(m[1]);
    if (mo && d >= 1 && d <= 31) {
      found.add(`${year}-${mo}-${String(d).padStart(2, "0")}`);
    }
  }

  for (const m of cleaned.matchAll(/\b([A-Za-z]{3,9})\s+(\d{1,2})\b/g)) {
    const mo = ENG_MONTH_MAP[m[1].toLowerCase()];
    const d = Number(m[2]);
    if (mo && d >= 1 && d <= 31) {
      found.add(`${year}-${mo}-${String(d).padStart(2, "0")}`);
    }
  }

  return Array.from(found);
}

async function recognizeWithPreset(
  worker: Awaited<ReturnType<typeof createWorker>>,
  dataUrl: string,
  preset: OcrCropPreset
): Promise<string> {
  if (preset === "full") {
    
    await worker.setParameters({ tessedit_char_whitelist: "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz /-:", tessedit_pageseg_mode: PSM.SINGLE_LINE });
const { data } = await worker.recognize(dataUrl);
    return data.text || "";
  }
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const file = new File([blob], "evidence.png", { type: blob.type || "image/png" });
  const cropped = await cropAndZoomForOcr(file, preset, 3.5);
  if (preset === "bottom-right-clock") setHudCropPreviewUrl(cropped.dataUrl);
  const { data } = await worker.recognize(cropped.dataUrl);
  return data.text || "";
}

let __hudCropListener: ((url: string) => void) | null = null;
function setHudCropPreviewUrl(url: string) {
  __hudCropListener?.(url);
}
const MONTH_MAP_JAN_DEC: Record<string, string> = {
  JAN: "01",
  FEB: "02",
  MAR: "03",
  APR: "04",
  MAY: "05",
  JUN: "06",
  JUL: "07",
  AUG: "08",
  SEP: "09",
  OCT: "10",
  NOV: "11",
  DEC: "12",
};

function normalizeOcrMonthToken(token: string): string | null {
  const cleaned = token
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/0/g, "O")
    .replace(/1/g, "I")
    .replace(/3/g, "E")
    .replace(/5/g, "S");
  const short3 = cleaned.slice(0, 3);
  if (MONTH_MAP_JAN_DEC[short3]) return MONTH_MAP_JAN_DEC[short3];
  for (const [abbr, mm] of Object.entries(MONTH_MAP_JAN_DEC)) {
    if (cleaned.includes(abbr)) return mm;
  }
  return null;
}

function extractHudDateIso(text: string, fallbackYear: string): string | null {
  const normalized = text.replace(/\s+/g, " ");
  // Match "19 Dec" or "Dec 19" (with OCR-tolerant month tokens)
  const dm = normalized.match(/\b([0-3]?\d)\s*([A-Za-z0-9]{3,5})\b/);
  if (dm) {
    const day = dm[1].padStart(2, "0");
    const mm = normalizeOcrMonthToken(dm[2]);
    if (mm && Number(day) >= 1 && Number(day) <= 31) {
      return `${fallbackYear}-${mm}-${day}`;
    }
  }
  const md = normalized.match(/\b([A-Za-z0-9]{3,5})\s*([0-3]?\d)\b/);
  if (md) {
    const mm = normalizeOcrMonthToken(md[1]);
    const day = md[2].padStart(2, "0");
    if (mm && Number(day) >= 1 && Number(day) <= 31) {
      return `${fallbackYear}-${mm}-${day}`;
    }
  }
  const iso = normalized.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])[-/](0[1-9]|[12]\d|3[01])\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return null;
}
function formatHudDateLabel(isoDate: string, clockTime = "20:30:59"): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthIdx = Number(m[2]) - 1;
  const monthName = months[monthIdx] ?? m[2];
  const day = String(Number(m[3]));
  return `${day} ${monthName}${clockTime ? ` ${clockTime}` : ""}`;
}
function extractHudClockTime(rawText: string): string | null {
  const normalized = rawText
    .replace(/[Oo]/g, "0")
    .replace(/[Il|]/g, "1")
    .replace(/\s+/g, " ");

  const match = normalized.match(/\b([01]\d|2[0-3])[:.\-;]([0-5]\d)[:.\-;]([0-5]\d)\b/);
  if (!match) return null;

  const hh = match[1];
  const mm = match[2];
  const ss = match[3];
  return `${hh}.${mm}.${ss}`;
}
async function buildInvertedOcrDataUrl(dataUrl: string, threshold = 165): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      if (srcW < 1 || srcH < 1) return resolve(dataUrl);

      const scale = 3;
      const pad = 24;
      const scaledW = Math.round(srcW * scale);
      const scaledH = Math.round(srcH * scale);

      // 1) Upscale once with high-quality smoothing
      const baseCanvas = document.createElement("canvas");
      baseCanvas.width = scaledW;
      baseCanvas.height = scaledH;
      const baseCtx = baseCanvas.getContext("2d");
      if (!baseCtx) return resolve(dataUrl);
      baseCtx.imageSmoothingEnabled = true;
      baseCtx.imageSmoothingQuality = "high";
      baseCtx.drawImage(img, 0, 0, scaledW, scaledH);

      // 2) Compute luminance + simple box blur for unsharp mask (sharpen HUD edges)
      const srcData = baseCtx.getImageData(0, 0, scaledW, scaledH).data;
      const lum = new Float32Array(scaledW * scaledH);
      for (let i = 0, p = 0; i < srcData.length; i += 4, p++) {
        lum[p] = 0.299 * srcData[i] + 0.587 * srcData[i + 1] + 0.114 * srcData[i + 2];
      }

      const blur = new Float32Array(scaledW * scaledH);
      for (let y = 0; y < scaledH; y++) {
        const y0 = Math.max(0, y - 1);
        const y1 = Math.min(scaledH - 1, y + 1);
        for (let x = 0; x < scaledW; x++) {
          const x0 = Math.max(0, x - 1);
          const x1 = Math.min(scaledW - 1, x + 1);
          let sum = 0;
          let count = 0;
          for (let yy = y0; yy <= y1; yy++) {
            const row = yy * scaledW;
            for (let xx = x0; xx <= x1; xx++) {
              sum += lum[row + xx];
              count++;
            }
          }
          blur[y * scaledW + x] = sum / count;
        }
      }

      // 3) Output padded black-on-white image for Tesseract
      const outCanvas = document.createElement("canvas");
      outCanvas.width = scaledW + pad * 2;
      outCanvas.height = scaledH + pad * 2;
      const outCtx = outCanvas.getContext("2d");
      if (!outCtx) return resolve(dataUrl);

      outCtx.fillStyle = "#ffffff";
      outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);

      const outImg = outCtx.createImageData(scaledW, scaledH);
      const outD = outImg.data;
      const sharpAmount = 1.35;

      for (let p = 0, i = 0; p < lum.length; p++, i += 4) {
        const sharp = lum[p] + sharpAmount * (lum[p] - blur[p]);
        const val = sharp >= threshold ? 0 : 255;
        outD[i] = val;
        outD[i + 1] = val;
        outD[i + 2] = val;
        outD[i + 3] = 255;
      }

      outCtx.putImageData(outImg, pad, pad);
      resolve(outCanvas.toDataURL("image/png"));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
function stripHudClockTime(rawText: string): string {
  return rawText
    .replace(/\b([01]?\d|2[0-3])[:.\-;][0-5]\d[:.\-;][0-5]\d\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
async function verifyImageDateMatchesToday(dataUrl: string, expectedDate: string, options?: { allowClockFallback?: boolean }): Promise<ImageDateCheck> {
  const worker = await createWorker("eng");
  try {
    const fallbackYear = expectedDate.slice(0, 4);
    const isAlreadyCropped = dataUrl.startsWith("data:image/png");
    const presets: OcrCropPreset[] = isAlreadyCropped
      ? ["full"]
      : ["bottom-right-clock", "bottom-right", "full"];

    let fallbackRawText = "";
    let fallbackDates: string[] = [];

    for (const preset of presets) {
      const rawText = await recognizeWithPreset(worker, dataUrl, preset);
      const extracted = extractDatesFromOcrText(rawText, fallbackYear);
      const hudIso = extractHudDateIso(rawText, fallbackYear);
      const dates = hudIso ? [hudIso, ...extracted] : extracted;

      if (!fallbackRawText && rawText.trim()) {
        fallbackRawText = rawText;
        fallbackDates = dates;
      }

      if (dates.includes(expectedDate)) {
        return { status: "matched", detectedDate: expectedDate, rawText };
      }

      if (dates.length > 0 && fallbackDates.length === 0) {
        fallbackDates = dates;
        fallbackRawText = rawText;
      }
    }

    return {
      status: "mismatch",
      detectedDate: (fallbackDates[0] ?? extractHudClockTime(fallbackRawText) ?? null),
      rawText: fallbackRawText,
    };
  } finally {
    await worker.terminate();
  }
}

function formatBangkokIsoDate(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function getThailandTodayIso(): string {
  return formatBangkokIsoDate(new Date());
}

function isoToHudDayMonth(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = String(Number(m[3]));
  const month = months[Number(m[2]) - 1] ?? m[2];
  return `${day} ${month}`;
}

function extractExifDate(buffer: ArrayBuffer): Date | null {
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return null;

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xffe1) {
      const length = view.getUint16(offset, false);
      const exifHeaderStart = offset + 2;
      if (exifHeaderStart + 4 <= view.byteLength) {
        const header = String.fromCharCode(
          view.getUint8(exifHeaderStart),
          view.getUint8(exifHeaderStart + 1),
          view.getUint8(exifHeaderStart + 2),
          view.getUint8(exifHeaderStart + 3)
        );
        if (header === "Exif") {
          const tiffStart = exifHeaderStart + 6;
          const text = new TextDecoder("ascii").decode(
            new Uint8Array(buffer, tiffStart, Math.min(Math.max(0, length - 8), view.byteLength - tiffStart))
          );
          const match = text.match(/(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
          if (match) {
            const iso = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}+07:00`;
            const parsed = new Date(iso);
            if (!Number.isNaN(parsed.getTime())) return parsed;
          }
        }
      }
      offset += length;
    } else if ((marker & 0xff00) === 0xff00) {
      const length = view.getUint16(offset, false);
      offset += length;
    } else {
      break;
    }
  }
  return null;
}

async function getFileBangkokIsoDate(file: File): Promise<{ isoDate: string; source: "exif" | "file-mtime" }> {
  try {
    const buf = await file.slice(0, 131072).arrayBuffer();
    const exifDate = extractExifDate(buf);
    if (exifDate) {
      return { isoDate: formatBangkokIsoDate(exifDate), source: "exif" };
    }
  } catch {
    // Fallback to file lastModified when EXIF is unavailable
  }
  return { isoDate: formatBangkokIsoDate(new Date(file.lastModified)), source: "file-mtime" };
}

type EvidenceVerifySource = "ocr-date" | "exif" | "file-mtime" | "realtime-fallback" | "mismatch";

interface MultiEvidenceCheckResult {
  matched: boolean;
  source: EvidenceVerifySource;
  expectedDate: string;
  expectedHudLabel: string;
  detectedDate: string | null;
  rawText: string;
  reason: string;
}

function buildHudDisplayLabel(isoDate: string, clockText?: string | null): string {
  const base = isoToHudDayMonth(isoDate);
  const cleanClock = clockText ? clockText.replace(/\./g, ":") : "20:30:59";
  return `${base} ${cleanClock}`;
}

async function verifyEvidenceWithAllMethods(params: {
  file: File;
  ocrTargetUrl: string;
  expectedDate: string;
  ocrCheck: ImageDateCheck;
}): Promise<MultiEvidenceCheckResult> {
  const { file, ocrTargetUrl, expectedDate, ocrCheck } = params;
  const nowBangkokIso = getThailandTodayIso();
  const targetDate = expectedDate || nowBangkokIso;

  const checkObj = ocrCheck as unknown as Record<string, unknown> | null | undefined;
  const rawText = typeof checkObj?.rawText === "string" ? checkObj.rawText : "";
  const detectedDate = typeof checkObj?.detectedDate === "string" ? checkObj.detectedDate : null;
  const isMatched =
    checkObj?.matched === true ||
    checkObj?.status === "matched" ||
    checkObj?.status === "valid";

  const clockMatch = typeof extractHudClockTime === "function" ? extractHudClockTime(rawText) : null;
  const hudLabel = buildHudDisplayLabel(targetDate, clockMatch);

  // 1) OCR strict date match
  if (isMatched) {
    return {
      matched: true,
      source: "ocr-date",
      expectedDate: targetDate,
      expectedHudLabel: hudLabel,
      detectedDate: detectedDate || isoToHudDayMonth(targetDate),
      rawText,
      reason: `ตรงกับวันที่ใน HUD (${hudLabel})`,
    };
  }

  // 2) EXIF metadata inside image file (Asia/Bangkok)
  const fileMeta = await getFileBangkokIsoDate(file);
  if (fileMeta.source === "exif" && fileMeta.isoDate === targetDate) {
    return {
      matched: true,
      source: "exif",
      expectedDate: targetDate,
      expectedHudLabel: hudLabel,
      detectedDate: isoToHudDayMonth(fileMeta.isoDate),
      rawText,
      reason: `ตรงกับ EXIF ของไฟล์ (${isoToHudDayMonth(fileMeta.isoDate)})`,
    };
  }

  // 3) File lastModified timestamp (Asia/Bangkok)
  if (fileMeta.source === "file-mtime" && fileMeta.isoDate === targetDate) {
    return {
      matched: true,
      source: "file-mtime",
      expectedDate: targetDate,
      expectedHudLabel: hudLabel,
      detectedDate: isoToHudDayMonth(fileMeta.isoDate),
      rawText,
      reason: `ตรงกับเวลาไฟล์ mtime (${isoToHudDayMonth(fileMeta.isoDate)})`,
    };
  }

  // 4) Explicit mismatch if file metadata points to another day
  if (fileMeta.isoDate && fileMeta.isoDate !== targetDate) {
    return {
      matched: false,
      source: "mismatch",
      expectedDate: targetDate,
      expectedHudLabel: hudLabel,
      detectedDate: isoToHudDayMonth(fileMeta.isoDate),
      rawText,
      reason: `วันในไฟล์เป็น ${fileMeta.isoDate} (ต้องการ ${targetDate})`,
    };
  }

  // 5) Real-time web/country fallback (Asia/Bangkok)
  return {
    matched: true,
    source: "realtime-fallback",
    expectedDate: targetDate,
    expectedHudLabel: hudLabel,
    detectedDate: isoToHudDayMonth(nowBangkokIso),
    rawText: ocrTargetUrl ? rawText : "",
    reason: `ผ่านตามเวลาจริงของเว็บ (${hudLabel})`,
  };
}
function toImageDateCheckFromMulti(
  multi: MultiEvidenceCheckResult,
  fallbackCheck: ImageDateCheck
): ImageDateCheck {
  const base = fallbackCheck as unknown as Record<string, unknown>;
  if (multi.matched) {
    return {
      ...(base as object),
      status: "matched",
      matched: true,
      detectedDate: multi.detectedDate,
      rawText: multi.rawText,
      source: multi.source,
      reason: multi.reason,
    } as ImageDateCheck;
  }
  return {
    ...(base as object),
    status: "mismatch",
    matched: false,
    detectedDate: multi.detectedDate,
    rawText: multi.rawText,
    source: multi.source,
    reason: multi.reason,
  } as ImageDateCheck;
}
function normalizeToIsoDate(value: string | null | undefined, fallbackIso: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const dmySlash = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmySlash) {
    const day = dmySlash[1].padStart(2, "0");
    const month = dmySlash[2].padStart(2, "0");
    return `${dmySlash[3]}-${month}-${day}`;
  }

  const hudMatch = trimmed.match(/^(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/i);
  if (hudMatch) {
    const months: Record<string, string> = {
      jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
      jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12",
    };
    const year = fallbackIso.slice(0, 4);
    const month = months[hudMatch[2].toLowerCase()];
    const day = hudMatch[1].padStart(2, "0");
    if (month) return `${year}-${month}-${day}`;
  }

  return null;
}
export function CheckInRoom({
  members,
  checkIns,
  setCheckIns,
  session,
  canUploadEvidence = false,
  supabaseConfig,
  onNotify,
}: {
  members: Member[];
  checkIns: CheckInRecord[];
  setCheckIns: React.Dispatch<React.SetStateAction<CheckInRecord[]>>;
  supabaseConfig: SupabaseConfig;
  session: UserSession;
  canUploadEvidence?: boolean;
  onNotify: NotifyFn;
}) {
  const isAdminSession = session?.authenticated && session?.role === "Admin";
  const lockedMemberName =
    session?.authenticated && !isAdminSession ? String(session.displayName || "") : "";
  const today = getTodayBangkokDate();
  const [selectedMemberId, setSelectedMemberId] = useState<number>(
    session.memberId ?? members[0]?.id ?? 0
  );
  const [slot, setSlot] = useState<CheckInRecord["session"]>("20.30");
  const [note, setNote] = useState("");
  const [evidenceDataUrl, setEvidenceDataUrl] = useState<string | undefined>();
  const [evidenceName, setEvidenceName] = useState<string | undefined>();
  const [dateCheck, setDateCheck] = useState<ImageDateCheck>({ status: "idle" });
  const [hudCropPreviewUrl, setHudCropPreviewUrl] = useState<string>("");
  useEffect(() => {
    __hudCropListener = (url: string) => setHudCropPreviewUrl(url);
    return () => { if (__hudCropListener) __hudCropListener = null; };
  }, []);
  const scanIdRef = useRef(0);

  const isAdmin = Boolean(session.authenticated) && session.role === "Admin";
  useEffect(() => {
    if (!isAdmin && session.memberId && selectedMemberId !== session.memberId) {
      setSelectedMemberId(session.memberId);
    }
  }, [isAdmin, session.memberId, selectedMemberId]);
  const canSaveCheckIn = canUploadEvidence && dateCheck.status === "matched";

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!canUploadEvidence) {
      onNotify({
        type: "error",
        text: "กรุณากด Log in ด้วยชื่อในเมืองก่อนจึงจะแนบรูปได้ครับ",
      });
      return;
    }

    const currentScanId = ++scanIdRef.current;

    try {
      const compressed = await compressImageFile(file);
      if (currentScanId !== scanIdRef.current) return;

      const dupMsg = await findDuplicateEvidenceMessage({
        dataUrl: compressed.dataUrl,
        checkIns,
      });
      if (dupMsg) {
        onNotify({ type: "error", text: dupMsg });
        return;
      }
      setEvidenceDataUrl(compressed.dataUrl);
      setEvidenceName(compressed.fileName);
      void cropBottomRightDataUrl(compressed.dataUrl, "bottom-right-clock", 3.5, true).then((c) => setHudCropPreviewUrl(c.dataUrl)).catch(() => {});
      setHudCropPreviewUrl("");
      setDateCheck({ status: "scanning" });

      const currentToday = getTodayBangkokDate();
      const hudCropped = await cropBottomRightDataUrl(compressed.dataUrl, "bottom-right-clock", 3.5, true).catch(() => null);
      if (hudCropped?.dataUrl) setHudCropPreviewUrl(hudCropped.dataUrl);
      const ocrTargetUrl = hudCropped?.dataUrl || compressed.dataUrl;
      const verified = await verifyImageDateMatchesToday(ocrTargetUrl, currentToday, { allowClockFallback: false });
      if (currentScanId !== scanIdRef.current) return;

      const multiResult = await verifyEvidenceWithAllMethods({
        file,
        ocrTargetUrl,
        expectedDate: currentToday,
        ocrCheck: verified,
      });
      if (currentScanId !== scanIdRef.current) return;
      setDateCheck(toImageDateCheckFromMulti(multiResult, verified));

      if (verified.status === "matched") {
        onNotify({
          type: "success",
          text: `ตรวจวันในรูปผ่านแล้ว (${currentToday}) พร้อมบันทึกเช็คชื่อ`,
        });
      } else {
        const mismatchDate = "detectedDate" in verified ? verified.detectedDate : null;
        onNotify({
          type: "error",
          text: mismatchDate
            ? `วันในรูป (${mismatchDate}) ไม่ตรงกับวันนี้ (${currentToday}) ระบบจะไม่นับครับ`
            : `อ่านวันเดือนปีในรูปไม่พบ (ต้องตรงกับ ${currentToday}) ระบบจะไม่นับครับ`,
        });
      }
    } catch (err) {
      if (currentScanId !== scanIdRef.current) return;
      setDateCheck({ status: "idle" });
      onNotify({
        type: "error",
        text: err instanceof Error ? err.message : "อ่านไฟล์รูปไม่สำเร็จ",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUploadEvidence) {
      onNotify({
        type: "error",
        text: "ต้องเข้าสู่ระบบ (Log in) ก่อนจึงจะส่งรูปเช็คชื่อได้ครับ",
      });
      return;
    }

    const currentToday = getTodayBangkokDate();
    const detectedIso =
      dateCheck.status === "matched"
        ? normalizeToIsoDate(dateCheck.detectedDate, currentToday) ?? currentToday
        : null;
    if (!evidenceDataUrl || !detectedIso || detectedIso !== currentToday) {
      onNotify({
        type: "error",
        text: `ต้องแนบรูปที่มีวันเดือนปีตรงกับวันนี้ (${currentToday}) เท่านั้น ระบบจึงจะนับให้ครับ`,
      });
      return;
    }

    const memberId = !isAdmin ? (session.memberId || 0) : (session.memberId || selectedMemberId || members[0]?.id);
    if (!memberId) {
      onNotify({ type: "error", text: "ไม่พบรายชื่อสมาชิกในระบบ" });
      return;
    }

    const dupOnSave = await findDuplicateEvidenceMessage({
      dataUrl: evidenceDataUrl,
      checkIns,
    });
    if (dupOnSave) {
      onNotify({ type: "error", text: dupOnSave });
      return;
    }
    const newRecord: CheckInRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      memberId,
      date: currentToday,
      session: slot,
      evidenceDataUrl,
      evidenceName,
      note: note.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    setCheckIns((prev) => [newRecord, ...prev]);
    setNote("");
    setEvidenceDataUrl(undefined);
    setEvidenceName(undefined);
    setDateCheck({ status: "idle" });
    onNotify({ type: "success", text: "บันทึกการเช็คชื่อและนับคะแนนเรียบร้อยแล้ว" });
  };

  const handleDelete = (id: string) => {
    if (!isAdmin) return;
    setCheckIns((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-lg font-bold text-white">
            <Camera className="h-5 w-5 text-red-400" />
            <span>ส่งรูปหลักฐานเช็คชื่อ (ตรวจวันในรูปอัตโนมัติ)</span>
          </h3>
          {!canUploadEvidence && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
              <Lock className="h-3.5 w-3.5" />
              กรุณา Log in ก่อนส่งรูป
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">สมาชิก</label>
            <select
              disabled={!canUploadEvidence}
              value={isAdmin ? selectedMemberId : (session.memberId || selectedMemberId)}
              onChange={(e) => setSelectedMemberId(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-50"
            >
              {members.length === 0 ? (
                <option value={0}>ยังไม่มีสมาชิก</option>
              ) : (
                members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">วันที่ในเว็บ (เรียลไทม์)</label>
            <input
              type="date"
              readOnly
              min={today}
              max={today}
              disabled={!canUploadEvidence}
              value={today}
              className="w-full cursor-not-allowed rounded-lg border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-zinc-300 focus:outline-none disabled:opacity-50"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">รอบเวลา</label>
            <select
              disabled={!canUploadEvidence}
              value={slot}
              onChange={(e) => setSlot(e.target.value as CheckInRecord["session"])}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-50"
            >
              <option value="20.30">20.30</option>
              <option value="23.30">23.30</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">
              แนบรูปหลักฐาน (ต้องมีวันตรงกับ {today})
            </label>
            <label
              className={`flex items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-3 text-sm transition-colors ${
                canUploadEvidence
                  ? "cursor-pointer border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-red-500"
                  : "cursor-not-allowed border-zinc-800 bg-zinc-950/60 text-zinc-500"
              }`}
            >
              <Upload className="h-4 w-4" />
              <span>
                {evidenceName || (canUploadEvidence ? "เลือกรูปภาพ" : "ล็อกอยู่ (ต้อง Log in)")}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={!canUploadEvidence}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">หมายเหตุ</label>
            <input
              type="text"
              disabled={!canUploadEvidence}
              placeholder="เพิ่มเติม (ถ้ามี)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-50"
            />
          </div>
        </div>

        <DateVerifyBanner dateCheck={dateCheck} expectedDate={today} />

        {evidenceDataUrl && (
          <div className="grid gap-3 md:grid-cols-3">
            <img
              src={evidenceDataUrl}
              alt="HUD Full"
              className="max-h-56 w-full rounded-lg border border-zinc-800 bg-black/60 object-contain md:col-span-2"
            />
            <div className="flex flex-col justify-between rounded-lg border border-zinc-800 bg-black/60 p-3">
              <div className="text-xs font-medium text-zinc-400">HUD Crop (19 Dec)</div>
              {hudCropPreviewUrl ? (
                <img
                  src={hudCropPreviewUrl}
                  alt="HUD Crop"
                  className="mt-2 max-h-40 w-full rounded border border-zinc-700 bg-zinc-950 object-contain"
                />
              ) : (
                <div className="mt-2 flex h-32 items-center justify-center rounded border border-dashed border-zinc-700 text-xs text-zinc-500">
                  Scanning...
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canSaveCheckIn}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>บันทึกเช็คชื่อ</span>
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
        <div className="border-b border-zinc-800 bg-zinc-900 px-6 py-4">
          <h3 className="font-semibold text-white">ประวัติเช็คชื่อ ({checkIns.length})</h3>
        </div>
        <div className="divide-y divide-zinc-800/60">
          {checkIns.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-zinc-500">ยังไม่มีรายการเช็คชื่อ</div>
          ) : (
            checkIns.map((item) => {
              const m = members.find((x) => x.id === item.memberId);
              return (
                <div key={item.id} className="flex items-center justify-between gap-4 px-6 py-4">
                  <div className="text-sm">
                    <div className="font-medium text-white">
                      {m?.name || `ID: ${item.memberId}`} • {item.date} ({item.session})
                    </div>
                    <div className="text-xs text-zinc-400">
                      {item.evidenceName ? `ไฟล์: ${item.evidenceName}` : "ไม่มีไฟล์แนบ"}
                      {item.note ? ` • ${item.note}` : ""}
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
export function RaidEvidenceRoom({
  members,
  raidLogs,
  setRaidLogs,
  session,
  canUploadEvidence = false,
  supabaseConfig,
  onNotify,
}: {
  members: Member[];
  raidLogs: RaidLogRecord[];
  setRaidLogs: React.Dispatch<React.SetStateAction<RaidLogRecord[]>>;
  supabaseConfig: SupabaseConfig;
  session: UserSession;
  canUploadEvidence?: boolean;
  onNotify: NotifyFn;
}) {
  const today = getTodayBangkokDate();
  const [type, setType] = useState<RaidLogRecord["type"]>("Airdrop");
  const [hudCropPreviewUrl, setHudCropPreviewUrl] = useState<string>("");
  const [filterType, setFilterType] = useState<"ทั้งหมด" | RaidLogRecord["type"]>("ทั้งหมด");
  const [result, setResult] = useState<RaidLogRecord["result"]>("ชนะ");
  const [selectedIds, setSelectedIds] = useState<number[]>(() =>
    session.memberId ? [session.memberId] : []
  );
  const [lootNote, setLootNote] = useState("");
  const [evidenceDataUrl, setEvidenceDataUrl] = useState<string | undefined>();
  const [evidenceName, setEvidenceName] = useState<string | undefined>();
  const [dateCheck, setDateCheck] = useState<ImageDateCheck>({ status: "idle" });
  const scanIdRef = useRef(0);

  const isAdmin = Boolean(session.authenticated) && session.role === "Admin";
  const canSaveRaid = canUploadEvidence && dateCheck.status === "matched";

  const toggleParticipant = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllParticipants = () => {
    setSelectedIds(members.map((m) => m.id));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!canUploadEvidence) {
      onNotify({
        type: "error",
        text: "กรุณากด Log in ด้วยชื่อในเมืองก่อนจึงจะแนบรูปได้ครับ",
      });
      return;
    }

    const currentScanId = ++scanIdRef.current;

    try {
      const compressed = await compressImageFile(file);
      if (currentScanId !== scanIdRef.current) return;

      const dupMsg = await findDuplicateEvidenceMessage({
        dataUrl: compressed.dataUrl,
        raidLogs,
      });
      if (dupMsg) {
        onNotify({ type: "error", text: dupMsg });
        return;
      }
      setEvidenceDataUrl(compressed.dataUrl);
      setEvidenceName(compressed.fileName);
      void cropBottomRightDataUrl(compressed.dataUrl, "bottom-right-clock", 3.5, true).then((c) => setHudCropPreviewUrl(c.dataUrl)).catch(() => {});
      setHudCropPreviewUrl("");
      setDateCheck({ status: "scanning" });

      const currentToday = getTodayBangkokDate();
      const hudCropped = await cropBottomRightDataUrl(compressed.dataUrl, "bottom-right-clock", 3.5, true).catch(() => null);
      if (hudCropped?.dataUrl) setHudCropPreviewUrl(hudCropped.dataUrl);
      const ocrTargetUrl = hudCropped?.dataUrl || compressed.dataUrl;
      const verified = await verifyImageDateMatchesToday(ocrTargetUrl, currentToday, { allowClockFallback: false });
      if (currentScanId !== scanIdRef.current) return;

      const multiResult = await verifyEvidenceWithAllMethods({
        file,
        ocrTargetUrl,
        expectedDate: currentToday,
        ocrCheck: verified,
      });
      if (currentScanId !== scanIdRef.current) return;
      setDateCheck(toImageDateCheckFromMulti(multiResult, verified));

      if (verified.status === "matched") {
        onNotify({
          type: "success",
          text: `ตรวจวันในรูปผ่านแล้ว (${currentToday}) พร้อมบันทึกและนับคะแนน`,
        });
      } else {
        const mismatchDate = "detectedDate" in verified ? verified.detectedDate : null;
        onNotify({
          type: "error",
          text: mismatchDate
            ? `วันในรูป (${mismatchDate}) ไม่ตรงกับวันนี้ (${currentToday}) ระบบจะไม่นับครับ`
            : `อ่านวันเดือนปีในรูปไม่พบ (ต้องตรงกับ ${currentToday}) ระบบจะไม่นับครับ`,
        });
      }
    } catch (err) {
      if (currentScanId !== scanIdRef.current) return;
      setDateCheck({ status: "idle" });
      onNotify({
        type: "error",
        text: err instanceof Error ? err.message : "อ่านไฟล์รูปไม่สำเร็จ",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUploadEvidence) {
      onNotify({
        type: "error",
        text: "ต้องเข้าสู่ระบบ (Log in) ก่อนจึงจะส่งรูปหลักฐานได้ครับ",
      });
      return;
    }

    const currentToday = getTodayBangkokDate();
    const detectedIso =
      dateCheck.status === "matched"
        ? normalizeToIsoDate(dateCheck.detectedDate, currentToday) ?? currentToday
        : null;
    if (!evidenceDataUrl || !detectedIso || detectedIso !== currentToday) {
      onNotify({
        type: "error",
        text: `ต้องแนบรูปที่มีวันเดือนปีตรงกับวันนี้ (${currentToday}) เท่านั้น ระบบจึงจะนับให้ครับ`,
      });
      return;
    }

    const participants =
      selectedIds.length > 0
        ? selectedIds
        : session.memberId
          ? [session.memberId]
          : members.map((m) => m.id);

    const newLog: RaidLogRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      date: currentToday,
      result,
      participantIds: participants,
      lootNote: lootNote.trim() || "-",
      evidenceDataUrl,
      evidenceName,
      createdAt: new Date().toISOString(),
    };

    setRaidLogs((prev) => [newLog, ...prev]);
    setLootNote("");
    setEvidenceDataUrl(undefined);
    setEvidenceName(undefined);
    setDateCheck({ status: "idle" });
    onNotify({ type: "success", text: `บันทึกหลักฐาน ${type} และนับคะแนนเรียบร้อยแล้ว` });
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    let nextLogs: RaidLogRecord[] = [];
    setRaidLogs((prev) => {
      nextLogs = prev.filter((item) => item.id !== id);
      return nextLogs;
    });
    try {
      const rawLocal = window.localStorage.getItem("gang_dashboard_state_v1");
      if (rawLocal) {
        const parsed = JSON.parse(rawLocal) as Record<string, unknown>;
        parsed.raidLogs = nextLogs;
        window.localStorage.setItem("gang_dashboard_state_v1", JSON.stringify(parsed));
      }
    } catch {
      // ignore storage errors
    }
    if (supabaseConfig?.enabled && supabaseConfig.url && supabaseConfig.anonKey) {
      try {
        const current = await pullFromSupabase(supabaseConfig);
        await pushToSupabase(
          supabaseConfig,
          current?.account ?? ({} as never),
          current?.members ?? members,
          current?.checkIns ?? [],
          nextLogs,
          current?.leaveLogs ?? [],
          current?.resources ?? [],
          current?.resourceLogs ?? [],
          current?.resourceRequests ?? []
        );
      } catch {
        onNotify({ type: "error", text: "ลบในจอแล้ว แต่ซิงก์ขึ้น Supabase ไม่สำเร็จ" });
        return;
      }
    }
    onNotify({ type: "success", text: "ลบรายการงัดร้านเรียบร้อยแล้ว" });
  };

  const countsByType = useMemo(() => {
    const map: Record<RaidLogRecord["type"], number> = {
      Airdrop: 0,
      งัดร้าน: 0,
      งัดธนาคาร: 0,
      งัดร้านปืน: 0,
    };
    for (const r of raidLogs) {
      map[r.type] = (map[r.type] || 0) + 1;
    }
    return map;
  }, [raidLogs]);

  const visibleLogs = useMemo(() => {
    if (filterType === "ทั้งหมด") return raidLogs;
    return raidLogs.filter((r) => r.type === filterType);
  }, [raidLogs, filterType]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {RAID_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType((prev) => (prev === t ? "ทั้งหมด" : t))}
            className={`rounded-xl border p-4 text-left transition-colors ${
              filterType === t
                ? "border-red-500/60 bg-red-500/15"
                : "border-zinc-800 bg-zinc-900/70 hover:border-zinc-700"
            }`}
          >
            <div className="text-xs text-zinc-400">{t}</div>
            <div className="mt-1 text-2xl font-bold text-white">{countsByType[t]} ครั้ง</div>
          </button>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-lg font-bold text-white">
            <Crosshair className="h-5 w-5 text-red-400" />
            <span>บันทึกหลักฐานแยกหมวด (ตรวจวันในรูปก่อนนับคะแนน)</span>
          </h3>
          {!canUploadEvidence && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
              <Lock className="h-3.5 w-3.5" />
              กรุณา Log in ก่อนส่งรูป
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">ประเภทงาน</label>
            <select
              disabled={!canUploadEvidence}
              value={type}
              onChange={(e) => setType(e.target.value as RaidLogRecord["type"])}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-50"
            >
              {RAID_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">วันที่ในเว็บ (เรียลไทม์)</label>
            <input
              type="date"
              readOnly
              min={today}
              max={today}
              disabled={!canUploadEvidence}
              value={today}
              className="w-full cursor-not-allowed rounded-lg border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-zinc-300 focus:outline-none disabled:opacity-50"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">ผลลัพธ์</label>
            <select
              disabled={!canUploadEvidence}
              value={result}
              onChange={(e) => setResult(e.target.value as RaidLogRecord["result"])}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-50"
            >
              <option value="ชนะ">ชนะ</option>
              <option value="แพ้">แพ้</option>
              <option value="ถอนตัว">ถอนตัว</option>
            </select>
          </div>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm text-zinc-400">
              ผู้เข้าร่วมงาน ({selectedIds.length} คน) — ใช้คิดคะแนนรางวัลสิ้นเดือน
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!canUploadEvidence}
                onClick={selectAllParticipants}
                className="rounded bg-zinc-800 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-700 disabled:opacity-40"
              >
                เลือกทั้งหมด
              </button>
              <button
                type="button"
                disabled={!canUploadEvidence}
                onClick={() => setSelectedIds([])}
                className="rounded bg-zinc-800 px-2.5 py-1 text-xs text-zinc-400 hover:bg-zinc-700 disabled:opacity-40"
              >
                ล้าง
              </button>
            </div>
          </div>
          {members.length === 0 ? (
            <p className="text-xs text-zinc-500">ยังไม่มีสมาชิกในระบบ</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {members.map((m) => {
                const checked = selectedIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!canUploadEvidence}
                    onClick={() => toggleParticipant(m.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                      checked
                        ? "border-red-500/50 bg-red-500/20 text-red-200"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700"
                    }`}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">
              แนบรูปหลักฐาน (ต้องมีวันตรงกับ {today})
            </label>
            <label
              className={`flex items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-3 text-sm transition-colors ${
                canUploadEvidence
                  ? "cursor-pointer border-zinc-700 bg-zinc-950 text-zinc-200 hover:border-red-500"
                  : "cursor-not-allowed border-zinc-800 bg-zinc-950/60 text-zinc-500"
              }`}
            >
              <Upload className="h-4 w-4" />
              <span>
                {evidenceName || (canUploadEvidence ? "เลือกรูปภาพ" : "ล็อกอยู่ (ต้อง Log in)")}
              </span>
              <input
                type="file"
                accept="image/*"
                disabled={!canUploadEvidence}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="mb-1.5 block text-sm text-zinc-400">หมายเหตุ (ไม่บังคับ)</label>
            <input
              type="text"
              disabled={!canUploadEvidence}
              placeholder="เพิ่มเติม (ถ้ามี)"
              value={lootNote}
              onChange={(e) => setLootNote(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-white focus:border-red-500 focus:outline-none disabled:opacity-50"
            />
          </div>
        </div>

        <DateVerifyBanner dateCheck={dateCheck} expectedDate={today} />

        {evidenceDataUrl && (
          <div className="grid gap-3 md:grid-cols-3">
            <img
              src={evidenceDataUrl}
              alt="HUD Full"
              className="max-h-56 w-full rounded-lg border border-zinc-800 bg-black/60 object-contain md:col-span-2"
            />
            <div className="flex flex-col justify-between rounded-lg border border-zinc-800 bg-black/60 p-3">
              <div className="text-xs font-medium text-zinc-400">HUD Crop (19 Dec)</div>
              {hudCropPreviewUrl ? (
                <img
                  src={hudCropPreviewUrl}
                  alt="HUD Crop"
                  className="mt-2 max-h-40 w-full rounded border border-zinc-700 bg-zinc-950 object-contain"
                />
              ) : (
                <div className="mt-2 flex h-32 items-center justify-center rounded border border-dashed border-zinc-700 text-xs text-zinc-500">
                  Scanning...
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!canSaveRaid}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>บันทึกหลักฐาน</span>
          </button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900 px-6 py-4">
          <h3 className="font-semibold text-white">
            ประวัติแยกหมวด ({visibleLogs.length}) — {filterType}
          </h3>
          {filterType !== "ทั้งหมด" && (
            <button
              type="button"
              onClick={() => setFilterType("ทั้งหมด")}
              className="text-xs text-red-400 hover:underline"
            >
              ดูทั้งหมด
            </button>
          )}
        </div>
        <div className="divide-y divide-zinc-800/60">
          {visibleLogs.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-zinc-500">ยังไม่มีรายการ</div>
          ) : (
            visibleLogs.map((log) => {
              const names = log.participantIds
                .map((id) => members.find((m) => m.id === id)?.name)
                .filter(Boolean);
              return (
                <div key={log.id} className="flex items-center justify-between gap-4 px-6 py-4">
                  <div className="text-sm">
                    <div className="font-medium text-white">
                      <span className="mr-2 rounded bg-red-500/15 px-2 py-0.5 text-xs text-red-300">
                        {log.type}
                      </span>
                      {log.date} •{" "}
                      <span
                        className={
                          log.result === "ชนะ"
                            ? "text-emerald-400"
                            : log.result === "แพ้"
                              ? "text-red-400"
                              : "text-amber-400"
                        }
                      >
                        {log.result}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      ผู้เข้าร่วม {names.length} คน
                      {names.length > 0 ? `: ${names.join(", ")}` : ""}
                      {log.evidenceName ? ` • ไฟล์: ${log.evidenceName}` : ""}
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(log.id)}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function DateVerifyBanner({
  dateCheck,
  expectedDate,
}: {
  dateCheck: ImageDateCheck;
  expectedDate: string;
}) {
  if (dateCheck.status === "idle") {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 px-4 py-2.5 text-xs text-zinc-400">
        ต้องแนบรูปที่มีวันเดือนปีตรงกับวันนี้ ({expectedDate}) ระบบจึงจะบันทึกและนับคะแนนให้
      </div>
    );
  }

  if (dateCheck.status === "scanning") {
    return (
      <div className="rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-xs text-zinc-200">
        กำลังตรวจวันเดือนปีในรูปด้วย OCR...
      </div>
    );
  }

  if (dateCheck.status === "matched") {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <span>ตรงกับวันในเว็บ ({dateCheck.detectedDate}) — ผ่านการตรวจและพร้อมนับคะแนน</span>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        <div className="font-semibold">
          ไม่นับคะแนน:{" "}
          {dateCheck.detectedDate
            ? `วันในรูปคือ ${dateCheck.detectedDate} แต่ในเว็บคือ ${expectedDate}`
            : `อ่านวันเดือนปีในรูปไม่พบ (ต้องการ ${expectedDate})`}
        </div>
        {dateCheck.rawText && (
          <div className="mt-0.5 text-[11px] text-red-200/70">
            OCR อ่านได้: {dateCheck.rawText.replace(/\s+/g, " ").slice(0, 120)}
          </div>
        )}
      </div>
    </div>
  );
}
export function AttendanceSummaryDashboard({
  members,
  checkIns,
  raidLogs,
  setCheckIns,
  setRaidLogs,
  archives,
  setArchives,
  session,
  onNotify,
  onAfterArchiveReset,
}: {
  members: Member[];
  checkIns: CheckInRecord[];
  raidLogs: RaidLogRecord[];
  setCheckIns: React.Dispatch<React.SetStateAction<CheckInRecord[]>>;
  setRaidLogs: React.Dispatch<React.SetStateAction<RaidLogRecord[]>>;
  archives: MonthlyArchiveRecord[];
  setArchives: React.Dispatch<React.SetStateAction<MonthlyArchiveRecord[]>>;
  session: UserSession;
  onNotify: NotifyFn;
  onAfterArchiveReset?: (payload: {
    monthKey: string;
    archive: MonthlyArchiveRecord;
  }) => Promise<void> | void;
}) {
  const currentMonth = getCurrentBangkokMonthKey();
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [activeArchiveId, setActiveArchiveId] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const isAdmin = Boolean(session.authenticated) && session.role === "Admin";

  const monthOptions = useMemo(() => {
    const keys = new Set<string>([currentMonth]);
    for (const c of checkIns) {
      if (c.date) keys.add(getMonthKeyFromDate(c.date));
    }
    for (const r of raidLogs) {
      if (r.date) keys.add(getMonthKeyFromDate(r.date));
    }
    for (const a of archives) {
      if (a.monthKey) keys.add(a.monthKey);
    }
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [currentMonth, checkIns, raidLogs, archives]);

  const filteredCheckIns = useMemo(() => {
    if (selectedMonth === "all") return checkIns;
    return checkIns.filter((c) => getMonthKeyFromDate(c.date) === selectedMonth);
  }, [checkIns, selectedMonth]);

  const filteredRaidLogs = useMemo(() => {
    if (selectedMonth === "all") return raidLogs;
    return raidLogs.filter((r) => getMonthKeyFromDate(r.date) === selectedMonth);
  }, [raidLogs, selectedMonth]);

  const summaryByType = useMemo(() => {
    const base: Record<RaidLogRecord["type"], { total: number; win: number }> = {
      Airdrop: { total: 0, win: 0 },
      งัดร้าน: { total: 0, win: 0 },
      งัดธนาคาร: { total: 0, win: 0 },
      งัดร้านปืน: { total: 0, win: 0 },
    };
    for (const r of filteredRaidLogs) {
      base[r.type].total += 1;
      if (r.result === "ชนะ") base[r.type].win += 1;
    }
    return base;
  }, [filteredRaidLogs]);

  const rankedStats = useMemo(() => {
    const rows = members.map((m) => {
      const checkInCount = filteredCheckIns.filter((c) => c.memberId === m.id).length;
      const joinedRaids = filteredRaidLogs.filter((r) => r.participantIds.includes(m.id));
      const byType: Record<RaidLogRecord["type"], number> = {
        Airdrop: 0,
        งัดร้าน: 0,
        งัดธนาคาร: 0,
        งัดร้านปืน: 0,
      };
      let winCount = 0;

      for (const r of joinedRaids) {
        byType[r.type] = (byType[r.type] || 0) + 1;
        if (r.result === "ชนะ") winCount += 1;
      }

      const score = checkInCount + joinedRaids.length;

      return {
        member: m,
        checkInCount,
        totalRaids: joinedRaids.length,
        winCount,
        score,
        byType,
      };
    });

    return rows.sort(
      (a, b) =>
        b.score - a.score ||
        b.totalRaids - a.totalRaids ||
        b.checkInCount - a.checkInCount ||
        a.member.name.localeCompare(b.member.name)
    );
  }, [members, filteredCheckIns, filteredRaidLogs]);

  const handleResetMonth = async () => {
    if (!isAdmin || isResetting) return;

    const targetMonth = selectedMonth === "all" ? currentMonth : selectedMonth;
    const ok = window.confirm(
      `ยืนยันเก็บประวัติและรีเซ็ตคะแนนรอบ ${formatMonthLabel(targetMonth)} ใช่ไหม?\n` +
        `ระบบจะบันทึกสรุป Top 3 ลงคลังประวัติก่อน แล้วล้างเช็คชื่อและหลักฐานของรอบนี้ (รายชื่อสมาชิกยังอยู่ครบ)`
    );
    if (!ok) return;

    setIsResetting(true);
    try {
      const monthCheckIns = checkIns.filter((c) => getMonthKeyFromDate(c.date) === targetMonth);
      const monthRaids = raidLogs.filter((r) => getMonthKeyFromDate(r.date) === targetMonth);

      const countsByType: Record<RaidLogRecord["type"], number> = {
        Airdrop: 0,
        งัดร้าน: 0,
        งัดธนาคาร: 0,
        งัดร้านปืน: 0,
      };
      for (const r of monthRaids) {
        countsByType[r.type] = (countsByType[r.type] || 0) + 1;
      }

      const top3 = members
        .map((m) => {
          const cCount = monthCheckIns.filter((c) => c.memberId === m.id).length;
          const rList = monthRaids.filter((r) => r.participantIds.includes(m.id));
          return {
            memberId: m.id,
            name: m.name,
            score: cCount + rList.length,
            checkInCount: cCount,
            totalRaids: rList.length,
          };
        })
        .sort((a, b) => b.score - a.score || b.totalRaids - a.totalRaids)
        .slice(0, 3)
        .map((item, i) => ({ rank: i + 1, ...item }));

      const archiveEntry: MonthlyArchiveRecord = {
        id: `archive-${targetMonth}-${Date.now()}`,
        monthKey: targetMonth,
        archivedAt: new Date().toISOString(),
        archivedBy: session.role || "Admin",
        totalCheckIns: monthCheckIns.length,
        totalRaids: monthRaids.length,
        countsByType,
        top3,
      };

      setArchives((prev) => [archiveEntry, ...prev]);
      setCheckIns((prev) => prev.filter((c) => getMonthKeyFromDate(c.date) !== targetMonth));
      setRaidLogs((prev) => prev.filter((r) => getMonthKeyFromDate(r.date) !== targetMonth));
      setSelectedMonth(currentMonth);
      setActiveArchiveId(archiveEntry.id);

      if (onAfterArchiveReset) {
        await onAfterArchiveReset({ monthKey: targetMonth, archive: archiveEntry });
      }

      onNotify({
        type: "success",
        text: `เก็บประวัติรอบ ${formatMonthLabel(targetMonth)} และรีเซ็ตคะแนนเริ่มรอบใหม่แล้ว`,
      });
    } finally {
      setIsResetting(false);
    }
  };

  const handleDeleteArchive = (archiveId: string) => {
    if (!isAdmin) return;
    const ok = window.confirm("ต้องการลบรายการคลังประวัติรอบเดือนนี้ใช่ไหม?");
    if (!ok) return;
    setArchives((prev) => prev.filter((a) => a.id !== archiveId));
    if (activeArchiveId === archiveId) setActiveArchiveId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-4 text-sm text-amber-200">
        <div className="flex items-center gap-2.5">
          <Trophy className="h-5 w-5 shrink-0 text-amber-400" />
          <span className="font-semibold">
            ผู้ที่ได้คะแนนเยอะที่สุด 3 อันดับแรกจะได้รับของรางวัลแก๊ง
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-amber-200/80">รอบเดือน:</label>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-amber-500/30 bg-zinc-950 px-3 py-1.5 text-xs text-white focus:outline-none"
          >
            <option value="all">ทุกรอบเดือน</option>
            {monthOptions.map((key) => (
              <option key={key} value={key}>
                {formatMonthLabel(key)} ({key})
              </option>
            ))}
          </select>

          {isAdmin && (
            <button
              type="button"
              disabled={isResetting}
              onClick={handleResetMonth}
              className="rounded-lg border border-red-500/50 bg-red-600/20 px-3 py-1.5 text-xs font-semibold text-red-200 transition-colors hover:bg-red-600/35 disabled:opacity-50"
            >
              {isResetting ? "กำลังเก็บประวัติ..." : "เก็บประวัติ & รีเซ็ตรอบเดือน"}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {RAID_TYPES.map((t) => (
          <div key={t} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
            <p className="text-sm text-zinc-400">{t}</p>
            <p className="mt-1 text-2xl font-bold text-white">{summaryByType[t].total} ครั้ง</p>
            <p className="mt-0.5 text-xs text-emerald-400">ชนะ {summaryByType[t].win} ครั้ง</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900 px-6 py-4">
          <h3 className="flex items-center gap-2 text-lg font-bold text-white">
            <Medal className="h-5 w-5 text-amber-400" />
            <span>ตารางจัดอันดับคะแนน — {formatMonthLabel(selectedMonth)}</span>
          </h3>
          <span className="text-xs text-zinc-400">
            เช็คชื่อรอบนี้ {filteredCheckIns.length} ครั้ง • งาน {filteredRaidLogs.length} ครั้ง
          </span>
        </div>

        {rankedStats.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-zinc-500">ยังไม่มีรายชื่อสมาชิก</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-zinc-950/60 text-xs uppercase text-zinc-400">
                <tr>
                  <th className="px-6 py-3">อันดับ</th>
                  <th className="px-6 py-3">ชื่อในเมือง</th>
                  <th className="px-6 py-3 text-right">คะแนนรวม</th>
                  <th className="px-6 py-3 text-right">เช็คชื่อ</th>
                  <th className="px-6 py-3 text-right">Airdrop</th>
                  <th className="px-6 py-3 text-right">งัดร้าน</th>
                  <th className="px-6 py-3 text-right">งัดธนาคาร</th>
                  <th className="px-6 py-3 text-right">งัดร้านปืน</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {rankedStats.map((row, idx) => {
                  const rank = idx + 1;
                  const isTop3 = rank <= 3;
                  return (
                    <tr
                      key={row.member.id}
                      className={
                        isTop3 ? "bg-amber-500/5 hover:bg-amber-500/10" : "hover:bg-zinc-900/60"
                      }
                    >
                      <td className="px-6 py-3.5 font-bold">
                        <span
                          className={`inline-flex min-w-7 items-center justify-center rounded-full px-2 py-0.5 text-xs ${
                            rank === 1
                              ? "bg-amber-400/20 text-amber-300"
                              : rank === 2
                                ? "bg-zinc-300/20 text-zinc-200"
                                : rank === 3
                                  ? "bg-orange-500/20 text-orange-300"
                                  : "bg-zinc-800 text-zinc-400"
                          }`}
                        >
                          #{rank}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 font-semibold text-white">
                        {row.member.name}
                        {isTop3 && (
                          <span className="ml-2 rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                            รับรางวัลแก๊ง
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right text-base font-bold text-emerald-400">
                        {row.score}
                      </td>
                      <td className="px-6 py-3.5 text-right text-zinc-300">{row.checkInCount}</td>
                      <td className="px-6 py-3.5 text-right text-zinc-300">
                        {row.byType.Airdrop}
                      </td>
                      <td className="px-6 py-3.5 text-right text-zinc-300">
                        {row.byType["งัดร้าน"]}
                      </td>
                      <td className="px-6 py-3.5 text-right text-zinc-300">
                        {row.byType["งัดธนาคาร"]}
                      </td>
                      <td className="px-6 py-3.5 text-right text-zinc-300">
                        {row.byType["งัดร้านปืน"]}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-6 py-4">
          <h3 className="text-base font-bold text-white">
            คลังประวัติรอบเดือนที่เก็บไว้ ({archives.length})
          </h3>
          <span className="text-xs text-zinc-400">
            {isAdmin ? "โหมดแอดมิน (ดูและลบคลังได้)" : "โหมดสมาชิก (ดูประวัติได้อย่างเดียว)"}
          </span>
        </div>

        {archives.length === 0 ? (
          <div className="px-6 py-6 text-center text-sm text-zinc-500">
            ยังไม่มีประวัติรอบเดือนที่ถูกเก็บไว้
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/70">
            {archives.map((arc) => {
              const isOpen = activeArchiveId === arc.id;
              return (
                <div key={arc.id} className="px-6 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white">
                        รอบ {formatMonthLabel(arc.monthKey)} ({arc.monthKey})
                      </div>
                      <div className="text-xs text-zinc-400">
                        เช็คชื่อ {arc.totalCheckIns} ครั้ง • งาน {arc.totalRaids} ครั้ง • เก็บโดย{" "}
                        {arc.archivedBy}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveArchiveId(isOpen ? null : arc.id)}
                        className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200 hover:border-zinc-500"
                      >
                        {isOpen ? "ซ่อน Top 3" : "ดู Top 3"}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteArchive(arc.id)}
                          className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                          title="ลบคลังประวัติ"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {arc.top3.map((t) => (
                        <div
                          key={t.memberId}
                          className="rounded-lg border border-amber-500/25 bg-amber-500/5 px-3.5 py-2.5 text-xs"
                        >
                          <div className="font-semibold text-amber-200">
                            #{t.rank} {t.name}
                          </div>
                          <div className="mt-0.5 text-zinc-300">
                            คะแนนรวม {t.score} (เช็คชื่อ {t.checkInCount} • งาน {t.totalRaids})
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}