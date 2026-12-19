import { NextResponse } from "next/server";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const MAX_BASE64_CHARS = 7_500_000; // ~5.5 MB encoded

function extractSessionMemberId(req: Request): string | null {
  const headerMemberId = req.headers.get("x-session-member-id")?.trim();
  if (headerMemberId) return headerMemberId;

  const cookieHeader = req.headers.get("cookie") || "";
  const match = cookieHeader.match(/(?:member_id|session_member_id)=([^;]+)/i);
  if (match?.[1]) return decodeURIComponent(match[1]).trim();

  return null;
}

export async function POST(req: Request) {
  try {
    const webhookUrl = process.env.GOOGLE_DRIVE_WEBHOOK_URL;
    const token = process.env.GOOGLE_DRIVE_UPLOAD_TOKEN;

    if (!webhookUrl || !token) {
      return NextResponse.json(
        { ok: false, error: "Missing GOOGLE_DRIVE_WEBHOOK_URL or GOOGLE_DRIVE_UPLOAD_TOKEN" },
        { status: 500 }
      );
    }

    const sessionMemberId = extractSessionMemberId(req);
    if (!sessionMemberId) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized: missing session memberId" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
    }

    const mimeType = String(body.mimeType || "").toLowerCase();
    if (!ALLOWED_TYPES.has(mimeType)) {
      return NextResponse.json({ ok: false, error: "Unsupported image type" }, { status: 415 });
    }

    const rawBase64 = String(body.base64 || "").replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
    if (!rawBase64 || rawBase64.length > MAX_BASE64_CHARS) {
      return NextResponse.json({ ok: false, error: "Missing or oversized image" }, { status: 413 });
    }

    const category = typeof body.category === "string" && body.category.trim()
      ? body.category.trim().slice(0, 32)
      : "checkins";

    const upstream = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        memberId: sessionMemberId,
        category,
        mimeType,
        base64: rawBase64,
      }),
      redirect: "follow",
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok || data?.ok === false) {
      return NextResponse.json(
        { ok: false, error: data?.error || "Google Drive upload failed" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      fileId: data.fileId,
      fileName: data.fileName,
      folderPath: data.folderPath,
      webViewLink: data.webViewLink,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Upload error" },
      { status: 500 }
    );
  }
}