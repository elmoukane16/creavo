import { workerSource } from "@/lib/worker";

export const dynamic = "force-static";

/** Never kept by the browser or on the way, so a new worker, or its off switch, reaches phones at the next opening. */
export const GET = () => new Response(workerSource(), { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" } });
