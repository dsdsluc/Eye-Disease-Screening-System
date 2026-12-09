"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronsLeft, ChevronsRight, type LucideIcon } from "lucide-react";

/** Drawer pinned to the viewport's left edge (lg+), hidden by default: only a
 * slim vertical tab shows until opened, then the panel slides in from the
 * left; closing slides it back out. The screening pages use it for a
 * "Chú thích" guide before a result and a "Khám thêm" list of other
 * screenings after one.
 *
 * Render it as a ScreeningWorkspaceShell child -- NOT inside the page's
 * animated content -- because a transformed ancestor would turn
 * `position: fixed` into positioning relative to that ancestor instead of
 * the viewport. */
export function EdgeDrawer({
  open,
  onOpenChange,
  label,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence initial={false} mode="wait">
      {open ? (
        <motion.aside
          key={`${label}-panel`}
          initial={{ x: "-110%", opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "-110%", opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          style={{ y: "-50%" }}
          className="fixed top-1/2 left-4 z-40 hidden w-72 lg:block"
        >
          {/* Same surface as the pages' main box: soft secondary -> background
              gradient + faint gold glow, solid enough to read over the page. */}
          <div className="relative isolate flex flex-col overflow-hidden rounded-3xl border border-border/70 bg-card/95 p-6 shadow-[0_24px_60px_-20px_rgba(23,19,16,0.28)] backdrop-blur-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -left-16 -z-10 h-48 w-48 rounded-full opacity-20 blur-3xl"
              style={{ background: "radial-gradient(circle, var(--color-gold) 0%, transparent 70%)" }}
            />
            <div className="flex items-center justify-between">
              <p className="inline-flex items-center gap-1.5 rounded-md bg-teal-deep/10 px-2 py-0.5 font-condensed text-[10px] font-semibold uppercase tracking-wider text-teal-deep">{label}</p>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label={`Đóng ${label.toLowerCase()}`}
                className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <ChevronsLeft className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            {children}
          </div>
        </motion.aside>
      ) : (
        <motion.button
          key={`${label}-tab`}
          type="button"
          onClick={() => onOpenChange(true)}
          initial={{ x: -24, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -24, opacity: 0 }}
          transition={{ duration: 0.3 }}
          style={{ y: "-50%" }}
          aria-label={`Mở ${label.toLowerCase()}`}
          className="fixed top-1/2 left-0 z-40 hidden flex-col items-center gap-2 rounded-r-2xl border border-l-0 border-border/70 bg-card/95 py-4 pr-2 pl-1.5 text-muted-foreground shadow-[0_8px_24px_-12px_rgba(23,19,16,0.25)] backdrop-blur-xl transition-all hover:pr-3 hover:text-teal-deep lg:flex"
        >
          <ChevronsRight className="h-4 w-4" strokeWidth={1.75} />
          <span className="font-condensed text-[10px] uppercase tracking-wider [writing-mode:vertical-rl]">{label}</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/** How far a page's main box slides right (lg+) while an EdgeDrawer is open. */
export const DRAWER_SHIFT_PX = 72;

/** One titled list of icon rows inside a drawer -- e.g. "Kết quả gồm". */
export function DrawerList({
  title,
  items,
  first = false,
}: {
  title: string;
  items: readonly { icon: LucideIcon; title: string; body: string }[];
  /** First section in the drawer: tighter top margin, no divider above. */
  first?: boolean;
}) {
  return (
    <>
      {!first && <div className="my-6 h-px bg-border/70" />}
      <p className={first ? "mt-5 text-sm font-semibold text-foreground" : "text-sm font-semibold text-foreground"}>
        {title}
      </p>
      <ul className="mt-3 flex flex-col gap-3.5">
        {items.map((item) => (
          <li key={item.title} className="flex items-start gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-deep/10">
              <item.icon className="h-3.5 w-3.5 text-teal-deep" strokeWidth={1.75} />
            </span>
            <span>
              <span className="block text-sm text-foreground">{item.title}</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{item.body}</span>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** A colored scale (bar + labelled rows) inside a drawer -- e.g. the DR 0-4
 * grades, or the cataract advice tiers. */
export function DrawerScale({
  title,
  rows,
}: {
  title: string;
  rows: readonly { key: string; mark: string; label: string; color: string }[];
}) {
  return (
    <>
      <div className="my-6 h-px bg-border/70" />
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <div className="mt-3 flex gap-1">
        {rows.map((r) => (
          <span key={r.key} className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: r.color }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-2.5 text-xs">
            {r.mark && <span className="min-w-7 font-mono font-semibold text-foreground">{r.mark}</span>}
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: r.color }} />
            <span className="text-muted-foreground">{r.label}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
