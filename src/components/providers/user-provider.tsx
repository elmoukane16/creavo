"use client";

import * as React from "react";
import { browserClient } from "@/lib/supabase/client";
import { supabaseEnabled } from "@/lib/supabase/env";
import { DEMO_USER, profileOf, type UserProfile } from "@/lib/user-profile";

const NOBODY: UserProfile = { id: "", fullName: "", firstName: "", email: "", avatarUrl: null };
const UserContext = React.createContext<UserProfile | null>(null);

/**
 * Pages are sent as plain frames with nothing private in them, so they arrive at once and can be kept close to the merchant.
 * proxy.ts has already checked the session before sending one; the name is then read from that session in the browser, and
 * every figure still comes from the database, which checks the session again for each request.
 */
export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<UserProfile | null>(supabaseEnabled ? null : DEMO_USER);
  React.useEffect(() => {
    if (!supabaseEnabled) return;
    let here = true;
    void browserClient().auth.getSession().then(({ data: { session }, error }) => {
      if (!here) return;
      if (session) setUser(profileOf(session.user.id, session.user.email, session.user.user_metadata));
      else if (!error) window.location.replace("/sign-in");
    });
    return () => { here = false; };
  }, []);
  return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
}

/** False until the merchant is known. Pages wait for it; the frame around them does not. */
export const useUserReady = () => React.useContext(UserContext) !== null;

/** Inside a page this is always the signed-in merchant. In the frame it is empty for the first moment. */
export const useUser = (): UserProfile => React.useContext(UserContext) ?? NOBODY;
