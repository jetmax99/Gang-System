"use client";

import React, { useMemo } from "react";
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
    (typeof memberRecord.discordAvatarUrl === "string" && memberRecord.discordAvatarUrl) ||
    (typeof memberRecord.discordAvatar === "string" && memberRecord.discordAvatar) ||
    (discordProfile?.avatarUrl &&
    (!memberRecord.discordId ||
      !discordProfile.id ||
      String(memberRecord.discordId) === String(discordProfile.id))
      ? discordProfile.avatarUrl
      : "");
  const winCount = raidItems.filter((h) => /ชนะ|win|victory/i.test(h.result || "")).length;
  const checkInCount = history.filter((h) => h.kind === "CHECKIN").length;
  const winRate = raidItems.length > 0 ? Math.round((winCount / raidItems.length) * 100) : 0;
  const cardCode = `GHOST-${String(member.id).slice(-4).padStart(4, "0")}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-5"
      onClick={onClose}
    >
      <div
        className="aegis-surface relative max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5 text-zinc-100 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-rose-500/40 bg-rose-950/50 text-rose-300">
              {memberDiscordAvatar ? (
                <img
                  src={memberDiscordAvatar}
                  alt={member.name}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
              ) : null}
              <Shield className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] tracking-[0.22em] text-rose-400">
                  CITIZEN / OPERATIVE ID
                </span>
                <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                  {cardCode}
                </span>
                {rank && rank <= 3 && (
                  <span className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                    TOP #{rank}
                  </span>
                )}
              </div>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                {member.name}
              </h2>
              <p className="text-xs text-zinc-400">
                ฉายา: <span className="text-zinc-200">{member.nickname || "-"}</span> · ตำแหน่ง:{" "}
                <span className="text-zinc-200">{member.position || member.role || "Member"}</span> · สิทธิ์:{" "}
                <span className="text-rose-300">{member.accountRole || "User"}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดโปรไฟล์"
            className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-zinc-400 transition hover:border-rose-500/50 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="aegis-tile p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <span>คะแนนรวม</span>
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold text-white">
              {score.toLocaleString()}
            </div>
          </div>

          <div className="aegis-tile p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <Swords className="h-3.5 w-3.5 text-rose-400" />
              <span>ลงงาน</span>
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold text-white">
              {raidItems.length} ครั้ง
            </div>
          </div>

          <div className="aegis-tile p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>อัตราชนะ</span>
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold text-emerald-300">
              {winRate}%
            </div>
          </div>

          <div className="aegis-tile p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <Clock className="h-3.5 w-3.5 text-sky-400" />
              <span>เช็คชื่อ</span>
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold text-white">
              {checkInCount} ครั้ง
            </div>
          </div>
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Package className="h-4 w-4 text-rose-400" />
              <span>ประวัติการเล่น & สิ่งที่ได้รับ</span>
            </h3>
            <span className="font-mono text-xs text-zinc-500">{history.length} รายการ</span>
          </div>

          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 bg-black/40 p-6 text-center text-xs text-zinc-500">
              ยังไม่มีบันทึกประวัติการเล่นหรือเช็คชื่อของสมาชิกคนนี้ในรอบนี้
            </div>
          ) : (
            <div className="space-y-2.5">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/[0.08] bg-black/45 p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          item.kind === "RAID"
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-sky-500/20 text-sky-300"
                        }`}
                      >
                        {item.kind}
                      </span>
                      <span className="font-semibold text-white">{item.title}</span>
                      {item.result && (
                        <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-zinc-200">
                          {item.result}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-zinc-500">{item.date}</span>
                  </div>

                  {(item.reward || item.note) && (
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-zinc-300">
                      {item.reward && (
                        <span>
                          <strong className="text-amber-300">ได้ของ:</strong> {item.reward}
                        </span>
                      )}
                      {item.note && (
                        <span>
                          <strong className="text-zinc-400">หมายเหตุ:</strong> {item.note}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
