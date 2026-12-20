import { NextRequest, NextResponse } from "next/server";

type DiscordUser = {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  discriminator?: string;
};

function buildDiscordAvatarUrl(user: DiscordUser): string {
  if (user.avatar) {
    const ext = user.avatar.startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=256`;
  }
  const index =
    user.discriminator && user.discriminator !== "0"
      ? Number(user.discriminator) % 5
      : Number((BigInt(user.id) / BigInt("4194304")) % BigInt(6));
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const savedState = req.cookies.get("discord_oauth_state")?.value;
  const memberId = req.cookies.get("discord_link_member_id")?.value || "";

  const clientId = process.env.DISCORD_CLIENT_ID;
  const clientSecret = process.env.DISCORD_CLIENT_SECRET;
  const redirectUri =
    process.env.DISCORD_REDIRECT_URI || `${req.nextUrl.origin}/api/auth/discord/callback`;

  if (!code || !state || !savedState || state !== savedState || !clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/?discordError=invalid_state", req.nextUrl.origin));
  }

  const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(new URL("/?discordError=token_failed", req.nextUrl.origin));
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    return NextResponse.redirect(new URL("/?discordError=no_token", req.nextUrl.origin));
  }

  const meRes = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });

  if (!meRes.ok) {
    return NextResponse.redirect(new URL("/?discordError=user_failed", req.nextUrl.origin));
  }

  const discordUser = (await meRes.json()) as DiscordUser;
  const avatarUrl = buildDiscordAvatarUrl(discordUser);
  const discordUsername = discordUser.global_name || discordUser.username;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (supabaseUrl && serviceRoleKey) {
    const headers = {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    };

    const avatarPayload = {
      discord_id: discordUser.id,
      discord_user_id: discordUser.id,
      discord_username: discordUsername,
      avatar_url: avatarUrl,
      discord_avatar_url: avatarUrl,
      link_status: memberId ? "linked" : "pending",
      updated_at: new Date().toISOString(),
      ...(memberId ? { member_key: memberId } : {}),
    };

    // อัปเดตแถวเดิมก่อน ถ้าไม่พบค่อยแทรกใหม่ (เลี่ยง 42P10 กรณีไม่มี unique index)
    const patchAvatarRes = await fetch(
      `${supabaseUrl}/rest/v1/member_discord_avatars?discord_id=eq.${encodeURIComponent(discordUser.id)}`,
      { method: "PATCH", headers, body: JSON.stringify(avatarPayload) }
    ).catch(() => null);

    if (!patchAvatarRes || !patchAvatarRes.ok) {
      await fetch(`${supabaseUrl}/rest/v1/member_discord_avatars`, {
        method: "POST",
        headers,
        body: JSON.stringify(avatarPayload),
      }).catch(() => {});
    }

    if (memberId) {
      await fetch(
        `${supabaseUrl}/rest/v1/gang_members?id=eq.${encodeURIComponent(memberId)}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            updated_at: new Date().toISOString(),
          }),
        }
      ).catch(() => {});
    }
  }
const target = new URL("/", req.nextUrl.origin);
  target.searchParams.set("discordLinked", "1");
  if (memberId) target.searchParams.set("memberId", memberId);
  target.searchParams.set("discordId", discordUser.id);
  target.searchParams.set("discordUsername", discordUsername);
  target.searchParams.set("avatarUrl", avatarUrl);

  const res = NextResponse.redirect(target.toString());
  res.cookies.delete("discord_oauth_state");
  res.cookies.delete("discord_link_member_id");
  return res;
}