"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { ScanEye, Stethoscope, TrendingUp } from "lucide-react";

import { ScopeFrame } from "@/components/common/media/scope-frame";

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
};

// What an account actually unlocks today -- all three are real features
// (/history list, its progression chart, DoctorReviewNote on results).
const HIGHLIGHTS = [
  { icon: ScanEye, label: "Lịch sử sàng lọc" },
  { icon: TrendingUp, label: "Biểu đồ tiến triển" },
  { icon: Stethoscope, label: "Ghi chú bác sĩ" },
] as const;

/** Left column of the auth screens, shared by login and register (only the
 * title/description differ). Deliberately sparse: a short headline, one
 * line of copy, three real account features, and a large slowly rotating
 * scope frame bleeding off the bottom-right corner as the visual anchor. */
export function AuthBrandPanel({ title, description }: { title: string; description: string }) {
  const reduced = useReducedMotion();

  return (
    <div className="relative flex min-h-[30rem] flex-col justify-between gap-14 overflow-hidden px-10 py-12 sm:px-12 sm:py-14">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-28 h-96 w-96 rounded-full opacity-25 blur-3xl"
        style={{ background: "radial-gradient(circle, var(--color-gold) 0%, transparent 70%)" }}
      />

      {/* Decorative scope frame, partly cropped by the panel edge */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
        className="pointer-events-none absolute -right-20 -bottom-20 hidden sm:block"
      >
        <div
          className="absolute -inset-10 rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--color-gold) 0%, transparent 70%)" }}
        />
        <motion.div
          animate={reduced ? undefined : { rotate: 360 }}
          transition={reduced ? undefined : { duration: 160, repeat: Infinity, ease: "linear" }}
        >
          <ScopeFrame size={300} ringColor="var(--color-teal-deep)">
            <motion.div
              className="relative h-full w-full"
              animate={reduced ? undefined : { rotate: -360 }}
              transition={reduced ? undefined : { duration: 160, repeat: Infinity, ease: "linear" }}
            >
              <Image src="/hero-fundus.png" alt="" fill sizes="300px" className="object-cover" />
            </motion.div>
          </ScopeFrame>
        </motion.div>
      </motion.div>

      <motion.div
        initial="hidden"
        animate="show"
        transition={{ staggerChildren: reduced ? 0 : 0.12, delayChildren: 0.05 }}
        className="relative min-w-0"
      >
        <motion.div variants={fadeUp} transition={{ duration: 0.5 }} className="mb-8 flex items-center gap-3">
          <span className="font-condensed text-xs uppercase tracking-[0.35em] text-teal-deep">Fundas</span>
          <span className="h-px w-10 bg-teal-deep/40" />
        </motion.div>
        <motion.h1
          variants={fadeUp}
          transition={{ duration: 0.6 }}
          className="text-3xl leading-tight font-semibold tracking-tight text-foreground sm:text-[1.75rem] sm:whitespace-nowrap lg:text-[clamp(1.5rem,2.3vw,1.875rem)]"
        >
          {title}
        </motion.h1>
        <motion.p
          variants={fadeUp}
          transition={{ duration: 0.6 }}
          className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground"
        >
          {description}
        </motion.p>
      </motion.div>

      <motion.ul
        initial="hidden"
        animate="show"
        transition={{ staggerChildren: reduced ? 0 : 0.1, delayChildren: 0.45 }}
        className="relative w-full max-w-[14rem]"
      >
        {HIGHLIGHTS.map(({ icon: Icon, label }) => (
          <motion.li
            key={label}
            variants={fadeUp}
            transition={{ duration: 0.5 }}
            className="flex items-center gap-3 border-t border-border/70 py-3 first:border-t-0 first:pt-0"
          >
            <Icon className="h-4 w-4 shrink-0 text-teal-deep" strokeWidth={1.75} />
            <span className="text-sm text-foreground/80">{label}</span>
          </motion.li>
        ))}
      </motion.ul>
    </div>
  );
}
