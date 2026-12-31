"use client";

import * as React from "react";

/** False until the page is interactive: a form sent before then would put what was typed in the address. */
export const useHydrated = () => React.useSyncExternalStore(() => () => {}, () => true, () => false);
