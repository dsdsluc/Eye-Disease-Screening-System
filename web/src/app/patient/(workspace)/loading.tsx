import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton for /patient (overview), shaped like the real page: greeting
 * strip, "Cần chú ý", latest-results grid + doctor note, recent activity.
 * Also the default for any /patient workspace page without its own. The
 * PatientHeader stays on screen meanwhile -- it lives in the layout. */
export default function PatientOverviewLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải"
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-8 pb-16 sm:px-6 lg:px-8"
    >
      {/* greeting + profile card */}
      <div className="flex flex-col gap-5 rounded-3xl border border-border/60 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-80 max-w-full" />
        </div>
        <Skeleton className="h-24 w-full rounded-2xl sm:w-72" />
      </div>

      {/* needs attention */}
      <div className="flex flex-col gap-3 rounded-3xl border border-border/60 p-6">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-11 w-full rounded-2xl" />
        <Skeleton className="h-11 w-3/4 rounded-2xl" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* latest results */}
        <div className="rounded-3xl border border-border/60 p-6">
          <Skeleton className="h-3 w-32" />
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex flex-col gap-2.5 rounded-2xl border border-border/60 p-4">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-5 w-20" />
                <Skeleton className="h-3 w-36" />
                <Skeleton className="mt-1 h-3 w-16" />
              </div>
            ))}
          </div>
        </div>
        {/* doctor note */}
        <div className="flex flex-col gap-4 rounded-3xl border border-border/60 p-6">
          <Skeleton className="h-3 w-36" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-full" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="mt-auto h-14 w-full rounded-2xl" />
        </div>
      </div>

      {/* recent activity */}
      <div className="rounded-3xl border border-border/60 p-6">
        <Skeleton className="h-3 w-32" />
        <div className="mt-4 flex flex-col gap-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-2 w-2 rounded-full" />
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-3 flex-1" />
              <Skeleton className="h-3 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
