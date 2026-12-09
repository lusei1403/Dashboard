import { ClientGate } from "@/components/layout/client-gate";
import type { Metadata } from "next";
import { HealthPage } from "@/components/health/health-page";

export const metadata: Metadata = { title: "Gesundheit" };

export default function Page() {
  return (
    <ClientGate>
      <HealthPage />
    </ClientGate>
  );
}
