"use client";

import { useState } from "react";

type GhostgangShowcaseProps = {
  memberCount: number;
  onlineCount: number;
  checkInCount: number;
  leaveCount: number;
  currentUserLabel?: string;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onJumpSection: (sectionId: string) => void;
};

export function GhostgangShowcase({
  memberCount,
  onlineCount,
  checkInCount,
  leaveCount,
  currentUserLabel,
  onOpenLogin,
  onOpenRegister,
  onJumpSection,
}: GhostgangShowcaseProps) {
  const [compact, setCompact] = useState(false);

  if (compact) {
    return (
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-950/90 px-4 py-2.5 text-xs text-zinc-300">
        <span className="font-semibold tracking-wider text-red-400">GHOSTGANG • HUB</span>
        <button
          type="button"
          onClick={() => setCompact(false)}
          className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1 text-zinc-100 hover:border-red-500/60"
        >
          ขยายหน้าแรก
        </button>
      </div>
    );
  }

  return (
    <div className="mb-6 space-y-4">
      {/* Floating Navbar */}
      <header className="sticky top-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/90 bg-zinc-950/85 px-4 py-2.5 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-red-500/40 bg-red-600/15 text-sm font-black text-red-400">
            G
          </span>
          <span className="text-sm font-extrabold tracking-wider text-white">GHOSTGANG</span>
          <nav className="hidden items-center gap-1 md:flex">
            <button
              type="button"
              onClick={() => onJumpSection("gang-showcase-hero")}
              className="rounded-lg bg-red-600/15 px-3 py-1.5 text-xs font-semibold text-red-300"
            >
              หน้าแรก
            </button>
            <button
              type="button"
              onClick={() => onJumpSection("gang-main-workspace")}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900 hover:text-white"
            >
              Dashboard
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCompact(true)}
            className="rounded-lg border border-zinc-800 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-white"
          >
            ย่อ
          </button>
          {currentUserLabel ? (
            <button
              type="button"
              onClick={() => onJumpSection("gang-main-workspace")}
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

      {/* Hero Banner */}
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
              ระบบจัดการแก๊งแบบรวมศูนย์ เช็คชื่อรายรอบ ตรวจชั่วโมง แจ้งลา และซิงก์ข้อมูลสมาชิกบนคลาวด์
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onJumpSection("gang-main-workspace")}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-950/60 transition hover:bg-red-500"
              >
                เข้าสู่ระบบจัดการ
              </button>
              <button
                type="button"
                onClick={onOpenLogin}
                className="rounded-xl border border-zinc-700 bg-black/50 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:border-red-500/60"
              >
                สลับบัญชี / PIN
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/55 p-6 text-center backdrop-blur">
              <img
                src="/logo-ghostgang.png"
                alt="Ghostgang"
                className="max-h-24 w-auto object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = "none";
                }}
              />
              <div className="mt-2 text-2xl font-black tracking-[0.18em] text-red-500">
                GHOSTGANG
              </div>
              <div className="mt-1 text-xs text-zinc-400">CLOUD SYNC • SUPABASE</div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column Stat Strip */}
      <section className="grid grid-cols-2 gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-3 md:grid-cols-4">
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-3">
          <div className="text-xs text-zinc-400">สมาชิกทั้งหมด</div>
          <div className="mt-1 text-xl font-extrabold text-white tabular-nums">{memberCount} คน</div>
        </div>
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-3">
          <div className="text-xs text-zinc-400">ออนไลน์ตอนนี้</div>
          <div className="mt-1 text-xl font-extrabold text-emerald-400 tabular-nums">{onlineCount} คน</div>
        </div>
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-3">
          <div className="text-xs text-zinc-400">เช็คชื่อแล้ว</div>
          <div className="mt-1 text-xl font-extrabold text-red-400 tabular-nums">{checkInCount} รายการ</div>
        </div>
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-3">
          <div className="text-xs text-zinc-400">คำขอลา</div>
          <div className="mt-1 text-xl font-extrabold text-amber-300 tabular-nums">{leaveCount} รายการ</div>
        </div>
      </section>

      {/* 2-Column Featured Zone Cards */}
      <section className="grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => onJumpSection("gang-main-workspace")}
          className="group relative flex min-h-[120px] flex-col justify-between overflow-hidden rounded-2xl border border-red-900/50 bg-gradient-to-br from-[#12161f] via-[#1a0b10] to-[#3b0c16] p-5 text-left transition hover:border-red-500/70"
        >
          <span className="inline-flex w-fit rounded-md bg-black/60 px-2.5 py-1 text-xs font-semibold text-red-200">
            {memberCount} สมาชิก
          </span>
          <div>
            <div className="text-lg font-black tracking-wide text-white">ROSTER & CHECK-IN</div>
            <div className="text-xs text-zinc-300">รายชื่อตัวจริง/สำรอง • ส่งหลักฐานเช็คชื่อ</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onJumpSection("gang-main-workspace")}
          className="group relative flex min-h-[120px] flex-col justify-between overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-br from-[#0f172a] via-[#111827] to-[#271018] p-5 text-left transition hover:border-red-500/70"
        >
          <span className="inline-flex w-fit rounded-md bg-black/60 px-2.5 py-1 text-xs font-semibold text-emerald-300">
            {onlineCount} ออนไลน์
          </span>
          <div>
            <div className="text-lg font-black tracking-wide text-white">OPERATIONS & SUMMARY</div>
            <div className="text-xs text-zinc-300">ห้องแจ้งลา • ทรัพยากร • สรุปชั่วโมงรายเดือน</div>
          </div>
        </button>
      </section>
    </div>
  );
}