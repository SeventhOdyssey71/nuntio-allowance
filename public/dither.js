// Ordered (Bayer) dithering of soft blobs into square pixels. Deterministic, drawn once per size.
export function dither(canvas, {cell = 4, color = "#121212", blobs = [[0.2, 0.8, 0.45], [0.85, 0.35, 0.5]], density = 1, background = null} = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const draw = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, w, h); }
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    ctx.fillStyle = color;
    const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const u = x / cols, v = y / rows;
      let lum = 0;
      for (const [bx, by, r] of blobs) { const d = Math.hypot((u - bx) * (w / h), v - by) / r; lum = Math.max(lum, Math.max(0, 1 - d * d)); }
      lum *= density;
      if (lum > (B[(y % 4) * 4 + (x % 4)] + 0.5) / 16) ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
    }
  };
  draw();
  new ResizeObserver(draw).observe(canvas);
}
