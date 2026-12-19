export default function DashboardLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      {/* Header / Filter Bar Skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/90 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="h-9 w-40 rounded-xl bg-zinc-100" />
          <div className="h-9 w-32 rounded-xl bg-zinc-100" />
          <div className="h-9 w-32 rounded-xl bg-zinc-100" />
          <div className="h-9 w-24 rounded-xl bg-zinc-200/80" />
        </div>
        <div className="h-8 w-28 rounded-xl bg-zinc-100" />
      </div>

      {/* KPI Strip Skeleton */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-zinc-200/90 bg-white p-4 space-y-2.5"
          >
            <div className="h-3 w-20 rounded-full bg-zinc-100" />
            <div className="h-6 w-14 rounded-lg bg-zinc-200/80" />
            <div className="h-2.5 w-24 rounded-full bg-zinc-100" />
          </div>
        ))}
      </div>

      {/* Content Cards Skeleton */}
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, cardIdx) => (
          <div
            key={cardIdx}
            className="rounded-2xl border border-zinc-200/90 bg-white overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
              <div className="h-4 w-36 rounded-full bg-zinc-200/80" />
              <div className="h-3 w-16 rounded-full bg-zinc-100" />
            </div>
            <div className="divide-y divide-zinc-100">
              {Array.from({ length: 4 }).map((__, rowIdx) => (
                <div
                  key={rowIdx}
                  className="flex items-center justify-between gap-4 px-5 py-3.5"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3 w-28 rounded-full bg-zinc-200/80" />
                    <div className="h-3 w-3/4 rounded-full bg-zinc-100" />
                  </div>
                  <div className="h-5 w-16 rounded-full bg-zinc-100 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
