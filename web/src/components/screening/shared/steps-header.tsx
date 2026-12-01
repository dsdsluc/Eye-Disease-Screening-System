"use client";

import { motion } from "motion/react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

/** Page header for the screening pages: a small eyebrow label (anonymous
 * only -- the logged-in workspace shell renders its own header) on the
 * left, on the same line as a step tracker on the right whose filled line
 * and check marks advance with the flow. `wide` = full width (the result
 * view); otherwise capped to the intro box's max-w-6xl so the edges line up. */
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
        eyebrow ? "justify-between border-b border-border pb-6" : "justify-end",
        !wide && "max-w-6xl"
      )}
    >
      {eyebrow && <p className="font-condensed text-xs uppercase tracking-[0.3em] text-teal-deep">{eyebrow}</p>}

      <ol className="flex items-center" aria-label="Tiến trình sàng lọc">
        {steps.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={label} className="flex items-center" aria-current={current ? "step" : undefined}>
              {i > 0 && (
                <span className="relative mx-3 h-px w-8 bg-border sm:w-12">
                  <motion.span
                    className="absolute inset-y-0 left-0 bg-teal-deep"
                    initial={false}
                    animate={{ width: i <= step ? "100%" : "0%" }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  />
                </span>
              )}
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "grid h-7 w-7 place-items-center rounded-full border font-mono text-xs transition-colors duration-300",
                    done && "border-teal-deep bg-teal-deep text-paper",
                    current && "border-teal-deep bg-teal-deep/10 text-teal-deep",
                    !done && !current && "border-border text-muted-foreground"
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} /> : i + 1}
                </span>
                <span
                  className={cn(
                    "hidden text-sm transition-colors sm:inline",
                    current ? "font-semibold text-foreground" : "text-muted-foreground"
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
