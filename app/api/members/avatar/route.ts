import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !serviceKey) return null;
  return createClient(supabaseUrl, serviceKey);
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
    for (const row of data ?? []) {
      const url = typeof row.discord_avatar_url === "string" ? row.discord_avatar_url.trim() : "";
      if (!url) continue;
      if (row.member_key) avatars[String(row.member_key).trim().toLowerCase()] = url;
      if (row.member_name) avatars[String(row.member_name).trim().toLowerCase()] = url;
    }

    return NextResponse.json({ avatars, records: data ?? [] });
  } catch {
    return NextResponse.json({ error: "failed to load avatars" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = body?.action === "provision" ? "provision" : "link";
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

    if (!avatarUrl) {
      return NextResponse.json({ error: "missing discordAvatarUrl" }, { status: 400 });
    }

    const parsed = new URL(avatarUrl);
    if (parsed.protocol !== "https:") {
      return NextResponse.json({ error: "avatarUrl must use https" }, { status: 400 });
    }

    const { error } = await supabase
      .from("member_discord_avatars")
      .upsert(
        {
          member_key: memberKey,
          member_name: memberName || memberId,
          discord_user_id: discordUserId,
          discord_avatar_url: avatarUrl,
          link_status: "linked",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "member_key" }
      );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, memberKey, status: "linked" });
  } catch {
    return NextResponse.json({ error: "invalid request" }, { status: 400 });
  }
}