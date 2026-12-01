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
    "group flex h-full flex-col rounded-3xl border border-border/60 bg-card/80 p-6 backdrop-blur-xl sm:p-7",
    href &&
      "transition-all duration-300 hover:-translate-y-0.5 hover:border-[color-mix(in_oklab,var(--accent)_35%,transparent)] hover:shadow-xl hover:shadow-black/5",
    dimmed && "opacity-60"
  );
  const style = { "--accent": color } as CSSProperties;

  const content = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full"
          style={{ backgroundColor: "color-mix(in oklab, var(--accent) 12%, transparent)" }}
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} style={{ color: "var(--accent)" }} />
        </span>
        <span
          className="text-right font-condensed text-[10px] uppercase tracking-wider"
          style={{ color: statusColor ?? "var(--accent)" }}
        >
          {status}
        </span>
      </div>

      <h3 className="mt-5 text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{body}</p>

      {href && cta && (
        <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium" style={{ color: "var(--accent)" }}>
          {cta}
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1"
            strokeWidth={1.75}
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
