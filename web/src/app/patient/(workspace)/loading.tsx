import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton for /patient (overview), shaped like the real page: header row,
 * attention strip, five status tiles in a row, doctor note + recent
 * activity side by side. Also the default for any /patient workspace page
 * without its own. The PatientHeader stays on screen meanwhile. */
export default function PatientOverviewLoading() {
  return (
    <div aria-busy="true" aria-label="Đang tải" className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 pt-6 pb-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-40" />
          <div className="flex flex-wrap items-center gap-3">
            <Skeleton className="h-7 w-72 max-w-full" />
            <Skeleton className="h-5 w-28 rounded-full" />
            <Skeleton className="h-5 w-32 rounded-full" />
          </div>
        </div>
        <div className="flex gap-3">
          <Skeleton className="h-15 w-52 rounded-xl" />
          <Skeleton className="h-11 w-36 rounded-xl" />
        </div>
      </div>

      <Skeleton className="h-11 w-full rounded-xl" />

      <div>
        <Skeleton className="mb-2 h-4 w-36" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex flex-col gap-2.5 rounded-xl border border-border/60 bg-card p-3.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-6 w-20" />
              <Skeleton className="h-4 w-24 rounded-full" />
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        {[0, 1].map((k) => (
          <div key={k} className="overflow-hidden rounded-2xl border border-border/70 bg-card">
            <div className="flex items-center gap-2 border-b border-border/60 px-5 py-3">
              <Skeleton className="h-4 w-4 rounded" />
              <Skeleton className="h-3.5 w-36" />
            </div>
            <div className="flex flex-col gap-3 p-5">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-2 w-2 rounded-full" />
                  <Skeleton className="h-3.5 flex-1" />
                  <Skeleton className="h-3 w-16" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
