"use client";

import { useEffect, useState } from "react";
import { getMemberInitials, sanitizeAvatarUrl } from "../lib/avatar";

type MemberAvatarProps = {
  name?: string | null;
  avatarUrl?: string | null;
  className?: string;
};

export function MemberAvatar({ name, avatarUrl, className = "h-10 w-10 rounded-full" }: MemberAvatarProps) {
  const safeUrl = sanitizeAvatarUrl(avatarUrl);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [safeUrl]);

  if (safeUrl && !failed) {
    return (
      <img
        src={safeUrl}
        alt={name ? `${name} avatar` : "Member avatar"}
        className={`${className} object-cover`}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${className} inline-flex items-center justify-center bg-zinc-800 text-xs font-semibold text-zinc-200`}
    >
      {getMemberInitials(name)}
    </span>
  );
}