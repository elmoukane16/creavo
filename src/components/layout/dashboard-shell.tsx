"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { SidebarContent } from "./sidebar";
import { Topbar } from "./topbar";
import { Button } from "@/components/ui/button";
import { headerTitles } from "@/config/nav";
import { cn } from "@/lib/utils";
import { UserProvider } from "@/components/providers/user-provider";
import { AccountProvider } from "@/components/providers/account-provider";
import type { UserProfile } from "@/lib/user";

export function DashboardShell({ children, user }: { children: React.ReactNode; user: UserProfile }) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const closeButton = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => setOpen(false), [pathname]);
  React.useEffect(() => {
    if (!open) return;
    // The page behind is inert while the menu is open, so the keyboard stays in the menu, then returns to where it was.
    const before = document.activeElement as HTMLElement | null;
    const wide = window.matchMedia("(min-width: 64rem)"); // the menu is always visible from here on
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", close);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", close);
      before?.focus();
    };
  }, [open]);

  return (
    <UserProvider user={user}>
    <AccountProvider>
    <div className={cn("min-h-dvh", pathname in headerTitles ? "bg-canvas" : "bg-white")}>
      <a href="#main" inert={open} className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:shadow-lg">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-40 hidden h-dvh w-64 lg:block">
        <SidebarContent />
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 h-dvh w-72 max-w-[85vw] shadow-xl" role="dialog" aria-modal="true" aria-label="Navigation">
            <Button ref={closeButton} variant="ghost" size="icon" className="absolute right-2 top-3 text-mist hover:bg-charcoal-soft hover:text-white" onClick={() => setOpen(false)} aria-label="Close navigation">
              <X className="size-5" />
            </Button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="min-w-0 lg:pl-64" inert={open}>
        <Topbar onMenuClick={() => setOpen(true)} />
        <main id="main" tabIndex={-1} className="outline-none mx-auto w-full min-w-0 max-w-7xl overflow-x-clip px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
    </AccountProvider>
    </UserProvider>
  );
}