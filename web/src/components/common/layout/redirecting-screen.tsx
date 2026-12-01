"use client";

import { motion, useReducedMotion } from "motion/react";

/** Shown instead of a page while the client is about to send the visitor
 * elsewhere (the client-side fallback of the server redirects in
 * lib/server/page-guards.ts) -- a brief branded hold, never a flash of the
 * wrong page. */
export function RedirectingScreen({ message = "Đang chuyển hướng…" }: { message?: string }) {
  const reduced = useReducedMotion();

  return (
    <div role="status" aria-live="polite" className="flex flex-1 flex-col items-center justify-center gap-5 px-4 py-24">
      {/* Aperture mark: gradient ring slowly turning around a still dot */}
      <div className="relative grid h-14 w-14 place-items-center">
        <motion.span
          className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,var(--color-gold),var(--color-teal),var(--color-teal-deep),transparent_75%)]"
          style={{ mask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))" }}
          animate={reduced ? undefined : { rotate: 360 }}
          transition={reduced ? undefined : { duration: 1.1, repeat: Infinity, ease: "linear" }}
        />
        <span className="h-3 w-3 rounded-full bg-linear-to-br from-gold to-teal-deep" />
      </div>
      <div className="text-center">
        <p className="font-display text-base font-semibold tracking-tight text-foreground">Fundas</p>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}
