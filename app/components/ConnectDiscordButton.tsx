"use client";

import React from "react";

export type DiscordProfile = {
  id: string;
  username: string;
  globalName?: string | null;
  avatarUrl: string;
};

type Props = {
  role?: string | null;
  profile?: DiscordProfile | null;
  onDisconnected?: () => void;
};

export function ConnectDiscordButton({ role, profile, onDisconnected }: Props) {
  const normalizedRole = (role ?? "").toLowerCase();
  const canConnect = normalizedRole === "user" || normalizedRole === "admin";

  if (!canConnect) {
    return null;
  }

  const displayName = profile?.globalName || profile?.username;

  if (profile?.id) {
    return (
      <div className="inline-flex items-center gap-2 rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-3 py-1.5 text-sm text-indigo-100">
        <img
          src={profile.avatarUrl}
          alt={displayName || "Discord avatar"}
          className="h-6 w-6 rounded-full object-cover"
        />
        <span className="font-medium">{displayName}</span>
        <a
          href="/api/auth/discord/start"
          className="ml-1 rounded bg-indigo-500/25 px-2 py-0.5 text-xs text-indigo-200 hover:bg-indigo-500/40"
        >
          เปลี่ยนบัญชี
        </a>
        {onDisconnected && (
          <button
            type="button"
            onClick={onDisconnected}
            className="rounded px-1.5 py-0.5 text-xs text-zinc-300 hover:bg-white/10 hover:text-white"
          >
            ยกเลิก
          </button>
        )}
      </div>
    );
  }

  return (
    <a
      href="/api/auth/discord/start"
      className="inline-flex items-center gap-2 rounded-lg bg-[#5865F2] px-3.5 py-2 text-sm font-medium text-white shadow transition hover:bg-[#4752C4]"
    >
      <span>เชื่อม Discord</span>
    </a>
  );
}