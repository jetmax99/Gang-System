export function sanitizeAvatarUrl(raw?: string | null): string | null {
  const value = String(raw ?? "").trim();
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function getMemberInitials(name?: string | null): string {
  const clean = String(name ?? "").trim();
  if (!clean) return "G";
  const parts = clean.split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "G";
}