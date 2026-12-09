"use client";

import { motion } from "motion/react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

/** Page header for the screening pages: the screening's name on the left
 * (with a small "Sàng lọc AI" tag), and on the same line a segmented step
 * tracker on the right whose check marks and connector fill advance with
 * the flow. `wide` = full width (the result view); otherwise capped to the
 * intro box's max-w-6xl so the edges line up. */
export function ScreeningStepsHeader({
  eyebrow,
  steps,
  step,
  wide,
}: {
  eyebrow: string | null;
  steps: readonly string[];
  step: number;
  wide: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        "flex w-full flex-wrap items-center gap-x-10 gap-y-4",
        eyebrow ? "justify-between" : "justify-end",
        !wide && "max-w-6xl"
      )}
    >
      {eyebrow && (
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-teal-deep/10 px-2 py-0.5 font-condensed text-[10px] font-semibold uppercase tracking-wider text-teal-deep">
            Sàng lọc AI
          </span>
          <p className="mt-1.5 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{eyebrow}</p>
        </div>
      )}

      <ol
        className="flex items-center rounded-full border border-border/70 bg-card p-1.5 shadow-[0_1px_2px_rgba(23,19,16,0.04)]"
        aria-label="Tiến trình sàng lọc"
      >
        {steps.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={label} className="flex items-center" aria-current={current ? "step" : undefined}>
              {i > 0 && (
                <span className="relative mx-1.5 h-px w-5 bg-border sm:w-8">
                  <motion.span
                    className="absolute inset-y-0 left-0 bg-teal-deep"
                    initial={false}
                    animate={{ width: i <= step ? "100%" : "0%" }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  />
                </span>
              )}
              <span
                className={cn(
                  "flex items-center gap-2 rounded-full py-1 pr-1 pl-1 transition-colors duration-300 sm:pr-3",
                  current && "bg-teal-deep/8"
                )}
              >
                <span
                  className={cn(
                    "grid h-6 w-6 place-items-center rounded-full font-mono text-[11px] transition-colors duration-300",
                    done && "bg-teal-deep text-paper",
                    current && "bg-teal-deep text-paper ring-4 ring-teal-deep/15",
                    !done && !current && "border border-border bg-secondary/50 text-muted-foreground"
                  )}
                >
                  {done ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
                </span>
                <span
                  className={cn(
                    "hidden text-sm transition-colors sm:inline",
                    current ? "font-semibold text-foreground" : done ? "text-foreground/80" : "text-muted-foreground"
                  )}
                >
                  {label}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </motion.div>
  );
}
