import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton for /patient/history: summary strip, filter row, then a month
 * group of timeline visits -- same shapes as the real page. */
export default function PatientHistoryLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải lịch sử khám"
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-8 pb-16 sm:px-6 lg:px-8"
    >
      {/* summary strip */}
      <div className="grid grid-cols-2 gap-3 rounded-3xl border border-border/60 p-5 sm:p-6 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-2xl bg-card/80 px-4 py-3">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-6 w-16" />
          </div>
        ))}
      </div>

      {/* filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {[16, 20, 18, 26, 22, 30].map((w, i) => (
            <Skeleton key={i} className="h-8 rounded-full" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-36 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </div>

      {/* one month of visits */}
      <div>
        <Skeleton className="mb-3 h-3 w-28" />
        <div className="flex flex-col gap-4 border-l border-border pl-6">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex flex-col gap-4 rounded-3xl border border-border/60 p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-5 w-32 rounded-full" />
                <Skeleton className="ml-auto h-3 w-20" />
              </div>
              <div className="flex gap-4">
                <Skeleton className="hidden h-20 w-20 shrink-0 rounded-2xl sm:block" />
                <div className="grid flex-1 grid-cols-1 gap-3 md:grid-cols-2">
                  <Skeleton className="h-20 rounded-2xl" />
                  <Skeleton className="h-20 rounded-2xl" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
