import { ClientGate } from "@/components/layout/client-gate";
import type { Metadata } from "next";
import { SettingsPage } from "@/components/settings/settings-page";

export const metadata: Metadata = { title: "Einstellungen" };

export default function Page() {
  return (
    <ClientGate>
      <SettingsPage />
    </ClientGate>
  );
}
