"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  /** For the dark evidence stage, where the light-theme tokens don't apply. */
  tone?: "light" | "dark";
  className?: string;
};

const reveal = {
  initial: { opacity: 0, y: 12 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
} as const;

/** One heading anatomy for every landing section: a small eyebrow chip, a
 * tight display title, and an optional one-line supporting description. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  tone = "light",
  className,
}: SectionHeadingProps) {
  const dark = tone === "dark";
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      <motion.span
        {...reveal}
        transition={{ duration: 0.5 }}
        className={cn(
          "inline-flex items-center gap-2 rounded-full border px-3 py-1 font-condensed text-[11px] uppercase tracking-[0.2em]",
          dark
            ? "border-white/15 bg-white/5 text-[#7fd6cc]"
            : "border-teal-deep/20 bg-teal-deep/5 text-teal-deep"
        )}
      >
        <span className={cn("h-1.5 w-1.5 rounded-full", dark ? "bg-[#7fd6cc]" : "bg-teal-deep")} />
        {eyebrow}
      </motion.span>
      <motion.h2
        {...reveal}
        transition={{ duration: 0.5, delay: 0.05 }}
        className={cn(
          "mt-5 text-3xl leading-[1.15] font-semibold tracking-tight text-balance sm:text-4xl",
          dark ? "text-[#f4f1ea]" : "text-foreground"
        )}
      >
        {title}
      </motion.h2>
      {description && (
        <motion.p
          {...reveal}
          transition={{ duration: 0.5, delay: 0.1 }}
          className={cn(
            "mt-4 text-base leading-relaxed text-pretty sm:text-lg",
            dark ? "text-[#f4f1ea]/65" : "text-muted-foreground"
          )}
        >
          {description}
        </motion.p>
      )}
    </div>
  );
}
