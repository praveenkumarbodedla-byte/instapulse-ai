export default function OverviewSkeleton() {
  return (
    <div
      className="ov-shell flex min-h-screen w-full overflow-x-hidden"
      role="status"
      aria-label="Loading your Instagram studio"
    >
      {/* Slim desktop rail skeleton */}
      <aside className="hidden md:flex w-[76px] shrink-0 flex-col items-center justify-between py-5 border-r border-white/[0.08] bg-[#060708]">
        <div className="flex flex-col items-center gap-6">
          <div className="w-8 h-5 rounded bg-white/[0.08] animate-pulse" />
          <div className="w-11 h-11 rounded-[14px] bg-white/[0.08] animate-pulse" />
          <div className="w-9 h-9 rounded-xl bg-white/[0.05] animate-pulse" />
          <div className="w-9 h-9 rounded-xl bg-white/[0.05] animate-pulse" />
        </div>
        <div className="w-9 h-9 rounded-xl bg-white/[0.05] animate-pulse" />
      </aside>

      {/* Main area skeleton */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Hero skeleton */}
        <div className="relative h-[62svh] min-h-[420px] max-h-[580px] bg-[#0A0B0D] flex flex-col justify-between p-5 sm:p-8 lg:px-12">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-5 w-24 rounded bg-white/[0.09] animate-pulse" />
              <div className="h-4 w-px bg-white/[0.1]" />
              <div className="h-4 w-16 rounded bg-white/[0.06] animate-pulse" />
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-white/[0.08] animate-pulse" />
              <div className="hidden sm:block h-4 w-24 rounded bg-white/[0.07] animate-pulse" />
            </div>
          </div>

          {/* Copy skeleton */}
          <div className="my-auto max-w-md space-y-4">
            <div className="h-14 sm:h-16 w-64 rounded-lg bg-white/[0.08] animate-pulse" />
            <div className="h-14 sm:h-16 w-72 rounded-lg bg-white/[0.06] animate-pulse" />
            <div className="h-4 w-60 rounded bg-white/[0.05] animate-pulse mt-2" />
            <div className="h-12 w-48 rounded-full bg-white/[0.08] animate-pulse mt-4" />
          </div>

          <div />
        </div>

        {/* Cards row skeleton */}
        <div className="px-5 sm:px-8 lg:px-12 py-6 space-y-4">
          <div className="h-6 w-28 rounded bg-white/[0.08] animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="aspect-[16/9] rounded-2xl bg-white/[0.05] border border-white/[0.06] animate-pulse"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
