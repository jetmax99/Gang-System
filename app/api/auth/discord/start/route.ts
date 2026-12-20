import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const redirectUri =
    process.env.DISCORD_REDIRECT_URI || `${req.nextUrl.origin}/api/auth/discord/callback`;

  if (!clientId) {
    return NextResponse.json({ error: "Missing DISCORD_CLIENT_ID" }, { status: 500 });
  }

  const memberId = req.nextUrl.searchParams.get("memberId") || "";
  const state = crypto.randomBytes(16).toString("hex");

  const authUrl = new URL("https://discord.com/oauth2/authorize");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", "identify");
  authUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(authUrl.toString());
  const cookieOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: req.nextUrl.protocol === "https:",
    path: "/",
    maxAge: 60 * 10,
  };

  res.cookies.set("discord_oauth_state", state, cookieOpts);
  res.cookies.set("discord_link_member_id", memberId, cookieOpts);
  return res;
}