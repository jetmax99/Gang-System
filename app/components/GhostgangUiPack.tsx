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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="aegis-surface w-full max-w-sm p-6 text-zinc-100">
        <div className="mb-5 flex items-center justify-between border-b border-white/[0.08] pb-3.5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-zinc-500">
              AUTH GATE
            </p>
            <h2 className="mt-0.5 text-base font-semibold text-white">เข้าสู่ระบบ GANG HQ</h2>
          </div>
          <span className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-zinc-400">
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
            <label className="mb-1.5 block text-xs text-zinc-400">ชื่อในเมือง</label>
            <input
              value={cityName}
              onChange={(e) => setCityName(e.target.value)}
              placeholder="เช่น Semi Gardos"
              className="w-full rounded-lg border border-white/10 bg-black/60 px-3.5 py-2.5 text-sm text-white outline-none focus:border-rose-500/70"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-zinc-400">PIN 4 หลัก</label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="w-full rounded-lg border border-white/10 bg-black/60 px-3.5 py-2.5 text-center font-mono text-sm tracking-[0.55em] text-white outline-none focus:border-rose-500/70"
              required
            />
          </div>
          <button type="submit" className="aegis-btn mt-1 w-full py-2.5 text-sm font-semibold text-white">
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`aegis-ping h-2 w-2 rounded-full ${
              checkedIn ? "bg-emerald-400 text-emerald-400" : "bg-rose-500 text-rose-500"
            }`}
          />
          <span className="text-sm font-semibold tracking-tight text-white">
            {checkedIn ? "อยู่ในเมือง (Checked-In)" : "นอกเมือง (Checked-Out)"}
          </span>
          <span className="rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] tracking-wider text-zinc-400">
            {steamLinked ? "STEAM LINKED" : "STEAM OFFLINE"}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggle}
          className={
            checkedIn
              ? "aegis-tile px-4 py-2 text-xs font-semibold text-zinc-200 hover:text-white"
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
              className="flex items-center gap-2 rounded-md border border-white/[0.07] bg-black/45 px-2.5 py-1 text-xs"
            >
              <span
                className={`font-mono text-[10px] font-semibold ${
                  item.action === "IN" ? "text-emerald-400" : "text-rose-400"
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
  activeJob,
  counts,
  onSelectJob,
}: {
  activeJob?: GhostJobType;
  counts?: Partial<Record<GhostJobType, number>>;
  onSelectJob: (job: GhostJobType) => void;
}) {
  const jobs: { key: GhostJobType; label: string; tag: string; code: string }[] = [
    { key: "airdrop", label: "Airdrop", tag: "DROP", code: "01" },
    { key: "shop", label: "งัดร้าน", tag: "SHOP", code: "02" },
    { key: "bank", label: "งัดธนาคาร", tag: "BANK", code: "03" },
    { key: "gunshop", label: "งัดร้านปืน", tag: "GUN", code: "04" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {jobs.map((job) => {
        const isSelected = activeJob === job.key;
        const count = counts?.[job.key] ?? 0;
        return (
          <button
            key={job.key}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelectJob(job.key)}
            className={`aegis-tile group flex flex-col justify-between p-4 text-left ${
              isSelected
                ? "border-rose-500/80 ring-1 ring-rose-500/50 bg-gradient-to-b from-rose-950/35 to-[#0b0d12]"
                : ""
            }`}
          >
            <div className="flex w-full items-center justify-between font-mono text-[10px]">
              <span
                className={`tracking-[0.2em] ${
                  isSelected ? "text-rose-300" : "text-zinc-500 group-hover:text-rose-400"
                }`}
              >
                OP-{job.code} · {job.tag}
              </span>
              <span
                className={`transition-transform duration-200 group-hover:translate-x-1 ${
                  isSelected ? "font-semibold text-rose-200" : "text-zinc-400 group-hover:text-rose-300"
                }`}
              >
                {isSelected ? "กำลังเลือก" : "+ บันทึก"}
              </span>
            </div>
            <div className="mt-3 flex items-end justify-between gap-2">
              <span className="text-base font-semibold tracking-tight text-white">
                {job.label}
              </span>
              <span className="font-mono text-xs text-zinc-400">
                {count} ครั้ง
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}


export function GhostPodiumCard({ items, onSelectLeader }: { items: GhostLeaderItem[]; onSelectLeader?: (item: GhostLeaderItem) => void }) {
  const top3 = items.slice(0, 3);
  const maxScore = Math.max(1, ...top3.map((p) => Number(p.score || 0)));

  const ordered = [
    top3[1] ? { item: top3[1], rank: 2 } : null,
    top3[0] ? { item: top3[0], rank: 1 } : null,
    top3[2] ? { item: top3[2], rank: 3 } : null,
  ].filter(Boolean) as { item: GhostLeaderItem; rank: 1 | 2 | 3 }[];

  const meta = {
    1: {
      badge: "01 · LEAD",
      box: "md:-translate-y-2 border-rose-500/45 bg-gradient-to-b from-rose-950/35 to-black/70",
      bar: "bg-rose-500",
    },
    2: {
      badge: "02",
      box: "border-white/[0.09]",
      bar: "bg-zinc-400",
    },
    3: {
      badge: "03",
      box: "border-white/[0.09]",
      bar: "bg-zinc-500",
    },
  };

  return (
    <section className="aegis-surface p-5 text-zinc-100">
      <div className="mb-4 flex items-center justify-between border-b border-white/[0.07] pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-zinc-500">
            STANDINGS
          </p>
          <h3 className="mt-0.5 text-sm font-semibold tracking-tight text-white">
            สรุปคะแนนรายเดือน (Top 3)
          </h3>
        </div>
        <span className="rounded border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10px] text-zinc-400">
          LIVE
        </span>
      </div>

      <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-3">
        {ordered.map(({ item, rank }) => {
          const m = meta[rank];
          const pct = Math.max(6, Math.round((Number(item.score || 0) / maxScore) * 100));
          return (
            <button type="button" key={item.id} onClick={() => onSelectLeader?.(item)} className={`aegis-tile w-full text-left p-4 ${m.box}`}>
              <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400">
                <span className="tracking-[0.2em]">{m.badge}</span>
                {item.steamLinked && <span className="text-zinc-300">STEAM</span>}
              </div>
              <div className="mt-2 truncate text-sm font-semibold text-white">
                {item.name}
              </div>
              <div className="mt-1 flex items-center justify-between font-mono text-xs text-zinc-300">
                <span>{Number(item.score || 0).toLocaleString()} pts</span>
                <span className="text-zinc-500">{pct}%</span>
              </div>
              <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div className={`h-full ${m.bar}`} style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
