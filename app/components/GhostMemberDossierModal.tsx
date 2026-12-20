"use client";

import React, { useMemo } from "react";
import { X, Shield, Trophy, Swords, Package, CheckCircle2, Clock } from "lucide-react";
import { syncMemberAvatarToServer } from "../lib/memberAvatarSync";

export interface DossierDiscordProfile {
  id?: string;
  username?: string;
  globalName?: string | null;
  avatarUrl?: string | null;
}

export interface DossierMember {
  id: string | number;
  name: string;
  role?: string | null;
  rank?: string | null;
  status?: string | null;
  points?: number | null;
  discordAvatarUrl?: string | null;
  onAvatarUpdated?: (memberName: string, url: string) => void;
  discordAvatar?: string | null;
  avatarUrl?: string | null;
}

interface RaidLogLike {
  id?: string | number;
  type?: string | null;
  mode?: string | null;
  category?: string | null;
  result?: string | null;
  outcome?: string | null;
  won?: boolean | null;
  participants?: unknown;
  members?: unknown;
  createdAt?: string | null;
}

function includesMemberName(entry: RaidLogLike, memberName: string): boolean {
  const target = memberName.trim().toLowerCase();
  if (!target) return false;
  const rawList = [entry.participants, entry.members];
  for (const raw of rawList) {
    if (Array.isArray(raw)) {
      const hit = raw.some((item) => {
        if (typeof item === "string") return item.toLowerCase().includes(target);
        if (item && typeof item === "object") {
          const rec = item as Record<string, unknown>;
          const n = String(rec.name ?? rec.memberName ?? rec.username ?? "").toLowerCase();
          return n.includes(target);
        }
        return false;
      });
      if (hit) return true;
    } else if (typeof raw === "string" && raw.toLowerCase().includes(target)) {
      return true;
    }
  }
  return false;
}

function isWinEntry(entry: RaidLogLike): boolean {
  if (entry.won === true) return true;
  const text = `${entry.result ?? ""} ${entry.outcome ?? ""}`.toLowerCase();
  return text.includes("win") || text.includes("ชนะ") || text.includes("victory") || text.includes("success");
}

function classifyActivity(entry: RaidLogLike): "airdrop" | "shop" | "bank" | "gunshop" | "other" {
  const text = `${entry.type ?? ""} ${entry.mode ?? ""} ${entry.category ?? ""}`.toLowerCase();
  if (text.includes("airdrop") || text.includes("แอร์ดรอป")) return "airdrop";
  if (text.includes("gun") || text.includes("ปืน")) return "gunshop";
  if (text.includes("bank") || text.includes("ธนาคาร")) return "bank";
  if (text.includes("shop") || text.includes("ร้าน")) return "shop";
  return "other";
}

