import { ClientGate } from "@/components/layout/client-gate";
import { PlanTabs } from "@/components/layout/plan-tabs";
import type { Metadata } from "next";
import { DayPlan } from "@/components/plan/day-plan";

export const metadata: Metadata = { title: "Tagesplan" };

export default function Page() {
  return (
    <>
      <PlanTabs />
      <ClientGate>
        <DayPlan />
      </ClientGate>
    </>
  );
}
