"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft } from "lucide-react";

import { AuthBrandPanel } from "@/components/auth/auth-brand-panel";
import { FundasMark } from "@/components/common/layout/site-header";

/** Outer chrome shared by /login and /register: a full-height split screen
 * -- the dark brand stage inset on the left (desktop only), and the form
 * column on the right with its own slim top bar and legal footer. Each page
 * supplies the brand panel's copy and its own form as `children`. */
export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <motion.aside
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="hidden p-3 lg:block"
      >
        <div className="sticky top-3 h-[calc(100dvh-1.5rem)]">
          <AuthBrandPanel title={title} description={description} />
        </div>
      </motion.aside>

      <div className="relative isolate flex flex-col">
        {/* Soft glow behind the form so the light column isn't flat. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 -z-10 h-96 w-96 rounded-full opacity-20 blur-3xl"
          style={{ background: "radial-gradient(circle, var(--color-gold) 0%, transparent 70%)" }}
        />

        <header className="flex items-center justify-between px-6 py-5 sm:px-10">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-display text-[17px] font-semibold tracking-tight text-foreground lg:hidden"
          >
            <FundasMark />
            Fundas
          </Link>
          <Link
            href="/"
            className="group ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-display text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" strokeWidth={2} />
            Trang chủ
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10">{children}</main>

        <footer className="px-6 py-6 text-center font-condensed text-[11px] uppercase tracking-wider text-muted-foreground/80 sm:px-10">
          © {new Date().getFullYear()} Fundas · Không thay thế chẩn đoán y khoa
        </footer>
      </div>
    </div>
  );
}
