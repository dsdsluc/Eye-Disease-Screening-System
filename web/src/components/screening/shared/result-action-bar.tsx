import Link from "next/link";
import { ArrowRight, CheckCircle2, Info, RotateCcw } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";

/** Bottom bar of a screening result card: save status on the left, next
 * steps on the right. Logged-in results are already persisted server-side,
 * so the primary action opens that saved result (`detailHref`); anonymous
 * ones are not, so the primary action is signing in to keep the next one.
 * If a logged-in result somehow has no saved id, the primary action falls
 * back to /history. */
export function ResultActionBar({
  loggedIn,
  onReset,
  detailHref,
  resetLabel = "Thử ảnh khác",
}: {
  loggedIn: boolean;
  onReset: () => void;
  detailHref?: string | null;
  resetLabel?: string;
}) {
  return (
    <div className="flex flex-col gap-4 border-t border-border/60 bg-secondary/30 px-6 py-4 sm:px-10 lg:flex-row lg:items-center lg:justify-between">
      {loggedIn ? (
        <p className="inline-flex w-fit items-center gap-2 rounded-full border border-sev-0/25 bg-sev-0/[0.07] px-3 py-1 text-sm text-foreground/80">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-sev-0" strokeWidth={2} />
          Đã lưu vào sổ khám mắt của bạn
        </p>
      ) : (
        <p className="inline-flex w-fit items-center gap-2 rounded-full border border-gold-deep/25 bg-gold-deep/[0.07] px-3 py-1 text-sm text-foreground/80">
          <Info className="h-4 w-4 shrink-0 text-gold-deep" strokeWidth={2} />
          Kết quả này chưa được lưu lại
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={onReset} className="h-10 gap-2 rounded-full bg-card px-4 shadow-xs">
          <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
          {resetLabel}
          <kbd className="ml-1 hidden rounded-md border border-border bg-secondary px-1.5 py-px font-mono text-[10px] text-muted-foreground sm:inline-block">
            Esc
          </kbd>
        </Button>
        <Link
          href={loggedIn ? (detailHref ?? "/patient/history") : "/login"}
          className={cn(
            buttonVariants({ variant: "default" }),
            "glossy shadow-bubble group h-10 gap-2 rounded-full px-5 transition-transform active:scale-[0.98]"
          )}
        >
          {loggedIn ? "Xem chi tiết" : "Đăng nhập để lưu"}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
        </Link>
      </div>
    </div>
  );
}
