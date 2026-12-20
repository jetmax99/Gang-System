import { NextResponse } from "next/server";

type NotifyBody = {
  title?: string;
  description?: string;
  color?: number;
  avatarUrl?: string;
};

export async function POST(req: Request) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl) {
    return NextResponse.json({ ok: false, skipped: true }, { status: 200 });
  }

  let body: NotifyBody;
  try {
    body = (await req.json()) as NotifyBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const embed: Record<string, unknown> = {
    title: String(body.title ?? "Ghostgang Update").slice(0, 256),
    description: String(body.description ?? "").slice(0, 2000),
    color: typeof body.color === "number" ? body.color : 0xdc2626,
    timestamp: new Date().toISOString(),
  };

  if (body.avatarUrl && body.avatarUrl.startsWith("https://")) {
    embed.thumbnail = { url: body.avatarUrl };
  }

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ embeds: [embed] }),
  });

  if (!res.ok) {
    return NextResponse.json({ ok: false, error: "Discord webhook failed" }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}