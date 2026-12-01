"use client";

import Link from "next/link";

import type { AuthUser } from "@/lib/auth/account";
import { AppHeader } from "@/components/common/layout/app-header";
import { RedirectingScreen } from "@/components/common/layout/redirecting-screen";
import { AppNavCard } from "@/components/common/layout/app-nav-card";
import { WorkspaceHomeButton } from "@/components/common/layout/workspace-home-button";

/** Shared chrome for every standalone screening page (/upload, /multidisease,
 * /glaucoma, /cataract): a logged-in visitor gets the same workspace shell
 * as /account and /history (AppNavCard, mobile AppHeader dropdown, floating
 * WorkspaceHomeButton, split eyebrow/heading page header), an anonymous
 * visitor gets the plain "← Trang chủ" header instead (other screenings are
 * reachable from each page's "Khám thêm" drawer, components/screening/). This
 * was four independent, byte-for-byte-identical copies of the same ~45
 * lines of JSX (one per page above) before being factored out here --
 * /cataract's own pass was the one that finally made a fourth copy feel
 * wrong rather than a fourth reasonable "copy the page next to it" edit.
 *
 * `content` is what actually differs page to page (each page's own
 * upload-widget/result AnimatePresence swap) and renders inside BOTH
 * branches' <main>, in the one spot appropriate to each. `children` is for
 * anything that must render once, after the branch, regardless of login
 * state -- every page's own "AI đang xử lý" dialog, and (only on
 * /multidisease) the glaucoma deep-dive's extra dialogs layered on top. */
export function ScreeningWorkspaceShell({
  user,
  eyebrow,
  title,
  content,
  children,
  embedded = false,
  redirecting = false,
}: {
  user: AuthUser | null;
  eyebrow: string;
  title: string;
  content: React.ReactNode;
  children?: React.ReactNode;
  /** Rendered inside another layout that already provides the chrome (the
   * patient workspace: PatientHeader) -- just the content, no header/nav
   * card/home button of its own. */
  embedded?: boolean;
  /** The client-side guard is about to send the visitor elsewhere -- show
   * the branded hold screen instead of the page. */
  redirecting?: boolean;
}) {
  if (redirecting) {
    return <RedirectingScreen message={embedded ? "Đang kiểm tra đăng nhập…" : "Đang mở khu bệnh nhân…"} />;
  }

  if (embedded) {
    return (
      <div className="flex flex-1 flex-col">
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center px-4 pt-8 pb-16 sm:px-6 lg:px-8">
          {content}
        </main>
        {children}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      {/* Logged-in visitors get the same workspace chrome as /history and
          /account (nav card, floating Home) instead of the anonymous
          top-left "← Trang chủ" link -- they're already past that door. */}
      {user && <WorkspaceHomeButton />}

      {user ? (
        <>
          <div className="lg:hidden">
            <AppHeader />
          </div>
          <div className="mx-auto flex w-full max-w-[1400px] flex-1 items-start gap-8 px-4 pt-10 pb-16 sm:px-6 lg:pr-10 lg:pl-[6px]">
            <div className="hidden lg:sticky lg:top-8 lg:block">
              <AppNavCard />
            </div>
            <main className="flex min-w-0 flex-1 flex-col gap-8">
              {/* No eyebrow/heading block of its own any more -- each page's
                  ScreeningStepsHeader already shows the eyebrow + step
                  tracker, so this only duplicated it. `eyebrow`/`title` are
                  kept as props for the sr-only page title below. */}
              <h1 className="sr-only">
                {eyebrow} · {title}
              </h1>
              <div className="flex flex-1 flex-col items-center justify-center">{content}</div>
            </main>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
            <Link
              href="/"
              className="font-condensed text-xs uppercase tracking-wider text-muted-foreground transition-colors hover:text-teal-deep"
            >
              ← Trang chủ
            </Link>
          </div>
          <div className="mx-auto w-full max-w-6xl">
            <main className="flex w-full flex-1 flex-col items-center justify-center px-4 pb-16 sm:px-6">{content}</main>
          </div>
        </>
      )}

      {children}
    </div>
  );
}
