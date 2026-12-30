"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { SidebarContent } from "./sidebar";
import { Topbar } from "./topbar";
import { Button } from "@/components/ui/button";
import { UserProvider } from "@/components/providers/user-provider";
import { AccountProvider } from "@/components/providers/account-provider";
import type { UserProfile } from "@/lib/user";

export function DashboardShell({ children, user }: { children: React.ReactNode; user: UserProfile }) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();

  React.useEffect(() => setOpen(false), [pathname]);
  React.useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <UserProvider user={user}>
    <AccountProvider>
    <div className="min-h-dvh bg-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden h-dvh w-64 border-r border-line bg-white lg:block">
        <SidebarContent />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 h-dvh w-72 max-w-[85vw] bg-white shadow-xl" role="dialog" aria-modal="true" aria-label="Navigation">
            <Button variant="ghost" size="icon" className="absolute right-2 top-3" onClick={() => setOpen(false)} aria-label="Close navigation">
              <X className="size-5" />
            </Button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="min-w-0 lg:pl-64">
        <Topbar onMenuClick={() => setOpen(true)} />
        <main className="mx-auto w-full min-w-0 max-w-7xl overflow-x-clip px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
    </AccountProvider>
    </UserProvider>
  );
}