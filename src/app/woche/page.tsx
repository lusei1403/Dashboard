import { ClientGate } from "@/components/layout/client-gate";
import type { Metadata } from "next";
import { WeekView } from "@/components/week/week-view";

export const metadata: Metadata = { title: "Woche" };

export default function Page() {
  return (
    <ClientGate>
      <WeekView />
    </ClientGate>
  );
}
