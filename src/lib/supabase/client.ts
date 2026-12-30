"use client";

import { createBrowserClient } from "@supabase/ssr";
import { cookieOptions, supabaseKey, supabaseUrl } from "./env";

/** Acts as the signed-in user, so Row Level Security applies to every call. */
export const browserClient = () => createBrowserClient(supabaseUrl, supabaseKey, { cookieOptions });
