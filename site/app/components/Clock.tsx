"use client";
import {useEffect, useState} from "react";

export function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  if (!now) return <>—</>;
  return <>{now.toLocaleDateString(undefined, {weekday: "long", month: "short", day: "numeric", year: "numeric"})}<br />{now.toLocaleTimeString()}</>;
}
