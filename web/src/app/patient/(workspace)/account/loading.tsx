import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton for /patient/account: the grouped Patient-record form, then the
 * "Tài khoản & bảo mật" box. Also used by the page itself while the auth
 * session is still loading on the client. */
export default function PatientAccountLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải hồ sơ"
      className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-8 pb-16 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col gap-6 rounded-2xl border border-border px-6 py-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-72 max-w-full" />
        </div>
        {[3, 3, 2, 3].map((fields, s) => (
          <div key={s} className="grid gap-4 border-t border-border/70 pt-6 lg:grid-cols-[9rem_1fr] lg:gap-6">
            <Skeleton className="h-4 w-28 lg:mt-7" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              {Array.from({ length: fields }, (_, i) => (
                <div key={i} className={i === 0 ? "flex flex-col gap-2 sm:col-span-2" : "flex flex-col gap-2"}>
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-11 w-full rounded-xl" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 rounded-2xl border border-border px-6 py-6 lg:grid-cols-2 lg:gap-10">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
        </div>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-9 w-32 rounded-full" />
        </div>
      </div>
    </div>
  );
}
