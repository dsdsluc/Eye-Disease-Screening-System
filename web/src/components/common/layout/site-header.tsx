"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/auth-context";
import { routeForRole } from "@/lib/auth/account";

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1]?.[0]?.toUpperCase() ?? "?";
}

// Same order the sections appear on the page.
const NAV = [
  { href: "/#benh-ve-mat", label: "Bệnh về mắt" },
  { href: "/#dich-vu", label: "Dịch vụ" },
  { href: "/#do-tin-cay", label: "Độ tin cậy" },
  { href: "/#cach-hoat-dong", label: "Quy trình" },
  { href: "/architecture", label: "Kiến trúc" },
] as const;

/** The Fundas mark: a fundus disc -- gold optic disc on a dark field, with a
 * teal instrument ring. Used by the header and footer. */
export function FundasMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink ring-1 ring-teal-deep/40",
        className
      )}
    >
      <span className="absolute inset-[3px] rounded-full bg-[radial-gradient(circle_at_35%_40%,var(--color-gold)_0%,var(--color-maroon)_55%,var(--color-ink)_100%)]" />
      <span className="absolute top-[38%] left-[30%] h-1.5 w-1.5 rounded-full bg-[#f6dc8a] blur-[0.5px]" />
    </span>
  );
}

/** Landing-page header. Signed in, the right side is a single chip (avatar,
 * name, which area it leads to) linking straight to that account's own
 * area -- the patient/doctor workspace headers carry the rest (pages,
 * screenings, account, logout), so no dropdown here. */
export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { scrollY, scrollYProgress } = useScroll();
  const { user } = useAuth();
  // Smoothed rather than 1:1 with scroll -- a raw scaleX snapping every
  // frame reads as jittery on a trackpad; the spring settles it into one
  // continuous sweep instead.
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 32, mass: 0.4 });

  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 24));

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const elevated = scrolled || menuOpen;

  return (
    <>
      <motion.div
        aria-hidden="true"
        className="fixed top-0 right-0 left-0 z-30 h-0.5 origin-left bg-linear-to-r from-gold to-teal-deep"
        style={{ scaleX: progress }}
      />
      <div className="sticky top-0 z-20 flex justify-center px-4 pt-4">
        {/* layout (FLIP) rather than animating max-width directly -- keeps the
            shrink-on-scroll transition on the GPU. */}
        <motion.header
          layout
          transition={{ type: "spring", stiffness: 300, damping: 32, mass: 0.7 }}
          className={cn(
            "w-full border transition-colors duration-500 ease-out",
            menuOpen ? "rounded-3xl" : "rounded-full",
            elevated
              ? "shadow-bubble max-w-5xl border-border/60 bg-card/80 py-2 pr-2 pl-5 backdrop-blur-xl backdrop-saturate-150"
              : "max-w-6xl border-transparent bg-transparent py-3 pr-3 pl-5"
          )}
        >
          <div className="flex items-center justify-between gap-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 font-display text-[17px] font-semibold tracking-tight text-foreground"
            >
              <FundasMark />
              Fundas
            </Link>

            <nav className="hidden items-center gap-1 font-display text-sm md:flex">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-full px-3.5 py-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              {user ? (
                <Link
                  href={routeForRole(user.role)}
                  aria-label={user.role === "doctor" ? "Vào bàn khám" : "Vào khu bệnh nhân"}
                  className="group flex items-center gap-2.5 rounded-full border border-border/70 bg-card py-1 pr-3 pl-1 transition-all duration-300 hover:border-teal-deep/30 hover:shadow-md"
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
                <>
                  <Link
                    href="/login"
                    className="hidden rounded-full px-3.5 py-1.5 font-display text-sm text-foreground/80 transition-colors hover:bg-secondary hover:text-foreground sm:inline-flex"
                  >
                    Đăng nhập
                  </Link>
                  <Link
                    href="/upload"
                    className={cn(
                      buttonVariants({ variant: "default" }),
                      "glossy group h-9 rounded-full pr-3.5 pl-4 font-display text-sm"
                    )}
                  >
                    Bắt đầu
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
                      strokeWidth={2}
                    />
                  </Link>
                </>
              )}
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-expanded={menuOpen}
                aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
                className="grid h-9 w-9 place-items-center rounded-full text-foreground transition-colors hover:bg-secondary md:hidden"
              >
                {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {menuOpen && (
              <motion.nav
                key="mobile-nav"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden md:hidden"
              >
                <div className="mt-3 flex flex-col gap-0.5 border-t border-border/60 pt-3 pb-2 font-display">
                  {NAV.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-xl px-3 py-2.5 text-[15px] text-foreground/80 transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      {item.label}
                    </Link>
                  ))}
                  {!user && (
                    <Link
                      href="/login"
                      onClick={() => setMenuOpen(false)}
                      className="rounded-xl px-3 py-2.5 text-[15px] text-foreground/80 transition-colors hover:bg-secondary hover:text-foreground sm:hidden"
                    >
                      Đăng nhập
                    </Link>
                  )}
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </motion.header>
      </div>
    </>
  );
}
