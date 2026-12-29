type Point = { label: string; video: number; image: number; copy: number };

const series = [
  { key: "video", label: "Video jobs", color: "bg-accent" },
  { key: "image", label: "Images", color: "bg-ink" },
  { key: "copy", label: "Copy and scripts", color: "bg-ink/25" },
] as const;

export function ActivityChart({ data }: { data: Point[] }) {
  const max = Math.max(1, ...data.map((d) => d.video + d.image + d.copy));
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-4 text-xs text-muted">
        {series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><span className={`size-2 rounded-full ${s.color}`} />{s.label}</span>)}
      </div>
      <div className="flex h-40 items-end gap-1.5" role="img" aria-label="AI generations per day, last 14 days">
        {data.map((d) => (
          <div key={d.label} className="flex h-full flex-1 flex-col-reverse overflow-hidden rounded-t-md" title={`${d.label}: ${d.video} video jobs, ${d.image} images, ${d.copy} copy and scripts`} style={{ height: `${((d.video + d.image + d.copy) / max) * 100}%`, alignSelf: "flex-end" }}>
            {series.map((s) => <div key={s.key} className={s.color} style={{ flex: d[s.key] }} />)}
          </div>
        ))}
      </div>
    </div>
  );
}