"use client";

import * as React from "react";
import { currentLanguage, watchLanguage, type AppLanguage } from "./language-store";

export { setLanguage, type AppLanguage } from "./language-store";

/** Kept on this device. The first paint is English, like the page the server sent, then the chosen language. */
export const useLanguage = () => React.useSyncExternalStore(watchLanguage, currentLanguage, () => "en" as AppLanguage);
