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
    <div className="flex flex-col gap-4 border-t border-border/60 px-6 py-5 sm:px-10 lg:flex-row lg:items-center lg:justify-between">
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        {loggedIn ? (
          <>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-sev-0" strokeWidth={1.75} />
            Đã lưu vào lịch sử sàng lọc của bạn.
          </>
        ) : (
          <>
            <Info className="h-4 w-4 shrink-0 text-gold-deep" strokeWidth={1.75} />
            Kết quả này chưa được lưu lại.
          </>
        )}
      </p>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button variant="outline" onClick={onReset} className="h-10 gap-2 rounded-full px-4">
          <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
          {resetLabel}
          <kbd className="ml-1 hidden rounded border border-border bg-secondary px-1 font-mono text-[10px] text-muted-foreground sm:inline-block">
            Esc
          </kbd>
        </Button>
        <Link
          href={loggedIn ? (detailHref ?? "/patient/history") : "/login"}
          className={cn(
            buttonVariants({ variant: "default" }),
            "glossy shadow-bubble h-10 gap-2 rounded-full px-5 transition-transform hover:scale-[1.03] active:scale-[0.98]"
          )}
        >
          {loggedIn ? "Xem chi tiết" : "Đăng nhập để lưu"}
          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
        </Link>
      </div>
    </div>
  );
}
