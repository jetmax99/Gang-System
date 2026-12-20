"use client";

import React, { useState } from "react";

export type GhostJobType = "airdrop" | "shop" | "bank" | "gunshop";

export interface GhostLeaderItem {
  id: string;
  name: string;
  score: number;
  steamLinked?: boolean;
}

export interface GhostTimelineItem {
  id: string;
  actor: string;
  action: "IN" | "OUT";
  time: string;
}

export function GhostPinModal({
  open,
  onSubmit,
}: {
  open: boolean;
  onSubmit: (cityName: string, pin: string) => void;
}) {
  const [cityName, setCityName] = useState("");
  const [pin, setPin] = useState("");

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="ghost-hud-pro w-full max-w-sm rounded-2xl border border-red-500/40 p-5 text-zinc-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-800 pb-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-red-400">
              TACTICAL AUTH // V3
            </p>
            <h2 className="text-lg font-bold">เข้าสู่ระบบ GANG HQ</h2>
          </div>
          <span className="rounded-md border border-red-500/30 bg-red-500/15 px-2 py-0.5 font-mono text-xs text-red-300">
            PIN 4
          </span>
        </div>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit(cityName.trim(), pin.trim());
          }}
        >
          <div>
            <label className="mb-1 block text-xs text-zinc-400">ชื่อในเมือง</label>
            <input
              value={cityName}
              onChange={(e) => setCityName(e.target.value)}
              placeholder="เช่น Arm Ghost"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-sm outline-none transition focus:border-red-500"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">PIN 4 หลัก</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-center text-sm tracking-[0.5em] outline-none transition focus:border-red-500"
              required
            />
          </div>
          <button
            type="submit"
            className="ghost-conic-btn w-full rounded-xl py-2.5 text-sm font-bold text-white"
          >
            ยืนยันตัวตน
          </button>
        </form>
      </div>
    </div>
  );
}

