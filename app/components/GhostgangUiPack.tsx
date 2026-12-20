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

function CornerBrackets() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full text-rose-400/45"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <path d="M1 12 V1 H12" fill="none" stroke="currentColor" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      <path d="M88 1 H99 V12" fill="none" stroke="currentColor" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      <path d="M1 88 V99 H12" fill="none" stroke="currentColor" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      <path d="M88 99 H99 V88" fill="none" stroke="currentColor" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="aegis-surface w-full max-w-sm p-6 text-zinc-100">
        <CornerBrackets />
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3.5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-rose-400">
              AEGIS CLEARANCE
            </p>
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-white">
              เข้าสู่ระบบ GANG HQ
            </h2>
          </div>
          <span className="rounded-md border border-rose-400/30 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] text-rose-200">
            PIN-4
          </span>
        </div>

        <form
          className="space-y-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit(cityName.trim(), pin.trim());
          }}
        >
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              ชื่อในเมือง
            </label>
            <input
              value={cityName}
              onChange={(e) => setCityName(e.target.value)}
              placeholder="เช่น Semi Gardos"
              className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-rose-400/70"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              PIN 4 หลัก
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-center font-mono text-sm tracking-[0.55em] text-white outline-none transition focus:border-rose-400/70"
              required
            />
          </div>
          <button
            type="submit"
            className="aegis-btn mt-1 w-full py-2.5 text-sm font-semibold tracking-wide text-white"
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
    <section className="aegis-surface px-5 py-4 text-zinc-100">
      <CornerBrackets />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`aegis-ping h-2.5 w-2.5 rounded-full ${
              checkedIn ? "bg-emerald-400 text-emerald-400" : "bg-rose-500 text-rose-500"
            }`}
          />
          <span className="text-sm font-semibold tracking-tight text-white">
            {checkedIn ? "อยู่ในเมือง (Checked-In)" : "นอกเมือง (Checked-Out)"}
          </span>
          <span
            className={`rounded-md border px-2 py-0.5 font-mono text-[10px] tracking-wider ${
              steamLinked
                ? "border-sky-400/35 bg-sky-500/10 text-sky-200"
                : "border-white/10 bg-white/[0.04] text-zinc-400"
            }`}
          >
            {steamLinked ? "STEAM LINKED" : "STEAM OFFLINE"}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggle}
          className={
            checkedIn
              ? "aegis-tile px-4 py-2 text-xs font-semibold text-rose-200 hover:border-rose-400/50"
              : "aegis-btn px-5 py-2 text-xs font-semibold text-white"
          }
        >
          {checkedIn ? "เช็คออกเมือง" : "เช็คเข้าเมือง"}
        </button>
      </div>

      {timeline.length > 0 && (
        <div className="mt-3.5 flex flex-wrap gap-2 border-t border-white/[0.07] pt-3">
          {timeline.slice(0, 5).map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-black/40 px-2.5 py-1 text-xs"
            >
              <span
                className={`font-mono text-[10px] font-semibold ${
                  item.action === "IN" ? "text-emerald-400" : "text-amber-300"
                }`}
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
    { key: "airdrop", label: "Airdrop", tag: "DROP", code: "01", accent: "from-rose-500 to-amber-400" },
    { key: "shop", label: "งัดร้าน", tag: "SHOP", code: "02", accent: "from-amber-400 to-rose-500" },
    { key: "bank", label: "งัดธนาคาร", tag: "BANK", code: "03", accent: "from-rose-500 to-fuchsia-400" },
    { key: "gunshop", label: "งัดร้านปืน", tag: "GUN", code: "04", accent: "from-orange-400 to-rose-500" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {jobs.map((job) => (
        <button
          key={job.key}
          type="button"
          onClick={() => onSelectJob(job.key)}
          className="aegis-tile group flex flex-col justify-between p-4 text-left"
        >
          <div className="flex w-full items-center justify-between font-mono text-[10px]">
            <span className="tracking-[0.2em] text-zinc-400 group-hover:text-rose-300">
              OP-{job.code} · {job.tag}
            </span>
            <span className="text-rose-300/90 transition-transform duration-200 group-hover:translate-x-1">
              + บันทึก
            </span>
          </div>
          <div className="mt-3 text-base font-semibold tracking-tight text-white">
            {job.label}
          </div>
          <div className="mt-3 h-[2px] w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full w-1/4 rounded-full bg-gradient-to-r ${job.accent} transition-all duration-300 group-hover:w-full`}
            />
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
      badge: "MVP #01",
      box: "md:-translate-y-2 border-amber-300/45 bg-gradient-to-b from-amber-400/[0.11] via-rose-950/20 to-black/60",
      bar: "bg-gradient-to-r from-amber-300 to-rose-500",
    },
    2: {
      badge: "RANK #02",
      box: "border-white/15",
      bar: "bg-gradient-to-r from-zinc-200 to-zinc-400",
    },
    3: {
      badge: "RANK #03",
      box: "border-orange-400/25",
      bar: "bg-gradient-to-r from-orange-300 to-rose-500",
    },
  };

  return (
    <section className="aegis-surface p-5 text-zinc-100">
      <CornerBrackets />
      <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-rose-400">
            LEADERBOARD
          </p>
          <h3 className="mt-0.5 text-sm font-semibold tracking-tight text-white">
            สรุปคะแนนรายเดือน (Top 3)
          </h3>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[10px] text-zinc-300">
          LIVE
        </span>
      </div>

      <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-3">
        {ordered.map(({ item, rank }) => {
          const m = meta[rank];
          const pct = Math.max(8, Math.round((Number(item.score || 0) / maxScore) * 100));
          return (
            <div key={item.id} className={`aegis-tile p-4 ${m.box}`}>
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="tracking-[0.18em] text-zinc-300">{m.badge}</span>
                {item.steamLinked && (
                  <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-300">
                    STEAM
                  </span>
                )}
              </div>
              <div className="mt-2 truncate text-sm font-semibold text-white">
                {item.name}
              </div>
              <div className="mt-1 flex items-center justify-between font-mono text-xs text-rose-300">
                <span>{Number(item.score || 0).toLocaleString()} pts</span>
                <span className="text-zinc-400">{pct}%</span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div className={`h-full rounded-full ${m.bar}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}