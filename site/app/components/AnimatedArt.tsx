"use client";
import {useEffect, useRef, useState} from "react";

/**
 * A 3D still that comes alive: the still paints first, then, 3 s after the page has loaded and once
 * the art is in view, a seamless loop of the same scene fades in over
 * it. Skipped for people who ask for reduced motion, and in dark mode (the loops have light grounds).
 */
export function AnimatedArt({video, className, children}: {video: string; className?: string; children: React.ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia("(prefers-color-scheme: dark)").matches) return;
    const el = ref.current;
    if (!el) return;
    let io: IntersectionObserver | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setSrc(video); io?.disconnect(); } }, {rootMargin: "200px"});
      io.observe(el);
    };
    const onLoad = () => { timer = setTimeout(start, 3000); }; // let the page settle first
    if (document.readyState === "complete") onLoad(); else window.addEventListener("load", onLoad, {once: true});
    return () => { io?.disconnect(); if (timer) clearTimeout(timer); window.removeEventListener("load", onLoad); };
  }, [video]);
  return (
    <div ref={ref} className={`animart ${className ?? ""}`}>
      {children}
      {src && <video src={src} muted loop playsInline autoPlay preload="auto" aria-hidden="true" tabIndex={-1} onPlaying={() => setPlaying(true)} className={playing ? "on" : undefined} />}
    </div>
  );
}
