"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ScanEye, Stethoscope, TrendingUp } from "lucide-react";

import { FundasMark } from "@/components/common/layout/site-header";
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
 * title/description differ). A dark "instrument panel" stage -- the same
 * surface the screening results use -- with the rotating scope as the
 * visual anchor, two floating readout chips, and the account's real
 * benefits underneath the headline. */
export function AuthBrandPanel({ title, description }: { title: string; description: string }) {
  const reduced = useReducedMotion();

  return (
    <div className="dark relative isolate flex h-full flex-col overflow-hidden rounded-[2rem] bg-ink px-8 py-8 text-foreground sm:px-12 sm:py-10">
      {/* Light pools + faint instrument grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 left-1/2 -z-10 h-120 w-120 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-35 blur-3xl"
        style={{ background: "radial-gradient(circle, var(--color-gold) 0%, transparent 70%)" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 -bottom-40 -z-10 h-96 w-96 rounded-full bg-teal/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-50"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(237,230,216,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(237,230,216,0.06) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage: "radial-gradient(ellipse 80% 60% at 50% 35%, black, transparent)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 60% at 50% 35%, black, transparent)",
        }}
      />

      <Link href="/" className="flex w-fit items-center gap-2.5 font-display text-lg font-semibold tracking-tight">
        <FundasMark />
        Fundas
      </Link>

      {/* Scope + floating readouts */}
      <div className="relative flex flex-1 items-center justify-center py-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
          className="relative"
        >
          <motion.div
            aria-hidden="true"
            animate={reduced ? undefined : { rotate: 360 }}
            transition={reduced ? undefined : { duration: 160, repeat: Infinity, ease: "linear" }}
          >
            <ScopeFrame size={320} ringColor="var(--color-teal)">
              <motion.div
                className="relative h-full w-full"
                animate={reduced ? undefined : { rotate: -360 }}
                transition={reduced ? undefined : { duration: 160, repeat: Infinity, ease: "linear" }}
              >
                <Image src="/hero-fundus.png" alt="" fill sizes="320px" className="object-cover" priority />
              </motion.div>
            </ScopeFrame>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.7 }}
            className="absolute -bottom-3 -left-6 flex items-center gap-3 rounded-2xl border border-white/10 bg-ink-raised/85 px-4 py-3 shadow-2xl shadow-black/40 backdrop-blur-md sm:-left-12"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inset-0 animate-ping rounded-full bg-sev-0/60" />
              <span className="relative h-2.5 w-2.5 rounded-full bg-sev-0" />
            </span>
            <div>
              <p className="font-mono text-sm font-semibold">Mức độ 0</p>
              <p className="font-condensed text-[10px] uppercase tracking-wider text-muted-foreground">
                Không có dấu hiệu
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.9 }}
            className="absolute -top-2 -right-4 rounded-2xl border border-white/10 bg-ink-raised/85 px-4 py-3 shadow-2xl shadow-black/40 backdrop-blur-md sm:-right-10"
          >
            <p className="font-condensed text-[10px] uppercase tracking-wider text-muted-foreground">QWK · Kiểm định chéo</p>
            <p className="font-mono text-lg font-semibold text-teal">0.919</p>
          </motion.div>
        </motion.div>
      </div>

      <motion.div
        initial="hidden"
        animate="show"
        transition={{ staggerChildren: reduced ? 0 : 0.1, delayChildren: 0.2 }}
        className="relative"
      >
        <motion.h1
          variants={fadeUp}
          transition={{ duration: 0.6 }}
          className="max-w-md text-3xl leading-[1.15] font-semibold tracking-tight text-balance sm:text-4xl"
        >
          {title}
        </motion.h1>
        <motion.p
          variants={fadeUp}
          transition={{ duration: 0.6 }}
          className="mt-3 max-w-md text-base leading-relaxed text-muted-foreground"
        >
          {description}
        </motion.p>
        <motion.ul variants={fadeUp} transition={{ duration: 0.6 }} className="mt-7 flex flex-wrap gap-2">
          {HIGHLIGHTS.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-foreground/85"
            >
              <Icon className="h-3.5 w-3.5 text-teal" strokeWidth={1.75} />
              {label}
            </li>
          ))}
        </motion.ul>
      </motion.div>
    </div>
  );
}
