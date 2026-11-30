'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';

export function StippleFooter() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(420, Math.floor(rect.height));
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      let seed = 4219;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      const peakHeight = (nx: number) => {
        const p1 = Math.exp(-Math.pow((nx - 0.48) / 0.11, 2)) * 0.68;
        const p2 = Math.exp(-Math.pow((nx - 0.56) / 0.08, 2)) * 0.48;
        const p3 = Math.exp(-Math.pow((nx - 0.63) / 0.09, 2)) * 0.38;
        const p4 = Math.exp(-Math.pow((nx - 0.37) / 0.13, 2)) * 0.3;
        const base = Math.exp(-Math.pow((nx - 0.5) / 0.34, 2)) * 0.18;
        return Math.min(0.8, p1 + p2 * 0.65 + p3 * 0.55 + p4 * 0.6 + base);
      };

      const totalDots = Math.min(24000, Math.floor(w * 19));
      for (let i = 0; i < totalDots; i++) {
        const nx = rand();
        const peak = peakHeight(nx);
        const yFromBottom = Math.pow(rand(), 1.35) * peak * h;
        const scatter = (rand() - 0.5) * 42 * (yFromBottom / (h * 0.6 + 1));
        const y = h - yFromBottom + scatter;
        if (y < 0 || y > h) continue;
        const distFromEdge = (peak * h - yFromBottom) / (peak * h + 1);
        const alpha = Math.max(0.08, Math.min(0.92, 0.25 + distFromEdge * 0.75 + (rand() - 0.5) * 0.2));
        const r = rand() > 0.86 ? 1.55 : 0.95;
        const isWarm = rand() > 0.78 && distFromEdge < 0.45;
        ctx.fillStyle = isWarm ? `rgba(242,134,92,${alpha.toFixed(2)})` : `rgba(248,236,218,${alpha.toFixed(2)})`;
        ctx.fillRect(nx * w, y, r, r);
      }

      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = `rgba(245,238,226,${(0.08 + rand() * 0.3).toFixed(2)})`;
        ctx.fillRect(rand() * w, rand() * h, 1, 1);
      }
    };

    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, []);

  return (
    <div className="px-2 sm:px-4 pb-3 sm:pb-4 mt-12 sm:mt-16">
      <footer className="relative bg-[#111318] text-slate-400 rounded-2xl sm:rounded-3xl pt-10 sm:pt-14 overflow-hidden min-h-[380px] sm:min-h-[500px] flex flex-col justify-between">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-[1]" />
        <div className="relative z-[2] max-w-7xl mx-auto w-full px-6 sm:px-10">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-8">
            <div className="col-span-2">
              <div className="flex items-center gap-2.5 mb-3">
                <span className="w-8 h-8 rounded-lg bg-[#F2542D] text-white flex items-center justify-center">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <path d="M4 19h16" />
                    <path d="M5 15l4-8 4 5 3-4 3 7" />
                  </svg>
                </span>
                <span className="font-heading font-extrabold text-2xl uppercase text-white">TrackHub</span>
              </div>
              <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                Enterprise athletics management for organizers, athletes, referees, and fans across Uganda.
              </p>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 mb-3">Platform</div>
              <ul className="space-y-2 text-sm text-slate-200">
                <li><Link href="/" className="hover:text-[#F2542D]">Events Catalog</Link></li>
                <li><Link href="/results" className="hover:text-[#F2542D]">Official Results</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 mb-3">Portals</div>
              <ul className="space-y-2 text-sm text-slate-200">
                <li><Link href="/login" className="hover:text-[#F2542D]">Sign In</Link></li>
                <li><Link href="/register" className="hover:text-[#F2542D]">Athlete &amp; Fan Signup</Link></li>
                <li><Link href="/console" className="hover:text-[#F2542D]">Management Console</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 mb-3">Operations</div>
              <ul className="space-y-2 text-sm text-slate-200">
                <li><Link href="/console/scanner" className="hover:text-[#F2542D]">Offline QR Scanner</Link></li>
                <li><Link href="/console/analytics" className="hover:text-[#F2542D]">Live Analytics</Link></li>
                <li><Link href="/console/reports" className="hover:text-[#F2542D]">PDF &amp; Excel Exports</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 mb-3">Payments</div>
              <ul className="space-y-2 text-sm text-slate-200">
                <li>MTN MoMo</li>
                <li>Airtel Money</li>
                <li>Bank Cards (UGX)</li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap justify-between items-center gap-2 text-xs text-slate-400">
            <span>&copy; 2026 TrackHub Uganda. All rights reserved.</span>
            <span>Connecting Athletes, Events and Fans &mdash; Kampala, Uganda</span>
          </div>
        </div>

        <div className="relative z-[3] w-full overflow-hidden text-center select-none pt-16 leading-none" aria-hidden="true">
          <span className="block font-heading font-extrabold uppercase text-white text-[clamp(5.2rem,23vw,21rem)] leading-[0.75] tracking-tight translate-y-[6%]">
            TrackHub
          </span>
        </div>
      </footer>
    </div>
  );
}
