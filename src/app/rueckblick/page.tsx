import { ClientGate } from "@/components/layout/client-gate";
import type { Metadata } from "next";
import { PlanTabs } from "@/components/layout/plan-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { WeekReview } from "@/components/review/week-review";

export const metadata: Metadata = { title: "Rückblick" };

export default function Page() {
  return (
    <>
      <PlanTabs />
      <ClientGate>
        <PageHeader title="Rückblick" subtitle="Deine Woche in Zahlen" />
        <WeekReview />
      </ClientGate>
    </>
  );
}
