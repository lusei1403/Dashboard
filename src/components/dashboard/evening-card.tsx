import Link from "next/link";
import { ArrowRight, MoonStar } from "lucide-react";
import { Card } from "@/components/ui/card";

/** Ab 17 Uhr: Einladung, den Tag abzuschließen (Abend-Review). */
export function EveningCard({ open }: { open: number }) {
  return (
    <Link href="/review" data-testid="evening-card" className="group block">
      <Card className="flex-row items-center gap-3 border-primary/40 bg-primary/5 px-5 py-4 transition-colors group-hover:bg-primary/10">
        <MoonStar className="size-5 text-primary" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">Tag abschließen</div>
          <div className="text-sm text-muted-foreground">
            {open ? `${open} offen – auf morgen verschieben?` : "Alles erledigt. Morgen schon planen?"}
          </div>
        </div>
        <ArrowRight className="size-4 text-muted-foreground" />
      </Card>
    </Link>
  );
}
