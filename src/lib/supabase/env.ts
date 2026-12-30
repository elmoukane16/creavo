// Written out in full so Next.js can inline the values into browser code.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

/** When false the app runs as a demo: no sign-in, products kept in the browser. */
export const supabaseEnabled = Boolean(supabaseUrl && supabaseKey);
export const googleEnabled = supabaseEnabled && process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

export const cookieOptions = { sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" } as const;
