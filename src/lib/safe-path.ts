/**
 * A path on this site to send someone to, or "/". Browsers drop tabs and line breaks and read "\\" as "/",
 * so those could turn a harmless-looking path into another website.
 */
export function safePath(wanted: string | null | undefined): string {
  return wanted && /^\/(?!\/)/.test(wanted) && !/[\u0000-\u001f\\]/.test(wanted) ? wanted : "/";
}
