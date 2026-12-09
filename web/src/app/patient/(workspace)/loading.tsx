import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton for /patient (overview), shaped like the real page: greeting
 * row, latest-results grid + doctor note panels, recent activity. Also the
 * default for any /patient workspace page without its own. The
 * PatientHeader stays on screen meanwhile -- it lives in the layout. */
export default function PatientOverviewLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải"
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-8 pb-16 sm:px-6 lg:px-8 lg:pt-10"
    >
      {/* greeting + profile + CTA */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-3.5 w-44" />
          <Skeleton className="h-8 w-80 max-w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-36 rounded-full" />
            <Skeleton className="h-6 w-40 rounded-full" />
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Skeleton className="h-[74px] w-full rounded-2xl sm:w-64" />
          <Skeleton className="h-[74px] w-full rounded-2xl sm:w-36" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <PanelSkeleton>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card p-4">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="mt-2 h-6 w-24" />
                <Skeleton className="h-4 w-28 rounded-full" />
                <Skeleton className="mt-2 h-3 w-16" />
              </div>
            ))}
          </div>
        </PanelSkeleton>
        <PanelSkeleton>
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="mt-5 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-5/6" />
          <Skeleton className="mt-6 h-14 w-full rounded-xl" />
        </PanelSkeleton>
      </div>

      <PanelSkeleton>
        <div className="flex flex-col gap-5">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-8 w-8 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3.5 w-48" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="h-3 w-20" />
            </div>
          ))}
        </div>
      </PanelSkeleton>
    </div>
  );
}

function PanelSkeleton({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-card">
      <div className="flex items-center gap-3 border-b border-border/60 px-6 py-4">
        <Skeleton className="h-8 w-8 rounded-lg" />
        <Skeleton className="h-3.5 w-36" />
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </div>
  );
}
