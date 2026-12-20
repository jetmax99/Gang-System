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
      <div className="ghost-hud-card w-full max-w-sm rounded-2xl border border-red-500/40 p-5 text-zinc-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-800 pb-3">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-red-400">
              Ghostgang UI Pack
            </p>
            <h2 className="text-lg font-bold">เข้าสู่ระบบ GANG HQ</h2>
          </div>
          <span className="rounded-md border border-red-500/30 bg-red-500/15 px-2 py-0.5 text-xs text-red-300">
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
            className="ghost-btn-pop w-full rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-500 py-2.5 text-sm font-semibold text-white"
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
    <section className="ghost-hud-card rounded-2xl border border-zinc-800/90 p-4 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`ghost-ping-dot h-2.5 w-2.5 rounded-full ${
              checkedIn ? "bg-emerald-400 text-emerald-400" : "bg-red-500 text-red-500"
            }`}
          />
          <span className="text-sm font-semibold tracking-wide">
            {checkedIn ? "อยู่ในเมือง (Checked-In)" : "นอกเมือง (Checked-Out)"}
          </span>
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] ${
              steamLinked
                ? "border border-sky-500/30 bg-sky-500/15 text-sky-300"
                : "border border-zinc-700/70 bg-zinc-900 text-zinc-400"
            }`}
          >
            {steamLinked ? "Steam เชื่อมแล้ว" : "ยังไม่เชื่อม Steam"}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggle}
          className={`ghost-btn-pop rounded-xl px-4 py-2 text-xs font-bold tracking-wide ${
            checkedIn
              ? "border border-red-400/50 bg-red-500/15 text-red-200"
              : "bg-gradient-to-r from-red-600 via-rose-600 to-red-500 text-white shadow-[0_0_20px_rgba(239,68,68,0.35)]"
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
                  item.action === "IN" ? "font-semibold text-emerald-400" : "font-semibold text-amber-400"
                }
              >
                {item.action}
              </span>
              <span className="text-zinc-200">{item.actor}</span>
              <span className="text-zinc-500">{item.time}</span>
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
  const jobs: { key: GhostJobType; label: string; tag: string; accent: string }[] = [
    { key: "airdrop", label: "Airdrop", tag: "DROP", accent: "from-red-600/25 to-transparent" },
    { key: "shop", label: "งัดร้าน", tag: "SHOP", accent: "from-amber-500/20 to-transparent" },
    { key: "bank", label: "งัดธนาคาร", tag: "BANK", accent: "from-rose-600/25 to-transparent" },
    { key: "gunshop", label: "งัดร้านปืน", tag: "GUN", accent: "from-orange-500/20 to-transparent" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {jobs.map((job) => (
        <button
          key={job.key}
          type="button"
          onClick={() => onSelectJob(job.key)}
          className={`ghost-hud-card ghost-btn-pop group flex items-center justify-between rounded-2xl border border-zinc-800 bg-gradient-to-br ${job.accent} px-4 py-3.5 text-left text-zinc-100`}
        >
          <div>
            <div className="font-mono text-[10px] font-semibold tracking-widest text-red-400">
              {job.tag}
            </div>
            <div className="mt-0.5 text-sm font-bold">{job.label}</div>
          </div>
          <span className="rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] font-semibold text-red-300 transition group-hover:bg-red-500 group-hover:text-white">
            + บันทึก
          </span>
        </button>
      ))}
    </div>
  );
}

export function GhostPodiumCard({ items }: { items: GhostLeaderItem[] }) {
  const top3 = items.slice(0, 3);
  const medals = ["🥇", "🥈", "🥉"];
  const rankStyles = [
    "border-amber-400/50 bg-gradient-to-b from-amber-500/15 via-zinc-900/90 to-zinc-950 shadow-[0_0_24px_rgba(251,191,36,0.14)]",
    "border-slate-300/35 bg-gradient-to-b from-slate-400/10 via-zinc-900/90 to-zinc-950",
    "border-orange-500/40 bg-gradient-to-b from-orange-500/15 via-zinc-900/90 to-zinc-950",
  ];

  return (
    <section className="ghost-hud-card rounded-2xl border border-zinc-800/90 p-4 text-zinc-100">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold tracking-wide">สรุปคะแนนรายเดือน (โพเดียม)</h3>
        <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-[11px] text-red-300">
          Top 3
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {top3.map((person, idx) => (
          <div
            key={person.id}
            className={`ghost-hud-card rounded-xl border p-3.5 ${rankStyles[idx] ?? "border-zinc-800 bg-zinc-900/80"}`}
          >
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span className="font-semibold">
                {medals[idx]} อันดับ {idx + 1}
              </span>
              {person.steamLinked && (
                <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] text-sky-300">
                  Steam
                </span>
              )}
            </div>
            <div className="mt-1.5 truncate text-sm font-bold text-white">
              {person.name}
            </div>
            <div className="mt-1 font-mono text-xs font-semibold text-red-300">
              {person.score.toLocaleString()} pts
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}