"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { cameBack } from "@/lib/sheets/draft";
import { AnimatePresence, LazyMotion, m, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { SidebarContent } from "./sidebar";
import { PageLanguage } from "./page-language";
import { TabBar } from "./tab-bar";
import { Topbar } from "./topbar";
import { useT } from "@/lib/i18n/use-t";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { UserProvider, useUserReady } from "@/components/providers/user-provider";
import { AccountProvider } from "@/components/providers/account-provider";
import { isHidden } from "@/config/hidden";
import { AppWorker } from "./app-worker";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { ComingSoon } from "@/components/shared/coming-soon";
import { PageSkeleton } from "@/components/shared/page-skeleton";

/** The moving parts load after the page is drawn. */
const motion = () => import("@/lib/motion-features").then((m) => m.default);

/** True once per opening of the app, not at each page. */
let started = false;

const COLLAPSED = "60px";
const EXPANDED = "300px";

// A screen that cannot hover (a tablet) could never open a collapsed menu, so it stays open there.
const noHover = "(hover: none)";
const watchHover = (onChange: () => void) => {
  const query = window.matchMedia(noHover);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

/** A page needs to know whose it is, so until then its outline holds the place. */
function Page({ children }: { children: React.ReactNode }) {
  const path = usePathname(), home = path === "/";
  if (isHidden(path)) return <ComingSoon />;
  return useUserReady() ? children : home ? <DashboardSkeleton /> : <PageSkeleton />;
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const tr = useT();
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const closeButton = React.useRef<HTMLButtonElement>(null);
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const touchOnly = React.useSyncExternalStore(watchHover, () => window.matchMedia(noHover).matches, () => false);
  const expanded = hovered || focused || touchOnly;
  const still = useReducedMotion();
  const slide = { duration: still ? 0 : 0.25, ease: "easeInOut" as const };

  // An iPhone that closed the app while the merchant was in Google Sheets starts it again here: back to the step they left.
  const router = useRouter();
  React.useEffect(() => {
    if (started) return;
    started = true;
    if (window.location.pathname === "/" && cameBack()) router.replace("/integrations/google-sheets");
  }, [router]);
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
    <UserProvider>
    <AccountProvider>
    <LazyMotion features={motion} strict>
    {/* One animated width drives both the menu and the room the page leaves for it, so they cannot drift apart. */}
    <m.div
      initial={false}
      animate={{ "--sidebar": expanded ? EXPANDED : COLLAPSED }}
      transition={slide}
      className={cn("min-h-dvh", "bg-paper")}
    >
      <a href="#main" inert={open} className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[70] focus:rounded-field focus:bg-raised focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:shadow-lg">{tr("Skip to content")}</a>
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden h-dvh w-(--sidebar,60px) overflow-hidden lg:block"
        onPointerEnter={(e) => e.pointerType !== "touch" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        // Only keyboard focus holds it open: a clicked link keeps focus after the pointer has left.
        onFocus={(e) => setFocused(e.target.matches(":focus-visible"))}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocused(false)}
      >
        <SidebarContent collapsed={!expanded} />
      </aside>

      <AnimatePresence>
        {open && (
          <div key="menu" className="fixed inset-0 z-50 lg:hidden">
            <m.div className="absolute inset-0 bg-scrim" onClick={() => setOpen(false)} aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={slide} />
            <m.aside className="absolute inset-y-0 left-0 h-dvh w-[300px] max-w-[85vw] shadow-xl" role="dialog" aria-modal="true" aria-label={tr("Navigation")} initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={slide}>
              <Button ref={closeButton} variant="ghost" size="icon" className="absolute right-2 top-2.5 size-11 text-mist hover:bg-cream hover:text-ink" onClick={() => setOpen(false)} aria-label={tr("Close navigation")}>
                <X className="size-5" />
              </Button>
              <SidebarContent onNavigate={() => setOpen(false)} />
            </m.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="corner-light min-w-0 lg:pl-(--sidebar,60px)" inert={open}>
        <Topbar onMenuClick={() => setOpen(true)} />
        <main id="main" tabIndex={-1} className="outline-none mx-auto w-full min-w-0 max-w-7xl overflow-x-clip px-4 pt-6 pb-(--tab-space) sm:px-6 sm:pt-8 lg:px-8 lg:pb-[max(2rem,var(--badge-space))]">
          <Page>{children}</Page>
        </main>
        <TabBar />
        <AppWorker />
        <PageLanguage />
      </div>
    </m.div>
    </LazyMotion>
    </AccountProvider>
    </UserProvider>
  );
}