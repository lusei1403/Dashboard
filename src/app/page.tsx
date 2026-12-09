import { ClientGate } from "@/components/layout/client-gate";
import { Dashboard } from "@/components/dashboard/dashboard";

export default function Page() {
  return (
    <ClientGate>
      <Dashboard />
    </ClientGate>
  );
}
