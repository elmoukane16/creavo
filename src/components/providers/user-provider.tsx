"use client";

import * as React from "react";
import type { UserProfile } from "@/lib/user";

const UserContext = React.createContext<UserProfile | null>(null);

export function UserProvider({ user, children }: { user: UserProfile; children: React.ReactNode }) {
  return <UserContext.Provider value={user}>{children}</UserContext.Provider>;
}

export function useUser(): UserProfile {
  const user = React.useContext(UserContext);
  if (!user) throw new Error("useUser must be used inside <UserProvider>");
  return user;
}