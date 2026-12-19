"use client";

type GangBannerProps = {
  memberCount: number;
  onlineCount: number;
  onGoDashboard: () => void;
  onOpenLogin: () => void;
};

export function GangBanner({
  memberCount,
  onlineCount,
  onGoDashboard,
  onOpenLogin,
}: GangBannerProps) {
  return (
    <section className="flex flex-col justify-between gap-6 rounded-2xl border border-zinc-800 bg-zinc-950 p-6 md:flex-row md:items-center md:p-8">
      <div className="flex items-center gap-4">
        <img
          src="/logo-ghostgang.png"
          alt="Gang"
          className="h-14 w-auto object-contain"
        />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
              Gang
            </h1>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs text-emerald-300 tabular-nums">
              {onlineCount}/{memberCount} ออนไลน์
            </span>
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            Ghostgang • เช็คชื่อ แจ้งลา และดูรายชื่อสมาชิก
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={onGoDashboard}
          className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500"
        >
          เข้า Dashboard
        </button>
        <button
          type="button"
          onClick={onOpenLogin}
          className="rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-semibold text-zinc-100 transition hover:border-zinc-500"
        >
          เข้าสู่ระบบ
        </button>
      </div>
    </section>
  );
}