export function GhostMemberDossierModal({
  member,
  score = 0,
  rank,
  raidLogs = [],
  checkIns = [],
  discordAvatarUrl,
  onAvatarUpdated,
  discordProfile,
  onClose,
}: {
  member: DossierMember | null;
  score?: number;
  rank?: number;
  raidLogs?: unknown[];
  checkIns?: unknown[];
  discordAvatarUrl?: string | null;
  onAvatarUpdated?: (memberName: string, url: string) => void;
  discordProfile?: DossierDiscordProfile | null;
  onClose: () => void;
}) {
  const stats = useMemo(() => {
    const empty = {
      airdrop: { runs: 0, wins: 0 },
      shop: { runs: 0, wins: 0 },
      bank: { runs: 0, wins: 0 },
      gunshop: { runs: 0, wins: 0 },
      totalRuns: 0,
      totalWins: 0,
      checkInCount: 0,
    };
    if (!member) return empty;

    const logs = Array.isArray(raidLogs) ? (raidLogs as RaidLogLike[]) : [];
    for (const entry of logs) {
      if (!entry || typeof entry !== "object") continue;
      if (!includesMemberName(entry, member.name)) continue;

      const bucket = classifyActivity(entry);
      const won = isWinEntry(entry);
      empty.totalRuns += 1;
      if (won) empty.totalWins += 1;

      if (bucket === "airdrop") {
        empty.airdrop.runs += 1;
        if (won) empty.airdrop.wins += 1;
      } else if (bucket === "shop") {
        empty.shop.runs += 1;
        if (won) empty.shop.wins += 1;
      } else if (bucket === "bank") {
        empty.bank.runs += 1;
        if (won) empty.bank.wins += 1;
      } else if (bucket === "gunshop") {
        empty.gunshop.runs += 1;
        if (won) empty.gunshop.wins += 1;
      }
    }

    const checks = Array.isArray(checkIns) ? checkIns : [];
    const targetName = member.name.trim().toLowerCase();
    empty.checkInCount = checks.filter((item) => {
      if (!item || typeof item !== "object") return false;
      const rec = item as Record<string, unknown>;
      const n = String(rec.name ?? rec.memberName ?? rec.userName ?? "").toLowerCase();
      return n.includes(targetName);
    }).length;

    return empty;
  }, [member, raidLogs, checkIns]);

  if (!member) return null;

  const memberOwnAvatar =
    (typeof member.discordAvatarUrl === "string" && member.discordAvatarUrl.trim()) ||
    (typeof member.discordAvatar === "string" && member.discordAvatar.trim()) ||
    (typeof member.avatarUrl === "string" && member.avatarUrl.trim()) ||
    "";
    const [dispicInputOpen, setDispicInputOpen] = React.useState(false);
  const [dispicUrl, setDispicUrl] = React.useState("");
  const [dispicSaving, setDispicSaving] = React.useState(false);
  const [dispicMsg, setDispicMsg] = React.useState<string | null>(null);
  const [overrideAvatarUrl, setOverrideAvatarUrl] = React.useState<string | null>(null);
  const [avatarLoadFailed, setAvatarLoadFailed] = React.useState(false);

  React.useEffect(() => {
    setOverrideAvatarUrl(null);
    setDispicMsg(null);
    setDispicInputOpen(false);
  }, [member?.id, member?.name]);

  const handleSaveDispic = async () => {
    setDispicMsg(null);
    setDispicSaving(true);
    try {
      const targetName = String(member?.name || "").trim();
      const res = await syncMemberAvatarToServer({
        memberName: targetName,
        memberId: member?.id ?? null,
        avatarUrl: dispicUrl,
        source: "dispic",
      });
      if (!res.ok || !res.avatarUrl) {
        setDispicMsg(res.error || "ลิงก์ไม่ถูกต้อง");
        return;
      }
      setOverrideAvatarUrl(res.avatarUrl);
      setAvatarLoadFailed(false);
      setDispicMsg("ผูก Dispic สำเร็จแล้ว");
      setDispicInputOpen(false);
      onAvatarUpdated?.(targetName, res.avatarUrl);
    } finally {
      setDispicSaving(false);
    }
  };
const avatarSrc =
    memberOwnAvatar ||
    (typeof overrideAvatarUrl === "string" && overrideAvatarUrl.trim()) || (typeof discordAvatarUrl === "string" && discordAvatarUrl.trim()) ||
    "";

  const displayScore = typeof score === "number" && Number.isFinite(score) ? score : Number(member.points ?? 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-zinc-700/80 bg-zinc-950 text-zinc-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ส่วนหัวบัตรประชาชน */}
        <div className="flex items-center justify-between border-b border-zinc-800 bg-gradient-to-r from-rose-950/60 via-zinc-900 to-zinc-900 px-6 py-4">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-rose-300 uppercase">
            <Shield className="h-4 w-4" />
            <span>บัตรประจำตัวสมาชิกแก๊ง</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
            aria-label="ปิดบัตรประชาชน"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ตัวบัตร: รูป + ข้อมูลหลัก */}
        <div className="space-y-5 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-rose-500/50 bg-zinc-900">
              {avatarSrc ? (
                <img
                  key={`${String(member.id)}-${avatarSrc}`}
                  src={avatarSrc}
                  alt={member.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
              ) : (
                <Shield className="h-10 w-10 text-rose-300/80" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-xl font-bold text-white">{member.name}</h3>
                {rank && rank > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                    <Trophy className="h-3.5 w-3.5" />
                    อันดับ #{rank}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2 text-xs text-zinc-300">
                <span className="rounded-md bg-zinc-900 px-2.5 py-1 border border-zinc-800">
                  ตำแหน่ง: {member.role || member.rank || "สมาชิก"}
                </span>
                <span className="rounded-md bg-zinc-900 px-2.5 py-1 border border-zinc-800">
                  สถานะ: {member.status || "พร้อมใช้งาน"}
                </span>
                <span className="rounded-md bg-emerald-500/10 px-2.5 py-1 border border-emerald-500/30 text-emerald-300 font-semibold">
                  คะแนนรวม: {displayScore.toLocaleString()} pts
                </span>
              </div>
            </div>
          </div>

          {/* สรุปว่าเล่นอะไรได้เท่าไหร่แล้วบ้าง */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span className="font-semibold text-zinc-200">สถิติการเล่นที่ทำได้แล้ว</span>
              <span>
                ลงทั้งหมด {stats.totalRuns} ครั้ง · ชนะ {stats.totalWins} ครั้ง
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-3">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <Package className="h-3.5 w-3.5 text-sky-400" />
                  <span>Airdrop</span>
                </div>
                <div className="mt-1.5 text-lg font-bold text-white">{stats.airdrop.runs} ครั้ง</div>
                <div className="text-[11px] text-emerald-400">ชนะ {stats.airdrop.wins}</div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-3">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <Swords className="h-3.5 w-3.5 text-amber-400" />
                  <span>งัดร้าน</span>
                </div>
                <div className="mt-1.5 text-lg font-bold text-white">{stats.shop.runs} ครั้ง</div>
                <div className="text-[11px] text-emerald-400">ชนะ {stats.shop.wins}</div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-3">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <CheckCircle2 className="h-3.5 w-3.5 text-purple-400" />
                  <span>งัดธนาคาร</span>
                </div>
                <div className="mt-1.5 text-lg font-bold text-white">{stats.bank.runs} ครั้ง</div>
                <div className="text-[11px] text-emerald-400">ชนะ {stats.bank.wins}</div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-3">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <Clock className="h-3.5 w-3.5 text-rose-400" />
                  <span>งัดร้านปืน</span>
                </div>
                <div className="mt-1.5 text-lg font-bold text-white">{stats.gunshop.runs} ครั้ง</div>
                <div className="text-[11px] text-emerald-400">ชนะ {stats.gunshop.wins}</div>
              </div>
            </div>
          </div>

          {/* Footer เช็กอิน */}
          <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-4 py-2.5 text-xs text-zinc-300">
            <span>เช็กอินเข้าเมืองสะสม</span>
            <span className="font-semibold text-white">{stats.checkInCount} ครั้ง</span>
          </div>
        </div>
      </div>
    </div>
  );
}
