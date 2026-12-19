"use client";

import { useState } from "react";

type GhostgangShowcaseProps = {
  memberCount: number;
  onlineCount: number;
  checkInCount: number;
  leaveCount: number;
  currentUserLabel?: string;
  activeTab?: string;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onSelectTab: (tabId: string) => void;
  onJumpSection: (sectionId: string, tabId?: string) => void;
};

const QUICK_WARPS = [
  { id: "members", label: "รายชื่อ" },
  { id: "checkin", label: "เช็คชื่อ" },
  { id: "leave", label: "ห้องแจ้งลา" },
  { id: "resources", label: "ทรัพยากร" },
  { id: "airdrop", label: "Airdrop" },
  { id: "summary", label: "สรุป" },
];

export function GhostgangShowcase({
  memberCount,
  onlineCount,
  checkInCount,
  leaveCount,
  currentUserLabel,
  activeTab = "members",
  onOpenLogin,
  onOpenRegister,
  onSelectTab,
  onJumpSection,
}: GhostgangShowcaseProps) {
  const [showFull, setShowFull] = useState(true);
  const [logoOk, setLogoOk] = useState(true);

  const warpTo = (tabId: string) => {
    onSelectTab(tabId);
    setShowFull(false);
    onJumpSection("gang-main-workspace", tabId);
  };

  if (!showFull) {
    return (
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-2.5 text-xs text-zinc-300 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowFull(true)}
            className="rounded-lg border border-red-500/40 bg-red-600/15 px-3 py-1.5 font-bold tracking-wider text-red-300 hover:bg-red-600/25"
          >
            หน้าแรก GHOSTGANG
          </button>
          {QUICK_WARPS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => warpTo(item.id)}
              className={`rounded-lg px-2.5 py-1.5 font-medium transition ${
                activeTab === item.id
                  ? "bg-red-600 text-white"
                  : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {currentUserLabel ? (
            <span className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-zinc-200">
              {currentUserLabel}
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="rounded-lg bg-red-600 px-3 py-1 font-semibold text-white hover:bg-red-500"
            >
              เข้าสู่ระบบ
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mb-7 space-y-4">
      <header className="sticky top-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-950/90 px-4 py-2.5 shadow-xl backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-red-500/40 bg-red-600/15 text-sm font-black text-red-400">
            G
          </span>
          <span className="mr-1 text-sm font-extrabold tracking-wider text-white">GHOSTGANG</span>
          <button
            type="button"
            onClick={() => setShowFull(true)}
            className="rounded-lg bg-red-600/20 px-3 py-1.5 text-xs font-semibold text-red-300"
          >
            หน้าแรก
          </button>
          {QUICK_WARPS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => warpTo(item.id)}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900 hover:text-white"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFull(false)}
            className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-white"
          >
            ซ่อนหน้าแรก
          </button>
          {currentUserLabel ? (
            <button
              type="button"
              onClick={() => warpTo("members")}
              className="rounded-lg border border-red-500/40 bg-red-600/15 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-600/25"
            >
              {currentUserLabel}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onOpenRegister}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-100 hover:border-zinc-500"
              >
                สมัครสมาชิก
              </button>
              <button
                type="button"
                onClick={onOpenLogin}
                className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
              >
                เข้าสู่ระบบ
              </button>
            </>
          )}
        </div>
      </header>

      <section
        id="gang-showcase-hero"
        className="relative overflow-hidden rounded-3xl border border-red-900/40 bg-gradient-to-r from-[#090b10] via-[#17090d] to-[#340a12] p-6 md:p-9 shadow-2xl"
      >
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-red-600/20 blur-3xl" />
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs text-red-200">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              GHOSTGANG TACTICAL HUB
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white md:text-5xl">
              WELCOME TO <span className="text-red-500">GHOSTGANG</span>
            </h1>
            <p className="max-w-xl text-sm text-zinc-300">
              เลือกโซนที่ต้องการใช้งานได้ทันที — เช็คชื่อรายรอบ ห้องแจ้งลา ทรัพยากร และสรุปชั่วโมง
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => warpTo("checkin")}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-950/60 transition hover:bg-red-500"
              >
                ไปหน้าเช็คชื่อ
              </button>
              <button
                type="button"
                onClick={() => warpTo("members")}
                className="rounded-xl border border-zinc-700 bg-black/50 px-4 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-red-500/60"
              >
                รายชื่อสมาชิก
              </button>
              <button
                type="button"
                onClick={onOpenLogin}
                className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-2.5 text-sm font-semibold text-zinc-300 transition hover:border-zinc-600"
              >
                สลับบัญชี / PIN
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/55 p-6 text-center backdrop-blur">
              {logoOk && (
                <img
                  src="/logo-ghostgang.png"
                  alt="Ghostgang"
                  className="max-h-24 w-auto object-contain"
                  onError={() => setLogoOk(false)}
                />
              )}
              <div className="mt-2 text-2xl font-black tracking-[0.18em] text-red-500">
                GHOSTGANG
              </div>
              <div className="mt-1 text-xs text-zinc-400">CLOUD SYNC • SUPABASE</div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-3 md:grid-cols-4">
        <button
          type="button"
          onClick={() => warpTo("members")}
          className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-3 text-left transition hover:border-red-500/50"
        >
          <div className="text-xs text-zinc-400">สมาชิกทั้งหมด</div>
          <div className="mt-1 text-xl font-extrabold text-white tabular-nums">{memberCount} คน</div>
        </button>
        <button
          type="button"
          onClick={() => warpTo("members")}
          className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-3 text-left transition hover:border-emerald-500/50"
        >
          <div className="text-xs text-zinc-400">ออนไลน์ตอนนี้</div>
          <div className="mt-1 text-xl font-extrabold text-emerald-400 tabular-nums">{onlineCount} คน</div>
        </button>
        <button
          type="button"
          onClick={() => warpTo("checkin")}
          className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-3 text-left transition hover:border-red-500/50"
        >
          <div className="text-xs text-zinc-400">เช็คชื่อแล้ว</div>
          <div className="mt-1 text-xl font-extrabold text-red-400 tabular-nums">{checkInCount} รายการ</div>
        </button>
        <button
          type="button"
          onClick={() => warpTo("leave")}
          className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-3 text-left transition hover:border-amber-500/50"
        >
          <div className="text-xs text-zinc-400">คำขอลา</div>
          <div className="mt-1 text-xl font-extrabold text-amber-300 tabular-nums">{leaveCount} รายการ</div>
        </button>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => warpTo("checkin")}
          className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-2xl border border-red-900/50 bg-gradient-to-br from-[#12161f] via-[#1a0b10] to-[#3b0c16] p-5 text-left transition hover:border-red-500/70"
        >
          <span className="inline-flex w-fit rounded-md bg-black/60 px-2.5 py-1 text-xs font-semibold text-red-200">
            วาร์ปไปหน้าเช็คชื่อ →
          </span>
          <div>
            <div className="text-lg font-black tracking-wide text-white">ROSTER & CHECK-IN</div>
            <div className="text-xs text-zinc-300">เช็คชื่อได้เฉพาะบัญชีตัวเอง • ส่งหลักฐานรายรอบ</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => warpTo("summary")}
          className="group relative flex min-h-[116px] flex-col justify-between overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-br from-[#0f172a] via-[#111827] to-[#271018] p-5 text-left transition hover:border-red-500/70"
        >
          <span className="inline-flex w-fit rounded-md bg-black/60 px-2.5 py-1 text-xs font-semibold text-emerald-300">
            วาร์ปไปหน้าสรุป →
          </span>
          <div>
            <div className="text-lg font-black tracking-wide text-white">OPERATIONS & SUMMARY</div>
            <div className="text-xs text-zinc-300">ห้องแจ้งลา • ทรัพยากร • Airdrop & สรุปชั่วโมง</div>
          </div>
        </button>
      </section>
    </div>
  );
}