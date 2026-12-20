"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, ChevronRight } from "lucide-react";

export function GhostSplashScreen({
  visible,
  prefix = "GHOST",
  highlight = "GANG",
  subtitle = "MANAGEMENT & OPERATIONS DASHBOARD",
  onStart,
}: {
  visible: boolean;
  prefix?: string;
  highlight?: string;
  subtitle?: string;
  onStart: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const count = window.innerWidth < 640 ? 28 : 56;
    const dots = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.7 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -0.15 - Math.random() * 0.35,
      a: 0.15 + Math.random() * 0.55,
      red: Math.random() > 0.35,
    }));

    const render = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (const p of dots) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) p.y = h + 10;
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.red
          ? `rgba(239, 68, 68, ${p.a})`
          : `rgba(255, 255, 255, ${p.a * 0.65})`;
        ctx.fill();
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [visible]);

  const stopAudio = () => {
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
      masterGainRef.current = null;
    }
  };

  useEffect(() => {
    if (!visible) {
      setSoundOn(false);
      stopAudio();
    }
    return () => stopAudio();
  }, [visible]);

  const toggleSound = async () => {
    if (soundOn) {
      setSoundOn(false);
      stopAudio();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.value = 0.045;
      gain.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = "sawtooth";
      osc1.frequency.value = 55;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 180;

      osc1.connect(filter);
      filter.connect(gain);
      osc1.start();

      audioCtxRef.current = ctx;
      masterGainRef.current = gain;
      setSoundOn(true);
    } catch {
      setSoundOn(false);
    }
  };

  return (
    <div
      onMouseMove={(e) => {
        const nx = (e.clientX / window.innerWidth - 0.5) * 2;
        const ny = (e.clientY / window.innerHeight - 0.5) * 2;
        setTilt({ x: nx * 14, y: ny * 10 });
      }}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#050304] transition-transform duration-900 ease-in-out ${
        visible ? "translate-y-0" : "pointer-events-none -translate-y-full"
      }`}
    >
      <div
        aria-hidden="true"
        className="ghost-splash-aura pointer-events-none absolute inset-0"
        style={{
          transform: `translate3d(${tilt.x * -0.6}px, ${tilt.y * -0.6}px, 0)`,
        }}
      />
      <div aria-hidden="true" className="ghost-splash-grid pointer-events-none absolute inset-0 opacity-45" />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

      <div
        className="relative z-10 flex flex-col items-center px-4 text-center"
        style={{
          transform: `translate3d(${tilt.x * 0.45}px, ${tilt.y * 0.45}px, 0)`,
        }}
      >
        <div className="relative select-none">
          <h1 className="ghost-splash-title text-5xl font-black uppercase tracking-[0.06em] text-white sm:text-7xl md:text-8xl">
            <span>{prefix}</span>
            <span className="relative inline-block text-white">
              {highlight}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-x-2 top-1/2 h-[2px] -rotate-12 bg-gradient-to-r from-transparent via-red-500 to-transparent opacity-90"
              />
            </span>
          </h1>
        </div>

        <p className="mt-4 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.34em] text-zinc-300/90 sm:text-xs">
          <span>{subtitle}</span>
          <span className="inline-block h-3.5 w-[3px] animate-pulse bg-red-500" />
        </p>

        <button
          type="button"
          onClick={() => {
            setSoundOn(false);
            stopAudio();
            onStart();
          }}
          className="ghost-splash-start touch-manipulation mt-9 inline-flex items-center gap-3 rounded-xl border border-red-400/35 bg-gradient-to-b from-red-800/90 to-red-950/95 px-9 py-3.5 font-mono text-sm font-extrabold uppercase tracking-[0.28em] text-white shadow-[0_0_38px_rgba(220,38,38,0.45)]"
        >
          <span>START</span>
          <ChevronRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
        </button>
      </div>

      <button
        type="button"
        onClick={toggleSound}
        className="touch-manipulation fixed bottom-5 left-5 z-20 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-black/75 px-3.5 py-2 text-xs font-medium text-zinc-200 backdrop-blur-md transition hover:border-red-500/60 hover:text-white"
      >
        {soundOn ? <Volume2 className="h-4 w-4 text-red-400" /> : <VolumeX className="h-4 w-4 text-zinc-400" />}
        <span>{soundOn ? "เสียงเปิด" : "เสียงปิด"}</span>
      </button>
    </div>
  );
}