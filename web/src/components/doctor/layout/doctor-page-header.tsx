/** Title row for the doctor workspace's list pages (Ca online, Bệnh nhân,
 * Ca đã khám): page title + one-line description on the left, optional
 * actions on the right. Same anatomy as the patient side's page headers. */
export function DoctorPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </section>
  );
}

/** Shared toolbar styles for the doctor list pages. */
export const doctorSearchInputClass =
  "h-10 w-full rounded-full border border-border/80 bg-card pr-4 pl-10 text-sm text-foreground shadow-xs outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground/70 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/15";

export const doctorSegmentClass =
  "flex w-fit max-w-full shrink-0 overflow-x-auto rounded-full border border-border/70 bg-secondary/60 p-1";

export function doctorSegmentItemClass(active: boolean) {
  return (
    "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm whitespace-nowrap transition-all " +
    (active
      ? "bg-card font-medium text-foreground shadow-[0_1px_3px_rgba(23,19,16,0.12)] ring-1 ring-border/60"
      : "text-muted-foreground hover:text-foreground")
  );
}
