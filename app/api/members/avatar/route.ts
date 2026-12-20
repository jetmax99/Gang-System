import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !serviceKey) return null;
  return createClient(supabaseUrl, serviceKey);
}

function isSafeHttpsImageUrl(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const url = raw.trim();
  if (!url.startsWith("https://")) return false;
  if (/[<>\s"'`]/.test(url)) return false;
  if (/วางลิงก์|placeholder|example\.com|your-url/i.test(url)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ avatars: {}, records: [] });
    }

    const { data, error } = await supabase
      .from("member_discord_avatars")
      .select("member_key, member_name, discord_user_id, discord_avatar_url, link_status");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const avatars: Record<string, string> = {};
    const records = (data ?? []).map((row) => {
      const validUrl = isSafeHttpsImageUrl(row.discord_avatar_url) ? row.discord_avatar_url.trim() : null;
      return {
        ...row,
        discord_avatar_url: validUrl,
      };
    });

    for (const row of records) {
      if (!row.discord_avatar_url) continue;
      if (row.member_key) avatars[String(row.member_key).trim().toLowerCase()] = row.discord_avatar_url;
      if (row.member_name) avatars[String(row.member_name).trim().toLowerCase()] = row.discord_avatar_url;
    }

    return NextResponse.json({ avatars, records });
  } catch {
    return NextResponse.json({ error: "failed to load avatars" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = body?.action === "provision" ? "provision" : "link";
    const source = body?.source === "dispic" ? "dispic" : "discord";
    const memberName = typeof body?.memberName === "string" ? body.memberName.trim() : "";
    const memberId = body?.memberId != null ? String(body.memberId).trim() : "";
    const discordUserId = typeof body?.discordUserId === "string" ? body.discordUserId.trim() : null;
    const avatarUrl = typeof body?.discordAvatarUrl === "string" ? body.discordAvatarUrl.trim() : "";

    if (!memberName && !memberId) {
      return NextResponse.json({ error: "missing memberName or memberId" }, { status: 400 });
    }

    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ error: "supabase env missing" }, { status: 500 });
    }

    const memberKey = (memberName || memberId).toLowerCase();

    if (action === "provision") {
      const { error } = await supabase
        .from("member_discord_avatars")
        .upsert(
          {
            member_key: memberKey,
            member_name: memberName || memberId,
            link_status: "pending_link",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "member_key", ignoreDuplicates: true }
        );

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, memberKey, status: "pending_link" });
    }

    if (!isSafeHttpsImageUrl(avatarUrl)) {
      return NextResponse.json(
        { error: "invalid discordAvatarUrl (must be a direct https:// image URL)" },
        { status: 400 }
      );
    }

    const { error } = await supabase
      .from("member_discord_avatars")
      .upsert(
        {
          member_key: memberKey,
          member_name: memberName || memberId,
          discord_user_id: discordUserId,
          discord_avatar_url: avatarUrl,
          link_status: source === "dispic" ? "linked_dispic" : "linked",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "member_key" }
      );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, memberKey, status: source === "dispic" ? "linked_dispic" : "linked", avatarUrl });
  } catch {
    return NextResponse.json({ error: "invalid request" }, { status: 400 });
  }
}