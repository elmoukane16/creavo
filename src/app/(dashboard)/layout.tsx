import { preconnect } from "react-dom";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { AppBoundary, AppReady } from "@/components/layout/app-boundary";
import { Night } from "@/components/layout/night";
import { homeScreen } from "@/lib/home-screen";
import { WATCH } from "@/lib/recovery";
import { supabaseUrl } from "@/lib/supabase/env";

export const metadata = { appleWebApp: homeScreen };

/** A frame with nothing private in it, so it is made once and sent as a file. See components/providers/user-provider. */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  // The database connection opens while the page's code loads, instead of after it.
  if (supabaseUrl) preconnect(supabaseUrl, { crossOrigin: "anonymous" });
  return (
    <>
      <Night />
      <script dangerouslySetInnerHTML={{ __html: WATCH }} />
      <AppBoundary><DashboardShell>{children}</DashboardShell><AppReady /></AppBoundary>
    </>
  );
}
