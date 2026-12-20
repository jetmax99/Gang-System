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
      <div className="w-full max-w-sm rounded-xl border border-red-500/40 bg-zinc-950 p-5 text-zinc-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-800 pb-3">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-red-400">
              Ghostgang UI Pack
            </p>
            <h2 className="text-lg font-bold">เข้าสู่ระบบ GANG HQ</h2>
          </div>
          <span className="rounded bg-red-500/15 px-2 py-0.5 text-xs text-red-300">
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
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-red-500"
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
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-center text-sm tracking-[0.5em] outline-none focus:border-red-500"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-red-600 py-2 text-sm font-semibold text-white transition hover:bg-red-500"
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
    <section className="rounded-xl border border-zinc-800 bg-zinc-950/90 p-4 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              checkedIn ? "bg-emerald-400" : "bg-red-500"
            }`}
          />
          <span className="text-sm font-semibold">
            {checkedIn ? "อยู่ในเมือง (Checked-In)" : "นอกเมือง (Checked-Out)"}
          </span>
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] ${
              steamLinked
                ? "border border-sky-500/30 bg-sky-500/15 text-sky-300"
                : "bg-zinc-800 text-zinc-400"
            }`}
          >
            {steamLinked ? "Steam เชื่อมแล้ว" : "ยังไม่เชื่อม Steam"}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggle}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
            checkedIn
              ? "border border-red-500/50 bg-red-500/10 text-red-300 hover:bg-red-500/20"
              : "bg-red-600 text-white hover:bg-red-500"
          }`}
        >
          {checkedIn ? "เช็คออกเมือง" : "เช็คเข้าเมือง"}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-800/80 pt-3">
        {timeline.slice(0, 5).map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs"
          >
            <span
              className={
                item.action === "IN" ? "text-emerald-400" : "text-amber-400"
              }
            >
              {item.action}
            </span>
            <span className="text-zinc-200">{item.actor}</span>
            <span className="text-zinc-500">{item.time}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function GhostJobQuickBar({
  onSelectJob,
}: {
  onSelectJob: (job: GhostJobType) => void;
}) {
  const jobs: { key: GhostJobType; label: string; tag: string }[] = [
    { key: "airdrop", label: "Airdrop", tag: "DROP" },
    { key: "shop", label: "งัดร้าน", tag: "SHOP" },
    { key: "bank", label: "งัดธนาคาร", tag: "BANK" },
    { key: "gunshop", label: "งัดร้านปืน", tag: "GUN" },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {jobs.map((job) => (
        <button
          key={job.key}
          type="button"
          onClick={() => onSelectJob(job.key)}
          className="group flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-3 text-left text-zinc-100 transition hover:border-red-500/60 hover:bg-red-950/20"
        >
          <div>
            <div className="font-mono text-[10px] tracking-wider text-red-400">
              {job.tag}
            </div>
            <div className="text-sm font-semibold">{job.label}</div>
          </div>
          <span className="text-xs text-zinc-500 group-hover:text-red-300">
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

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-zinc-100">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold">สรุปคะแนนรายเดือน (โพเดียม)</h3>
        <span className="text-xs text-zinc-400">Top 3</span>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {top3.map((person, idx) => (
          <div
            key={person.id}
            className="rounded-lg border border-zinc-800 bg-zinc-900/80 p-3"
          >
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>
                {medals[idx]} อันดับ {idx + 1}
              </span>
              {person.steamLinked && (
                <span className="text-sky-400">Steam</span>
              )}
            </div>
            <div className="mt-1 truncate text-sm font-semibold text-white">
              {person.name}
            </div>
            <div className="mt-0.5 font-mono text-xs text-red-400">
              {person.score.toLocaleString()} pts
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}