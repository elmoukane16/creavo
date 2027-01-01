"use client";

import Link from "next/link";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { useT } from "@/lib/i18n/use-t";

/** At the address of a tool listed in config/hidden. */
export function ComingSoon() {
  const tr = useT();
  return (
    <Card>
      <EmptyState icon={Clock} title="Coming soon" description="This tool is not open yet. Your orders, products and shops work as usual.">
        <Button asChild><Link href="/">{tr("Back to the dashboard")}</Link></Button>
      </EmptyState>
    </Card>
  );
}
