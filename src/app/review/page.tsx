import { ClientGate } from "@/components/layout/client-gate";
import type { Metadata } from "next";
import { EveningReview } from "@/components/review/evening-review";

export const metadata: Metadata = { title: "Abend-Review" };

export default function Page() {
  return (
    <ClientGate>
      <EveningReview />
    </ClientGate>
  );
}
