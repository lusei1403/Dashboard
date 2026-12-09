import { ClientGate } from "@/components/layout/client-gate";
import type { Metadata } from "next";
import { DayPlan } from "@/components/plan/day-plan";

export const metadata: Metadata = { title: "Tagesplan" };

export default function Page() {
  return (
    <ClientGate>
      <DayPlan />
    </ClientGate>
  );
}
