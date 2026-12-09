"use client";

import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

/** The doctor layout's content column -- takes all the width the sidebar
 * leaves (248px open, 68px rail), so content grows/shrinks with it instead
 * of sitting in a fixed centered column with uneven gutters. Same gutters
 * on every doctor page; non-workspace pages are capped on very wide
 * screens so text lines don't get too long. It's a CSS container
 * (@container) so grids inside can respond to this column's width -- i.e.
 * to the sidebar's state -- rather than the viewport's. */
export function DoctorMain({ children }: { children: React.ReactNode }) {
  const wide = usePathname().startsWith("/doctor/workspace/");

  return (
    <main
      className={cn(
        "@container flex w-full min-w-0 flex-1 flex-col gap-6 px-4 pt-8 pb-16 sm:px-6 lg:px-10 lg:pt-10",
        !wide && "max-w-[1680px]"
      )}
    >
      {children}
    </main>
  );
}
