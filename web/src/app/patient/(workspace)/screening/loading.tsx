import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton for every /patient/screening/* page: the step header, then the
 * intro box (tips on the left, round upload target on the right). */
export default function PatientScreeningLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải"
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center gap-8 px-4 pt-8 pb-16 sm:px-6 lg:px-8"
    >
      <div className="flex w-full max-w-6xl items-center justify-between gap-6 border-b border-border pb-6">
        <Skeleton className="h-3 w-56" />
        <div className="flex items-center gap-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              {i > 0 && <Skeleton className="hidden h-px w-12 sm:block" />}
              <Skeleton className="h-7 w-7 rounded-full" />
              <Skeleton className="hidden h-3 w-16 sm:block" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid w-full max-w-6xl gap-14 rounded-[2rem] border border-border/60 px-6 py-14 sm:rounded-[2.75rem] sm:px-10 sm:py-16 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-10">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-72 max-w-full" />
          <Skeleton className="h-4 w-80 max-w-full" />
          <div className="mt-5 flex flex-col gap-5">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex items-start gap-3.5">
                <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-64 max-w-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col items-center gap-6">
          <Skeleton className="aspect-square w-[min(380px,80vw)] rounded-full" />
          <div className="flex gap-2.5">
            <Skeleton className="h-6 w-28 rounded-full" />
            <Skeleton className="h-6 w-28 rounded-full" />
            <Skeleton className="h-6 w-28 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
