"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { ArrowRight } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/auth-context";
import { routeForRole } from "@/lib/auth/account";

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1]?.[0]?.toUpperCase() ?? "?";
}

/** Landing-page header. Signed in, the right side is a single chip (avatar,
 * name, which area it leads to) linking straight to that account's own
 * area -- the patient/doctor workspace headers carry the rest (pages,
 * screenings, account, logout), so no dropdown here. */
export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const { scrollY, scrollYProgress } = useScroll();
  const { user } = useAuth();
  // Smoothed rather than 1:1 with scroll -- a raw scaleX snapping every
  // frame reads as jittery on a trackpad; the spring settles it into one
  // continuous sweep instead.
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 32, mass: 0.4 });

  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 24));

  return (
    <>
      {/* A quiet reading progress thread along the very top edge -- this is
          a long single-page marketing site (SideNav's quick-jump exists for
          the same reason), so a visitor scrolled partway down has a sense of
          how much is left without hunting for a section marker. */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 right-0 left-0 z-30 h-0.5 origin-left bg-linear-to-r from-gold to-teal-deep"
        style={{ scaleX: progress }}
      />
      <div className="sticky top-0 z-20 flex justify-center px-4 pt-4">
      {/* layout (not animate={{maxWidth}}): resizing max-width directly forces a
          layout recalculation every animation frame, which is what read as
          "thô" (janky). `layout` instead measures the before/after box once and
          animates the transition as a GPU transform (FLIP), so it stays smooth
          regardless of how expensive the box's own layout is. */}
      <motion.header
        layout
        transition={{ type: "spring", stiffness: 300, damping: 32, mass: 0.7 }}
        className={cn(
          "w-full rounded-full border px-6 transition-colors duration-500 ease-out",
          scrolled
            ? "glossy shadow-bubble max-w-6xl border-border/60 bg-card/90 py-2.5 backdrop-blur-md"
            : "max-w-[1600px] border-transparent bg-transparent py-3"
        )}
      >
        <div className="flex items-center justify-between">
          <Link href="/" className="font-display text-base font-semibold tracking-tight text-foreground">
            Fundas
          </Link>
          <nav className="hidden items-center gap-10 font-display text-sm text-muted-foreground sm:flex">
            <Link href="/#nhan-dien" className="transition-colors hover:text-foreground">
              Nhận diện
            </Link>
            <Link href="/#benh-ve-mat" className="transition-colors hover:text-foreground">
              Bệnh về mắt
            </Link>
            <Link href="/#dich-vu" className="transition-colors hover:text-foreground">
              Dịch vụ
            </Link>
            <Link href="/#cach-hoat-dong" className="transition-colors hover:text-foreground">
              Cách hoạt động
            </Link>
            <Link href="/#do-tin-cay" className="transition-colors hover:text-foreground">
              Độ tin cậy
            </Link>
          </nav>
          {user ? (
            // No dropdown any more: the chip goes straight to the account's
            // own area (/patient for patients, /doctor for doctors), which
            // has its own header with every link + logout.
            <Link
              href={routeForRole(user.role)}
              aria-label={user.role === "doctor" ? "Vào bàn khám" : "Vào khu bệnh nhân"}
              className="group glossy shadow-bubble flex items-center gap-2.5 rounded-full border border-border/60 bg-card py-1 pr-3 pl-1 transition-all duration-300 hover:border-teal-deep/30 hover:shadow-md"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-gold to-teal-deep font-condensed text-xs font-semibold text-white ring-2 ring-card">
                {initials(user.fullName)}
              </span>
              <span className="hidden min-w-0 flex-col leading-tight sm:flex">
                <span className="max-w-36 truncate text-sm font-semibold text-foreground">{user.fullName}</span>
                <span className="font-condensed text-[10px] uppercase tracking-wider text-teal-deep">
                  {user.role === "doctor" ? "Bàn khám" : "Khu bệnh nhân"}
                </span>
              </span>
              <ArrowRight
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-teal-deep"
                strokeWidth={2}
              />
            </Link>
          ) : (
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: "default", size: "sm" }), "glossy rounded-full px-4")}
            >
              Đăng nhập
            </Link>
          )}
        </div>
      </motion.header>
      </div>
    </>
  );
}
