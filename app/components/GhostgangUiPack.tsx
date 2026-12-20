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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
      <div className="ship-panel w-full max-w-sm p-6 text-zinc-100">
        <div className="mb-4 flex items-center justify-between border-b border-cyan-500/20 pb-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-cyan-300">
              ORBITAL AUTH // MK-IV
            </p>
            <h2 className="text-lg font-black tracking-wide text-white">BRIDGE ACCESS</h2>
          </div>
          <span className="border border-red-400/40 bg-red-500/15 px-2 py-0.5 font-mono text-[10px] text-red-200">
            PIN-4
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
            <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-cyan-200/70">
              Callsign / ชื่อในเมือง
            </label>
            <input
              value={cityName}
              onChange={(e) => setCityName(e.target.value)}
              placeholder="เช่น Arm Ghost"
              className="w-full border border-cyan-500/25 bg-slate-950/90 px-3 py-2 font-mono text-sm text-white outline-none focus:border-cyan-400"
              required
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-cyan-200/70">
              Passcode / PIN 4 หลัก
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="w-full border border-cyan-500/25 bg-slate-950/90 px-3 py-2 text-center font-mono text-sm tracking-[0.55em] text-white outline-none focus:border-cyan-400"
              required
            />
          </div>
          <button type="submit" className="ship-btn w-full py-2.5 font-mono text-xs font-extrabold uppercase tracking-[0.2em] text-white">
            Engage Link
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
    <section className="ship-panel px-5 py-4 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`ship-ping h-2.5 w-2.5 rounded-full ${
              checkedIn ? "bg-cyan-300 text-cyan-300" : "bg-red-500 text-red-500"
            }`}
          />
          <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-white">
            {checkedIn ? "SECTOR: IN-CITY // ONLINE" : "SECTOR: OUT-CITY // STANDBY"}
          </span>
          <span
            className={`border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest ${
              steamLinked
                ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
                : "border-slate-700 bg-slate-900/80 text-slate-400"
            }`}
          >
            {steamLinked ? "STEAM UPLINK" : "NO UPLINK"}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggle}
          className="ship-btn px-5 py-2 font-mono text-xs font-extrabold uppercase tracking-[0.16em] text-white"
        >
          {checkedIn ? "Dock Out / เช็คออก" : "Launch / เช็คเข้า"}
        </button>
      </div>

      {timeline.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-cyan-500/15 pt-3">
          {timeline.slice(0, 5).map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-1.5 border border-cyan-500/20 bg-slate-950/80 px-2.5 py-1 font-mono text-[11px]"
            >
              <span className={item.action === "IN" ? "text-cyan-300" : "text-amber-300"}>
                [{item.action}]
              </span>
              <span className="text-slate-100">{item.actor}</span>
              <span className="text-slate-500">{item.time}</span>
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
  const jobs: { key: GhostJobType; label: string; tag: string; code: string; bar: string }[] = [
    { key: "airdrop", label: "Airdrop", tag: "DROP", code: "SYS-01", bar: "from-red-500 to-cyan-400" },
    { key: "shop", label: "งัดร้าน", tag: "SHOP", code: "SYS-02", bar: "from-amber-400 to-red-500" },
    { key: "bank", label: "งัดธนาคาร", tag: "BANK", code: "SYS-03", bar: "from-rose-500 to-fuchsia-400" },
    { key: "gunshop", label: "งัดร้านปืน", tag: "GUN", code: "SYS-04", bar: "from-cyan-400 to-red-500" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {jobs.map((job) => (
        <button
          key={job.key}
          type="button"
          onClick={() => onSelectJob(job.key)}
          className="ship-tile group flex flex-col justify-between p-4 text-left"
        >
          <div className="flex w-full items-center justify-between font-mono text-[10px]">
            <span className="tracking-[0.2em] text-cyan-300">
              {job.code} // {job.tag}
            </span>
            <span className="text-red-300 transition-transform duration-200 group-hover:translate-x-1">
              +LOG
            </span>
          </div>
          <div className="mt-3 text-base font-black tracking-wide text-white">
            {job.label}
          </div>
          <div className="mt-3 h-1 w-full overflow-hidden bg-slate-800">
            <div className={`h-full w-1/3 bg-gradient-to-r ${job.bar} transition-all duration-300 group-hover:w-full`} />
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
      tag: "COMMANDER #01",
      box: "md:-translate-y-3 border-amber-300/60 shadow-[0_0_32px_rgba(251,191,36,0.2)]",
      bar: "from-amber-300 via-red-500 to-cyan-300",
    },
    2: {
      tag: "WINGMAN #02",
      box: "border-cyan-400/40",
      bar: "from-cyan-300 to-sky-500",
    },
    3: {
      tag: "SCOUT #03",
      box: "border-red-400/40",
      bar: "from-red-400 to-orange-400",
    },
  };

  return (
    <section className="ship-panel p-5 text-zinc-100">
      <div className="mb-4 flex items-center justify-between border-b border-cyan-500/15 pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-cyan-300">
            TELEMETRY PODIUM // 30Y
          </p>
          <h3 className="text-sm font-black uppercase tracking-wider text-white">
            สรุปคะแนนรายเดือน (Top 3)
          </h3>
        </div>
        <span className="border border-cyan-400/40 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] tracking-widest text-cyan-200">
          SYNCED
        </span>
      </div>

      <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-3">
        {ordered.map(({ item, rank }) => {
          const m = meta[rank];
          const pct = Math.max(10, Math.round((Number(item.score || 0) / maxScore) * 100));
          return (
            <div key={item.id} className={`ship-tile p-4 ${m.box}`}>
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="tracking-widest text-cyan-200">{m.tag}</span>
                {item.steamLinked && <span className="text-sky-300">STEAM</span>}
              </div>
              <div className="mt-2 truncate text-sm font-black text-white">{item.name}</div>
              <div className="mt-1 flex items-center justify-between font-mono text-xs text-red-300">
                <span>{Number(item.score || 0).toLocaleString()} PTS</span>
                <span className="text-cyan-300">{pct}%</span>
              </div>
              <div className="mt-2.5 h-1.5 w-full bg-slate-900">
                <div className={`h-full bg-gradient-to-r ${m.bar}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}