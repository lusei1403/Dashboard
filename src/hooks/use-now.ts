"use client";

import { useEffect, useState } from "react";
import { nowMinutes } from "@/lib/date";

/** Aktuelle Minute des Tages (Wien), aktualisiert sich alle 30 Sekunden. */
export function useNowMinutes(): number {
  const [now, setNow] = useState(nowMinutes);
  useEffect(() => {
    const id = window.setInterval(() => setNow(nowMinutes()), 30_000);
    const vis = () => setNow(nowMinutes());
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);
  return now;
}
