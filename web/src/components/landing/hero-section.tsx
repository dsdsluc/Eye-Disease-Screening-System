"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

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
      <div className="relative overflow-hidden rounded-[2rem] border border-border/60 bg-linear-to-br from-secondary/70 via-background to-background sm:rounded-[2.75rem]">
      <div className="mx-auto grid max-w-6xl items-center gap-16 px-6 pt-16 pb-28 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:pt-24">
        <motion.div
          className="min-w-0"
          initial="hidden"
          animate="show"
          transition={{ staggerChildren: reduced ? 0 : 0.12, delayChildren: 0.05 }}
        >
          <motion.p
            variants={fadeUp}
            transition={{ duration: 0.5 }}
            className="mb-5 font-condensed text-xs uppercase tracking-[0.3em] text-teal-deep"
          >
            Fundas · Trung tâm chăm sóc mắt ứng dụng AI
          </motion.p>
          <motion.h1
            variants={fadeUp}
            transition={{ duration: 0.6 }}
            className="text-5xl leading-[1.05] font-semibold tracking-tight text-foreground sm:text-6xl"
          >
            Chăm sóc đôi mắt,
            <br />
            bắt đầu từ một ảnh chụp.
          </motion.h1>
          <motion.p
            variants={fadeUp}
            transition={{ duration: 0.6 }}
            className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground"
          >
            Tải lên ảnh mắt, nhận kết quả sàng lọc bằng AI trong vài giây — kèm diễn giải dễ
            hiểu và bác sĩ xác nhận lại khi cần.
          </motion.p>
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="mt-9 flex flex-wrap items-center gap-5">
            <Link
              href="/upload"
              className={cn(
                buttonVariants({ variant: "default", size: "lg" }),
                "glossy shadow-bubble h-12 rounded-full px-7 text-base transition-transform hover:scale-[1.03] active:scale-[0.98]"
              )}
            >
              Bắt đầu sàng lọc
            </Link>
            <Link
              href="/#dich-vu"
              className="font-condensed text-xs uppercase tracking-wider text-foreground/70 transition-colors hover:text-foreground"
            >
              Xem các dịch vụ ↓
            </Link>
          </motion.div>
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
