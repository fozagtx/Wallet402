"use client";

import { useEffect, useRef } from "react";

// A live ASCII field: an animated interference pattern drawn as characters,
// denser where the field is brighter, with a ripple that follows the pointer.
// One canvas, no dependencies. Shows a single still frame for reduced motion.

const RAMP = " .:-=+*#%@";

export function AsciiField({ className = "", color = "29, 23, 48", cell = 13 }: { className?: string; color?: string; cell?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let raf = 0;
    const pointer = { x: -9999, y: -9999, strength: 0 };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / (cell * 0.62));
      rows = Math.ceil(h / cell);
      ctx.font = `${cell}px var(--font-geist-mono), ui-monospace, monospace`;
      ctx.textBaseline = "top";
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const cw = cell * 0.62;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const px = x * cw;
          const py = y * cell;
          const nx = x / cols;
          const ny = y / rows;
          let v =
            Math.sin(nx * 9 + t * 0.9) * 0.35 +
            Math.sin(ny * 7 - t * 0.7 + nx * 3) * 0.35 +
            Math.sin((nx + ny) * 12 + t * 1.3) * 0.2 +
            Math.sin(Math.hypot(nx - 0.6, ny - 0.4) * 22 - t * 2) * 0.25;
          const d = Math.hypot(px - pointer.x, py - pointer.y);
          if (pointer.strength > 0 && d < 220) v += Math.cos(d / 14 - t * 6) * (1 - d / 220) * 0.9 * pointer.strength;
          const n = Math.max(0, Math.min(1, (v + 1) / 2));
          const i = Math.floor(n * (RAMP.length - 1));
          if (i === 0) continue;
          ctx.fillStyle = `rgba(${color}, ${0.12 + n * 0.55})`;
          ctx.fillText(RAMP[i], px, py);
        }
      }
    };

    const loop = (ms: number) => {
      pointer.strength *= 0.985;
      draw(ms / 1000);
      raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left;
      pointer.y = e.clientY - r.top;
      pointer.strength = 1;
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reduced) draw(2);
    });
    ro.observe(canvas);
    if (reduced) draw(2);
    else {
      raf = requestAnimationFrame(loop);
      window.addEventListener("pointermove", onMove);
    }
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [cell, color]);

  return <canvas ref={ref} aria-hidden className={`block size-full ${className}`} />;
}
