"use client";

import * as React from "react";
import type { Account } from "@/lib/account";

const AccountContext = React.createContext<Account | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = React.useState<Account | null>(null);
  React.useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Account>) : null))
      .then(setAccount)
      .catch(() => setAccount(null));
  }, []);
  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}

/** Null while loading. */
export const useAccount = () => React.useContext(AccountContext);
