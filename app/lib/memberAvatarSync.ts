export function isValidDispicOrHttpsImageUrl(raw: string): string | null {
  const url = String(raw || "").trim();
  if (!url.startsWith("https://")) return null;
  if (/[<>\s"'`]/.test(url)) return null;
  if (/วางลิงก์|placeholder|example\.com|your-url/i.test(url)) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function buildDiscordAvatarUrl(profile: {
  id?: string | null;
  avatar?: string | null;
  avatarUrl?: string | null;
  avatar_url?: string | null;
} | null | undefined): string | null {
  if (!profile) return null;
  const direct =
    isValidDispicOrHttpsImageUrl(profile.avatarUrl || "") ||
    isValidDispicOrHttpsImageUrl(profile.avatar_url || "");
  if (direct) return direct;

  const userId = String(profile.id || "").trim();
  const hash = String(profile.avatar || "").trim();
  if (!userId || !hash) return null;
  if (hash.startsWith("https://")) {
    return isValidDispicOrHttpsImageUrl(hash);
  }
  const ext = hash.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${userId}/${hash}.${ext}?size=256`;
}

export async function syncMemberAvatarToServer(params: {
  memberName: string;
  memberId?: string | number | null;
  discordUserId?: string | null;
  avatarUrl: string;
  source: "discord" | "dispic";
}): Promise<{ ok: boolean; avatarUrl?: string; error?: string }> {
  const cleanUrl = isValidDispicOrHttpsImageUrl(params.avatarUrl);
  if (!cleanUrl) {
    return { ok: false, error: "ลิงก์รูปต้องเป็น https:// แบบลิงก์ตรง และห้ามเป็นข้อความตัวอย่าง" };
  }

  const res = await fetch("/api/members/avatar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "link",
      source: params.source,
      memberName: params.memberName,
      memberId: params.memberId ?? null,
      discordUserId: params.discordUserId ?? null,
      discordAvatarUrl: cleanUrl,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: data?.error || "บันทึกไม่สำเร็จ" };
  }
  return { ok: true, avatarUrl: cleanUrl };
}