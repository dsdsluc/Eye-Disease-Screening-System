import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type FeatureCardProps = {
  icon: LucideIcon;
  /** Accent for the icon disc, the link and (by default) the status line. */
  color: string;
  status: string;
  /** Overrides the status line's color, e.g. to show a live/beta/soon tone
   * independently of the card's own accent. Defaults to `color`. */
  statusColor?: string;
  title: string;
  body: ReactNode;
  /** Without an href the card renders as a plain, non-interactive block. */
  href?: string;
  cta?: string;
  /** Visually muted (not-yet-built features). */
  dimmed?: boolean;
};

/** The landing page's one card anatomy, shared by "Bệnh về mắt" and "Dịch vụ":
 * icon disc + status line, title, short body that stretches to keep a row's
 * cards equal height, and an optional link pinned to the bottom. */
export function FeatureCard({
  icon: Icon,
  color,
  status,
  statusColor,
  title,
  body,
  href,
  cta,
  dimmed = false,
}: FeatureCardProps) {
  const className = cn(
    "group relative isolate flex h-full flex-col overflow-hidden rounded-3xl border border-border/70 bg-card p-6 shadow-[0_1px_2px_rgba(23,19,16,0.04)] sm:p-7",
    href &&
      "transition-all duration-300 hover:-translate-y-1 hover:border-[color-mix(in_oklab,var(--accent)_35%,transparent)] hover:shadow-[0_1px_2px_rgba(23,19,16,0.04),0_16px_40px_-12px_rgba(23,19,16,0.14)]",
    dimmed && "opacity-60"
  );
  const style = { "--accent": color } as CSSProperties;
  const statusTone = statusColor ?? "var(--accent)";

  const content = (
    <>
      {/* Accent wash that blooms from the top-left corner on hover. */}
      {href && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 -z-10 h-56 w-56 rounded-full opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100"
          style={{ backgroundColor: "color-mix(in oklab, var(--accent) 14%, transparent)" }}
        />
      )}

      <div className="flex items-start justify-between gap-3">
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1 ring-inset transition-transform duration-300 group-hover:scale-105"
          style={
            {
              backgroundColor: "color-mix(in oklab, var(--accent) 10%, transparent)",
              "--tw-ring-color": "color-mix(in oklab, var(--accent) 22%, transparent)",
            } as CSSProperties
          }
        >
          <Icon className="h-5 w-5" strokeWidth={1.75} style={{ color: "var(--accent)" }} />
        </span>
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-condensed text-[10px] leading-none uppercase tracking-wider"
          style={{
            color: statusTone,
            borderColor: `color-mix(in oklab, ${statusTone} 25%, transparent)`,
            backgroundColor: `color-mix(in oklab, ${statusTone} 6%, transparent)`,
          }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: statusTone }} />
          {status}
        </span>
      </div>

      <h3 className="mt-6 text-lg font-semibold tracking-tight text-foreground">{title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{body}</p>

      {href && cta && (
        <span
          className="mt-6 inline-flex items-center gap-1.5 border-t border-border/60 pt-4 text-sm font-medium"
          style={{ color: "var(--accent)" }}
        >
          {cta}
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1"
            strokeWidth={2}
          />
        </span>
      )}
    </>
  );

  return href ? (
    <Link href={href} style={style} className={className}>
      {content}
    </Link>
  ) : (
    <div style={style} className={className}>
      {content}
    </div>
  );
}
