import { cn } from "@/lib/utils";

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span className={cn("grid size-9 place-items-center rounded-full bg-ink text-xs font-semibold text-white", className)}>
      {initials}
    </span>
  );
}