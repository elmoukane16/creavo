import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cookieOptions, supabaseKey, supabaseUrl } from "./env";

export async function serverClient() {
  const jar = await cookies();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        // Server components cannot write cookies; proxy.ts refreshes the session for them.
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {}
      },
    },
  });
}
