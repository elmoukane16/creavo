/** Shows a title with its last word, the key one, in the orange gradient. A one-word title stays plain. */
export function GlowTitle({ children }: { children: string }) {
  const at = children.lastIndexOf(" ") + 1;
  return at ? <>{children.slice(0, at)}<span className="text-glow pb-[0.12em]">{children.slice(at)}</span></> : children;
}
