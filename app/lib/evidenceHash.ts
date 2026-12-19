export async function hashFileSha256(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashStringSha256(input: string): Promise<string> {
  const normalized = input.trim();
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function collectActiveEvidenceKeys(params: {
  checkIns?: Array<Record<string, unknown>>;
  raidLogs?: Array<Record<string, unknown>>;
  resourceLogs?: Array<Record<string, unknown>>;
  monthlyArchives?: Array<Record<string, unknown>>;
}): Set<string> {
  const keys = new Set<string>();
  const pools = [
    ...(params.checkIns ?? []),
    ...(params.raidLogs ?? []),
    ...(params.resourceLogs ?? []),
    ...(params.monthlyArchives ?? []),
  ];

  const scan = (val: unknown) => {
    if (!val) return;
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (/^[a-f0-9]{64}$/i.test(trimmed)) {
        keys.add(trimmed.toLowerCase());
      }
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val) scan(item);
      return;
    }
    if (typeof val === "object") {
      const obj = val as Record<string, unknown>;
      for (const field of ["evidenceHash", "imageHash", "sha256", "fileHash"]) {
        if (typeof obj[field] === "string" && obj[field].trim()) {
          keys.add(obj[field].trim().toLowerCase());
        }
      }
      if (typeof obj.evidenceDataUrl === "string" && obj.evidenceDataUrl.trim()) {
        keys.add(`dataurl:${obj.evidenceDataUrl.trim()}`);
      }
      for (const v of Object.values(obj)) {
        if (typeof v === "object" && v !== null) scan(v);
      }
    }
  };

  for (const row of pools) scan(row);
  return keys;
}