export function GhostCheckInBar({
  checkedIn,
  steamLinked,
  onToggle,
  timeline,
}: {
  checkedIn: boolean;
  steamLinked?: boolean;
  onToggle: () => void;
  timeline: GhostTimelineItem[];
}) {
  return (
    <section className="ghost-hud-pro rounded-2xl border border-zinc-800/90 p-4 text-zinc-100">
      <div className="pointer-events-none absolute left-2 top-2 h-2.5 w-2.5 border-l-2 border-t-2 border-red-500/70" />
      <div className="pointer-events-none absolute bottom-2 right-2 h-2.5 w-2.5 border-b-2 border-r-2 border-red-500/70" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`ghost-ping-dot h-2.5 w-2.5 rounded-full ${
              checkedIn ? "bg-emerald-400 text-emerald-400" : "bg-red-500 text-red-500"
            }`}
          />
          <span className="text-sm font-bold tracking-wide">
            {checkedIn ? "อยู่ในเมือง (Checked-In)" : "นอกเมือง (Checked-Out)"}
          </span>
          <span
            className={`rounded-md px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
              steamLinked
                ? "border border-sky-500/35 bg-sky-500/15 text-sky-300"
                : "border border-zinc-700/80 bg-zinc-900/90 text-zinc-400"
            }`}
          >
            {steamLinked ? "Steam Linked" : "Steam Offline"}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggle}
          className={`rounded-xl px-4 py-2 text-xs font-extrabold tracking-wider ${
            checkedIn
              ? "ghost-job-card border border-red-400/50 bg-red-500/15 text-red-200 hover:border-red-400"
              : "ghost-conic-btn text-white"
          }`}
        >
          {checkedIn ? "เช็คออกเมือง" : "เช็คเข้าเมือง"}
        </button>
      </div>

      {timeline.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-800/80 pt-3">
          {timeline.slice(0, 5).map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-xs transition hover:border-red-500/40"
            >
              <span
                className={
                  item.action === "IN" ? "font-bold text-emerald-400" : "font-bold text-amber-400"
                }
              >
                {item.action}
              </span>
              <span className="text-zinc-200">{item.actor}</span>
              <span className="font-mono text-[11px] text-zinc-500">{item.time}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function GhostJobQuickBar({
  onSelectJob,
}: {
  onSelectJob: (job: GhostJobType) => void;
}) {
  const jobs: { key: GhostJobType; label: string; tag: string; code: string; accent: string }[] = [
    { key: "airdrop", label: "Airdrop", tag: "DROP", code: "OP-01", accent: "border-red-500/35 from-red-600/25 via-zinc-950 to-zinc-950 hover:border-red-400" },
    { key: "shop", label: "งัดร้าน", tag: "SHOP", code: "OP-02", accent: "border-amber-500/30 from-amber-500/20 via-zinc-950 to-zinc-950 hover:border-amber-400" },
    { key: "bank", label: "งัดธนาคาร", tag: "BANK", code: "OP-03", accent: "border-rose-500/35 from-rose-600/25 via-zinc-950 to-zinc-950 hover:border-rose-400" },
    { key: "gunshop", label: "งัดร้านปืน", tag: "GUN", code: "OP-04", accent: "border-orange-500/30 from-orange-500/20 via-zinc-950 to-zinc-950 hover:border-orange-400" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {jobs.map((job) => (
        <button
          key={job.key}
          type="button"
          onClick={() => onSelectJob(job.key)}
          className={`ghost-job-card group flex flex-col justify-between rounded-2xl border bg-gradient-to-br ${job.accent} p-4 text-left text-zinc-100`}
        >
          <div className="flex w-full items-center justify-between">
            <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] tracking-widest text-red-300">
              {job.code} · {job.tag}
            </span>
            <span className="text-[11px] font-bold text-red-300 transition-transform duration-200 group-hover:translate-x-0.5">
              + บันทึก →
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between">
            <div className="text-base font-extrabold tracking-tight text-white">
              {job.label}
            </div>
            <span className="h-1.5 w-8 rounded-full bg-red-500/30 transition-all duration-300 group-hover:w-12 group-hover:bg-red-400" />
          </div>
        </button>
      ))}
    </div>
  );
}

export function GhostPodiumCard({ items }: { items: GhostLeaderItem[] }) {
  const top3 = items.slice(0, 3);
  const maxScore = Math.max(1, ...top3.map((p) => Number(p.score || 0)));

  const ordered = [
    top3[1] ? { item: top3[1], rank: 2 } : null,
    top3[0] ? { item: top3[0], rank: 1 } : null,
    top3[2] ? { item: top3[2], rank: 3 } : null,
  ].filter(Boolean) as { item: GhostLeaderItem; rank: 1 | 2 | 3 }[];

  const meta = {
    1: {
      medal: "👑",
      badge: "MVP #1",
      box: "md:-translate-y-2 border-amber-400/60 bg-gradient-to-b from-amber-400/20 via-red-950/30 to-zinc-950 shadow-[0_0_32px_rgba(251,191,36,0.18)]",
      bar: "bg-gradient-to-r from-amber-400 to-red-500",
    },
    2: {
      medal: "🥈",
      badge: "RANK #2",
      box: "border-slate-300/35 bg-gradient-to-b from-slate-300/12 via-zinc-900/90 to-zinc-950",
      bar: "bg-gradient-to-r from-slate-300 to-zinc-400",
    },
    3: {
      medal: "🥉",
      badge: "RANK #3",
      box: "border-orange-500/40 bg-gradient-to-b from-orange-500/15 via-zinc-900/90 to-zinc-950",
      bar: "bg-gradient-to-r from-orange-400 to-red-500",
    },
  };

  return (
    <section className="ghost-hud-pro rounded-2xl border border-zinc-800/90 p-5 text-zinc-100">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-red-400">
            MONTHLY PODIUM
          </p>
          <h3 className="text-sm font-extrabold tracking-wide text-white">
            สรุปคะแนนรายเดือน (Top 3)
          </h3>
        </div>
        <span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-0.5 font-mono text-[11px] text-amber-300">
          LIVE BOARD
        </span>
      </div>

      <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-3">
        {ordered.map(({ item, rank }) => {
          const m = meta[rank];
          const pct = Math.max(8, Math.round((Number(item.score || 0) / maxScore) * 100));
          return (
            <div
              key={item.id}
              className={`ghost-job-card rounded-xl border p-4 ${m.box}`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">
                  {m.medal} {m.badge}
                </span>
                {item.steamLinked && (
                  <span className="rounded border border-sky-400/30 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                    STEAM
                  </span>
                )}
              </div>
              <div className="mt-2 truncate text-sm font-extrabold text-white">
                {item.name}
              </div>
              <div className="mt-1 flex items-center justify-between font-mono text-xs text-red-300">
                <span>{Number(item.score || 0).toLocaleString()} pts</span>
                <span className="text-[10px] text-zinc-400">{pct}%</span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div className={`h-full rounded-full ${m.bar}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}