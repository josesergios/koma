export function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/5 bg-[#151C2C]">
      <div className="aspect-[2/3] w-full animate-pulse bg-slate-800/80" />
      <div className="space-y-2.5 p-3">
        <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-800" />
        <div className="h-2 w-full animate-pulse rounded-full bg-slate-800" />
        <div className="flex items-center justify-between pt-1">
          <div className="h-7 w-14 animate-pulse rounded-lg bg-slate-800" />
          <div className="h-7 w-14 animate-pulse rounded-lg bg-slate-800" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonCard key={idx} />
      ))}
    </div>
  );
}
