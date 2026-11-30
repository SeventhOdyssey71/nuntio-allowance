"use client";
import {useEffect, useRef} from "react";

type Blob = [x: number, y: number, r: number];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Ordered (Bayer) dithering of soft blobs into square pixels. Deterministic; redrawn only on resize.
export function Dither({blobs, cell = 4, className, style}: {blobs: Blob[]; cell?: number; className?: string; style?: React.CSSProperties}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = getComputedStyle(canvas).color;
      const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const u = x / cols, v = y / rows;
        let lum = 0;
        for (const [bx, by, r] of blobs) { const d = Math.hypot((u - bx) * (w / h), v - by) / r; lum = Math.max(lum, Math.max(0, 1 - d * d)); }
        if (lum > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16) ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [blobs, cell]);
  return <canvas ref={ref} className={`dither ${className ?? ""}`} style={style} aria-hidden="true" />;
}
