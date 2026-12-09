"use client";

import { useEffect, useState } from "react";
import { todayStr } from "@/lib/date";
import { revalidateAll } from "@/lib/data/cache";

/**
 * Heutiges Datum (Wien). Aktualisiert sich nach Mitternacht und wenn die App
 * wieder in den Vordergrund kommt (wichtig für die installierte iPhone-App).
 */
export function useToday(): string {
  const [today, setToday] = useState(todayStr);
  useEffect(() => {
    const check = () => {
      const t = todayStr();
      setToday((prev) => {
        if (prev !== t) revalidateAll();
        return t;
      });
    };
    const id = window.setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return today;
}
