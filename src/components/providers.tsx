"use client";

import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { PwaUpdater } from "@/components/layout/pwa-updater";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
      <Toaster position="top-center" richColors closeButton offset={{ top: "max(16px, env(safe-area-inset-top))" }} />
      <PwaUpdater />
    </ThemeProvider>
  );
}
