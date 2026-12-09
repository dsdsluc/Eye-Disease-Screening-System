"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { AlertTriangle, ArrowLeft, ChevronRight, RotateCcw } from "lucide-react";

import { PatientHeader } from "@/components/patient/layout/patient-header";
import { ScopeFrame } from "@/components/common/media/scope-frame";
import { Skeleton } from "@/components/ui/skeleton";

const CARD =
  "relative isolate w-full overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04),0_24px_48px_-28px_rgba(23,19,16,0.18)]";

/** Shared chrome for every saved-result detail page (/patient/results/[id],
 * /patient/{multidisease,glaucoma,amd,cataract}/[id]): the patient
 * workspace header (these routes sit outside the (workspace) layout), a
 * breadcrumb back to Sổ khám mắt, the page title with a "Sàng lọc lại"
 * action, then either a loading / failed state or the result panel inside
 * the same card the live screening pages use. `extra` renders once after
 * the page (dialogs). */
export function ResultDetailShell({
  title,
  rescreenHref,
  loaded,
  error,
  pendingLabel = "Đang tải kết quả…",
  children,
  extra,
}: {
  /** The screening's name, e.g. "Võng mạc tiểu đường". */
  title: string;
  rescreenHref: string;
  loaded: boolean;
  error: string | null;
  pendingLabel?: string;
  children: React.ReactNode;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#faf8f4]">
      <PatientHeader />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 pt-6 pb-16 sm:px-6 lg:px-8 lg:pt-8">
        {/* Breadcrumb + title row */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Link
                href="/patient/history"
                className="group -ml-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 transition-colors hover:bg-secondary hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" strokeWidth={2} />
                Sổ khám mắt
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
              <span className="truncate text-foreground/80">Chi tiết kết quả</span>
            </nav>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{title}</h1>
          </div>
          <Link
            href={rescreenHref}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-secondary sm:self-auto"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
            Sàng lọc lại
          </Link>
        </div>

        {loaded ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className={CARD}
          >
            {children}
          </motion.div>
        ) : error ? (
          <div className={`${CARD} flex flex-col items-center gap-4 px-6 py-20 text-center`}>
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-sev-4/10 ring-1 ring-sev-4/20">
              <AlertTriangle className="h-6 w-6 text-sev-4" strokeWidth={1.75} />
            </span>
            <div>
              <p className="text-lg font-semibold text-foreground">Không thể hiển thị kết quả</p>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{error}</p>
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <Link
                href="/patient/history"
                className="inline-flex h-10 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-secondary"
              >
                Về sổ khám mắt
              </Link>
              <Link
                href={rescreenHref}
                className="glossy inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-sm"
              >
                Sàng lọc mới
              </Link>
            </div>
          </div>
        ) : (
          // Loading: shaped like the result panel (photo left, readout right).
          <div
            aria-busy="true"
            className={`${CARD} grid gap-10 px-6 py-12 sm:px-10 sm:py-14 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-14`}
          >
            <div className="flex justify-center">
              <ScopeFrame size={300} ringColor="var(--color-border)" interiorClassName="bg-secondary">
                <div className="flex h-full w-full items-center justify-center">
                  <span className="animate-pulse text-xs font-medium tracking-wide text-teal-deep">{pendingLabel}</span>
                </div>
              </ScopeFrame>
            </div>
            <div className="flex flex-col gap-4">
              <Skeleton className="h-5 w-20 rounded-md" />
              <Skeleton className="h-14 w-56" />
              <Skeleton className="h-4 w-72 max-w-full" />
              <Skeleton className="mt-4 h-24 w-full rounded-2xl" />
              <Skeleton className="h-24 w-full rounded-2xl" />
            </div>
          </div>
        )}
      </main>

      {extra}
    </div>
  );
}
