"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";

import { ScopeFrame } from "@/components/common/media/scope-frame";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
};

const HERO_SAMPLES = [
  { grade: 0, label: "Không có dấu hiệu", src: "/samples/grade-0.png" },
  { grade: 1, label: "Bệnh võng mạc nhẹ", src: "/samples/grade-1.png" },
  { grade: 2, label: "Mức trung bình", src: "/samples/grade-2.png" },
  { grade: 3, label: "Mức nặng", src: "/samples/grade-3.png" },
  { grade: 4, label: "Bệnh võng mạc tăng sinh", src: "/samples/grade-4.png" },
] as const;

const HERO_STATS = [
  { value: "0.92", label: "QWK kiểm định chéo · võng mạc" },
  { value: "20", label: "Mô hình trong ensemble" },
  { value: "5", label: "Bệnh mắt được sàng lọc" },
] as const;

const SLIDE_INTERVAL_MS = 3500;
const SLIDE_TRANSITION = { duration: 0.8, ease: [0.16, 1, 0.3, 1] } as const;

export function HeroSection() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  // Flips once the glow's entrance (fade + grow into place) finishes, handing
  // it over to the looping halo "breathing" animation below.
  const [haloReady, setHaloReady] = useState(false);

  useEffect(() => {
    if (reduced || paused) return;
    const id = window.setInterval(() => {
      setActive((i) => (i + 1) % HERO_SAMPLES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [reduced, paused]);

  const current = HERO_SAMPLES[active];

  return (
    <section id="nhan-dien" className="px-4 pt-4 sm:px-6">
      {/* Plain soft panel, not the glossy/bubble treatment -- that's reserved for
          tappable components (buttons, cards), not a full section frame. */}
      <div className="relative isolate overflow-hidden rounded-[2rem] border border-border/60 bg-linear-to-br from-secondary/70 via-background to-background sm:rounded-[2.75rem]">
      {/* Fine instrument grid, faded out toward the edges with a radial mask --
          adds depth without competing with the fundus imagery. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-70"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 60% at 30% 40%, black, transparent)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 30% 40%, black, transparent)",
        }}
      />
      <div className="mx-auto grid max-w-6xl items-center gap-16 px-6 pt-16 pb-24 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:pt-24 lg:pb-28">
        <motion.div
          className="min-w-0"
          initial="hidden"
          animate="show"
          transition={{ staggerChildren: reduced ? 0 : 0.1, delayChildren: 0.05 }}
        >
          <motion.div variants={fadeUp} transition={{ duration: 0.5 }}>
            <Link
              href="/#do-tin-cay"
              className="group inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/80 py-1 pr-3 pl-1 text-xs text-muted-foreground shadow-xs backdrop-blur transition-colors hover:border-teal-deep/30 hover:text-foreground"
            >
              <span className="rounded-full bg-teal-deep/10 px-2 py-0.5 font-condensed text-[10px] font-semibold uppercase tracking-wider text-teal-deep">
                Mới
              </span>
              5 dịch vụ sàng lọc bệnh mắt bằng AI
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </Link>
          </motion.div>
          <motion.h1
            variants={fadeUp}
            transition={{ duration: 0.6 }}
            className="mt-7 text-[2.75rem] leading-[1.05] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-6xl lg:text-[4.25rem]"
          >
            Chăm sóc đôi mắt,{" "}
            <span className="bg-linear-to-r from-gold-deep via-maroon-deep to-teal-deep bg-clip-text text-transparent">
              bắt đầu từ một ảnh chụp.
            </span>
          </motion.h1>
          <motion.p
            variants={fadeUp}
            transition={{ duration: 0.6 }}
            className="mt-6 max-w-lg text-lg leading-relaxed text-pretty text-muted-foreground"
          >
            Tải lên ảnh mắt, nhận kết quả sàng lọc bằng AI trong vài giây — kèm diễn giải dễ
            hiểu và bác sĩ xác nhận lại khi cần.
          </motion.p>
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="mt-9 flex flex-wrap items-center gap-3">
            <Link
              href="/upload"
              className={cn(
                buttonVariants({ variant: "default", size: "lg" }),
                "glossy shadow-bubble group h-12 gap-2 rounded-full pr-5 pl-6 text-base transition-transform hover:scale-[1.02] active:scale-[0.98]"
              )}
            >
              Bắt đầu sàng lọc
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </Link>
            <Link
              href="/#dich-vu"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-12 rounded-full bg-card/70 px-6 text-base backdrop-blur"
              )}
            >
              Xem các dịch vụ
            </Link>
          </motion.div>

          {/* Proof row: the real headline numbers, each linking the claim to
              the evidence section further down. */}
          <motion.dl
            variants={fadeUp}
            transition={{ duration: 0.6 }}
            className="mt-12 grid max-w-lg grid-cols-3 divide-x divide-border/80 border-t border-border/80 pt-6"
          >
            {HERO_STATS.map((s) => (
              <div key={s.label} className="px-4 first:pl-0">
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-mono text-2xl font-semibold tracking-tight text-foreground">{s.value}</dd>
                <dd className="mt-1 font-condensed text-[10px] leading-tight uppercase tracking-wider text-muted-foreground">
                  {s.label}
                </dd>
              </div>
            ))}
          </motion.dl>
        </motion.div>

        <motion.div
          className="relative min-w-0 flex justify-center lg:justify-end"
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* Wide gold glow: grows in from small/transparent, settles at a
              clearly visible opacity (never fades back out), then keeps
              slowly breathing as a halo around the scope. */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-16 -z-10 rounded-full blur-3xl"
            style={{ background: "radial-gradient(circle, var(--color-gold) 0%, transparent 70%)" }}
            initial={reduced ? false : { opacity: 0, scale: 0.6 }}
            animate={
              haloReady
                ? { opacity: [0.6, 0.85, 0.6], scale: [1, 1.08, 1] }
                : { opacity: 0.6, scale: 1 }
            }
            transition={
              haloReady
                ? { duration: 4, repeat: Infinity, ease: "easeInOut" }
                : { duration: 1, ease: [0.16, 1, 0.3, 1] }
            }
            onAnimationComplete={() => {
              if (!reduced) setHaloReady(true);
            }}
          />
          <motion.div
            className="w-full lg:translate-x-10"
            style={{ maxWidth: 440 }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            animate={reduced ? undefined : { rotate: 360 }}
            transition={reduced ? undefined : { duration: 180, repeat: Infinity, ease: "linear" }}
          >
            <div className="relative mx-auto w-fit">
            {/* Halo around the OUTSIDE of the tick-marked bezel. A box-shadow
                with spread left a hard circular edge, so this is a soft radial
                gradient instead: transparent in the middle, rising gently to
                peak just past the ring's outer rim, then fading to nothing,
                with a blur on top so no edge is ever visible. The element is
                1.4x the frame (inset -20%), so the rim sits at ~71% of its
                radius. Only starts pulsing once the entrance is done. */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[20%] rounded-full blur-2xl"
              style={{
                background:
                  "radial-gradient(circle closest-side, transparent 0%, transparent 55%, color-mix(in oklab, var(--color-gold) 35%, transparent) 66%, color-mix(in oklab, var(--color-gold) 70%, transparent) 76%, color-mix(in oklab, var(--color-gold) 25%, transparent) 88%, transparent 100%)",
              }}
              initial={{ opacity: 0 }}
              animate={
                haloReady
                  ? { opacity: [0.35, 0.8, 0.35], scale: [1, 1.025, 1] }
                  : { opacity: reduced ? 0.45 : 0 }
              }
              transition={
                haloReady ? { duration: 4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.6 }
              }
            />
            <ScopeFrame size={440} ringColor="var(--foreground)">
              <motion.div
                className="relative h-full w-full"
                animate={reduced ? undefined : { rotate: -360 }}
                transition={reduced ? undefined : { duration: 180, repeat: Infinity, ease: "linear" }}
              >
                {/* All samples stay mounted (stacked) so each one is already
                    loaded before it slides in -- mounting on demand would
                    flash an empty circle the first time round. Only the
                    incoming (offset 0) and outgoing (offset n-1) slides
                    animate; the rest snap to the waiting position off to
                    the right, out of view behind the frame's overflow. */}
                {HERO_SAMPLES.map((sample, i) => {
                  const n = HERO_SAMPLES.length;
                  const offset = (i - active + n) % n;
                  const isMoving = offset === 0 || offset === n - 1;
                  return (
                    <motion.div
                      key={sample.src}
                      className="absolute inset-0"
                      initial={false}
                      animate={{ x: offset === 0 ? "0%" : offset === n - 1 ? "-100%" : "100%" }}
                      transition={isMoving ? SLIDE_TRANSITION : { duration: 0 }}
                      aria-hidden={offset !== 0}
                    >
                      <Image
                        src={sample.src}
                        alt={`Ảnh đáy mắt mẫu — mức độ ${sample.grade}`}
                        fill
                        sizes="440px"
                        className="object-cover"
                        priority={i === 0}
                      />
                    </motion.div>
                  );
                })}
              </motion.div>
            </ScopeFrame>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.9 }}
            className="glossy shadow-bubble absolute -bottom-4 left-2 flex items-center gap-3 rounded-2xl border border-border/60 bg-card px-4 py-3 sm:left-8"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full transition-colors duration-500"
              style={{ backgroundColor: `var(--color-sev-${current.grade})` }}
            />
            <div aria-live="polite" className="min-w-36">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={current.grade}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                >
                  <p className="font-mono text-sm font-semibold text-foreground">Mức độ {current.grade}</p>
                  <p className="font-condensed text-[10px] uppercase tracking-wider text-muted-foreground">
                    {current.label}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      </div>
      </div>
    </section>
  );
}
