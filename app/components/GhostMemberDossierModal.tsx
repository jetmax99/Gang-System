"use client";

import React, { useEffect, useMemo, useState } from "react";
import { MemberAvatar } from "./MemberAvatar";
import { X, Shield, Trophy, CheckCircle2, Swords, Package, Clock } from "lucide-react";

export interface DossierDiscordProfile {
  id?: string;
  username?: string;
  globalName?: string | null;
  avatarUrl?: string;
}
export interface DossierMember {
  id: string | number;
  name: string;
  nickname?: string;
  role?: string;
  position?: string;
  status?: string;
  accountRole?: string;
  dailyHours?: number;
  weeklyHours?: number;
  monthlyHours?: number;
}

export interface DossierHistoryItem {
  id: string;
  kind: "RAID" | "CHECKIN";
  title: string;
  result?: string;
  reward?: string;
  note?: string;
  date: string;
}

function pickStr(obj: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (Array.isArray(v) && v.length > 0) return v.map(String).join(", ");
  }
  return "";
}

function matchesMember(record: Record<string, unknown>, memberName: string): boolean {
  const target = memberName.trim().toLowerCase();
  if (!target) return false;
  const fields = [
    record.memberName,
    record.actor,
    record.name,
    record.playerName,
    record.userName,
    record.createdBy,
  ];
  if (fields.some((f) => typeof f === "string" && f.toLowerCase().includes(target))) {
    return true;
  }
  const listFields = [record.participants, record.members, record.attendees, record.players];
  for (const lf of listFields) {
    if (Array.isArray(lf) && lf.some((x) => String(x).toLowerCase().includes(target))) {
      return true;
    }
  }
  return false;
}

export function GhostMemberDossierModal({
  member,
  score,
  rank,
  raidLogs,
  checkIns,
  discordProfile,
  onClose,
}: {
  member: DossierMember | null;
  score: number;
  rank?: number;
  raidLogs: unknown[];
  checkIns: unknown[];
  onClose: () => void;
  discordProfile?: DossierDiscordProfile | null;
}) {
  const history = useMemo<DossierHistoryItem[]>(() => {
    if (!member) return [];
    const items: DossierHistoryItem[] = [];

    for (let i = 0; i < raidLogs.length; i++) {
      const r = (raidLogs[i] ?? {}) as Record<string, unknown>;
      if (!matchesMember(r, member.name)) continue;
      const job = pickStr(r, ["type", "category", "jobType", "mode"]) || "ภารกิจ";
      const result = pickStr(r, ["result", "outcome", "status"]);
      const reward = pickStr(r, ["reward", "loot", "items", "prize", "drops"]);
      const note = pickStr(r, ["note", "remark", "notes", "detail"]);
      const date = pickStr(r, ["date", "raidDate", "createdAt", "timestamp", "time"]) || "-";
      items.push({
        id: String(r.id ?? `raid-${i}`),
        kind: "RAID",
        title: job,
        result,
        reward,
        note,
        date,
      });
    }

    for (let i = 0; i < checkIns.length; i++) {
      const c = (checkIns[i] ?? {}) as Record<string, unknown>;
      if (!matchesMember(c, member.name)) continue;
      const action = pickStr(c, ["action", "type", "status"]) || "CHECK-IN";
      const note = pickStr(c, ["note", "remark"]);
      const date = pickStr(c, ["date", "createdAt", "timestamp", "time"]) || "-";
      items.push({
        id: String(c.id ?? `ci-${i}`),
        kind: "CHECKIN",
        title: `เช็คชื่อ (${action})`,
        date,
        note,
      });
    }

    return items.slice(0, 30);
  }, [member, raidLogs, checkIns]);

  if (!member) return null;

  const raidItems = history.filter((h) => h.kind === "RAID");
  const memberRecord = member as unknown as Record<string, unknown>;
  const memberDiscordAvatar =
    (typeof memberRecord.discordAvatarUrl === "string" && memberRecord.discordAvatarUrl.trim()) ||
    (typeof memberRecord.discordAvatar === "string" && memberRecord.discordAvatar.trim()) ||
    (typeof memberRecord.avatarUrl === "string" && memberRecord.avatarUrl.trim()) ||
    (discordProfile?.avatarUrl && discordProfile.avatarUrl.trim()) ||
    "";
  const [avatarFailed, setAvatarFailed] = useState(false);
  useEffect(() => {
    setAvatarFailed(false);
  }, [member?.id, memberDiscordAvatar]);
}
