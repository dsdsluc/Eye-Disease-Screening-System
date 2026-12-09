"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import {
  BookOpenText,
  LayoutDashboard,
  ChevronDown,
  ChevronRight,
  Home,
  LogOut,
  ScanSearch,
  UserRound,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { FundasMark } from "@/components/common/layout/site-header";
import { useAuth } from "@/lib/auth/auth-context";
import { Menu, MenuContent, MenuItem, MenuLinkItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { SERVICES, type ScreeningKey } from "@/components/screening/shared/other-services";

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1]?.[0]?.toUpperCase() ?? "?";
}

// Breadcrumb titles for the workspace's own pages.
const PAGE_TITLES: Record<string, string> = {
  "/patient": "Tổng quan",
  "/patient/history": "Sổ khám mắt",
  "/patient/account": "Hồ sơ & mật khẩu",
  "/patient/screening/dr": "Sàng lọc võng mạc tiểu đường",
  "/patient/screening/multidisease": "Sàng lọc đa bệnh",
  "/patient/screening/glaucoma": "Sàng lọc tăng nhãn áp",
  "/patient/screening/amd": "Sàng lọc thoái hóa điểm vàng",
  "/patient/screening/cataract": "Sàng lọc đục thủy tinh thể",
};

// "Sàng lọc ▾" submenu, split by what photo it takes and how broad it is.
const SCREENING_GROUPS: { title: string; hint: string; keys: ScreeningKey[] }[] = [
  { title: "Tổng quát", hint: "Ảnh đáy mắt · khám rộng", keys: ["dr", "multidisease"] },
  { title: "Chuyên sâu", hint: "Ảnh đáy mắt · từng bệnh", keys: ["glaucoma", "amd"] },
  { title: "Ảnh mắt ngoài", hint: "Chụp bằng điện thoại", keys: ["cataract"] },
];

// Plain nav links (the "Sàng lọc ▾" submenu sits after these).
const NAV_LINKS = [
  { href: "/patient", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/patient/history", label: "Sổ khám mắt", icon: BookOpenText },
];

const navItemClass =
  "relative isolate flex items-center gap-1 rounded-full px-3.5 py-1.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40";
const menuRowClass =
  "flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 outline-none select-none data-highlighted:bg-secondary";

/** Full-width header of the patient workspace (same look as the landing
 * page's SiteHeader) -- also the page title, so the
 * pages themselves don't carry an eyebrow/heading block:
 *   left   "Fundas / <current page>" (logo links home)
 *   center "Sổ khám mắt" + "Sàng lọc ▾" (the 5 screenings)
 *   right  avatar button -> account menu (profile, patient code, logout) */
export function PatientHeader() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  // Saved-result detail pages (/patient/results/[id], /patient/<kind>/[id])
  // sit outside the workspace layout but reuse this header.
  const title =
    PAGE_TITLES[pathname] ??
    (/^\/patient\/(results|multidisease|glaucoma|amd|cataract)\/[^/]+$/.test(pathname) ? "Chi tiết kết quả" : undefined);

  // Lift the bar (shadow) once the page scrolls under it.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b bg-card/80 backdrop-blur-xl backdrop-saturate-150 transition-[box-shadow,border-color] duration-300",
        scrolled ? "border-border/80 shadow-[0_8px_24px_-16px_rgba(23,19,16,0.3)]" : "border-border/60"
      )}
    >
      <div className="mx-auto grid h-16 max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 sm:px-6">
        {/* Breadcrumb title */}
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Về trang chủ">
            <FundasMark className="h-8 w-8" />
            <span className="hidden font-display text-[17px] font-semibold tracking-tight text-foreground sm:inline">Fundas</span>
          </Link>
          <span className="hidden h-5 w-px bg-border md:block" />
          <span className="hidden shrink-0 rounded-md bg-teal-deep/10 px-2 py-0.5 font-condensed text-[10px] font-semibold uppercase tracking-wider text-teal-deep md:inline">
            Bệnh nhân
          </span>
          {title && (
            <>
              <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/60 lg:block" />
              <h1 className="hidden truncate text-sm font-medium text-foreground/80 lg:block">{title}</h1>
            </>
          )}
        </div>

        {/* Main nav: segmented pill */}
        <nav className="flex items-center gap-0.5 rounded-full border border-border/70 bg-secondary/60 p-1 font-display text-sm">
          {NAV_LINKS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(navItemClass, active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {/* Active page: a white pill that slides between items. */}
                {active && (
                  <motion.span
                    layoutId="patient-nav-pill"
                    className="absolute inset-0 -z-10 rounded-full bg-card shadow-[0_1px_3px_rgba(23,19,16,0.12)] ring-1 ring-border/60"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <Icon className="h-4 w-4 sm:hidden" strokeWidth={1.75} />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}

          <Menu>
            <MenuTrigger
              className={cn(
                navItemClass,
                "group text-muted-foreground hover:text-foreground data-[popup-open]:text-foreground"
              )}
            >
              <ScanSearch className="h-4 w-4 sm:hidden" strokeWidth={1.75} />
              <span className="hidden sm:inline">Sàng lọc</span>
              <ChevronDown className="h-3.5 w-3.5 transition-transform duration-200 group-data-[popup-open]:rotate-180" />
            </MenuTrigger>
            <MenuContent
              align="center"
              sideOffset={12}
              className="w-[calc(100vw-2rem)] rounded-2xl p-2 sm:w-[46rem]"
            >
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-border/70">
                {SCREENING_GROUPS.map((group) => (
                  <div key={group.title} className="flex flex-col sm:px-1.5">
                    <div className="px-3 pt-2.5 pb-1.5">
                      <p className="font-condensed text-[10px] uppercase tracking-wider text-teal-deep">{group.title}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{group.hint}</p>
                    </div>
                    {group.keys.map((key) => {
                      const svc = SERVICES.find((s) => s.key === key);
                      if (!svc) return null;
                      return (
                        <MenuLinkItem key={svc.href} render={<Link href={svc.patientHref ?? svc.href} />} closeOnClick className={menuRowClass}>
                          <span
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-full"
                            style={{ backgroundColor: `color-mix(in oklab, ${svc.color} 12%, transparent)` }}
                          >
                            <svc.icon className="h-3.5 w-3.5" strokeWidth={1.75} style={{ color: svc.color }} />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-foreground">{svc.title}</span>
                            <span className="block text-xs text-muted-foreground">{svc.body}</span>
                          </span>
                        </MenuLinkItem>
                      );
                    })}
                  </div>
                ))}
              </div>
            </MenuContent>
          </Menu>

        </nav>

        {/* Account: just the avatar; click for the account menu */}
        {user && (
          <Menu>
            <MenuTrigger
              aria-label="Tài khoản"
              className="group flex items-center gap-2 justify-self-end rounded-full border border-border/70 bg-card py-1 pr-2.5 pl-1 shadow-xs transition-colors outline-none hover:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-ring/40 data-[popup-open]:bg-secondary/60"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-gold to-teal-deep font-condensed text-[11px] font-semibold text-white">
                {initials(user.fullName)}
              </span>
              <span className="hidden max-w-28 truncate text-sm font-medium text-foreground sm:inline">{user.fullName}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[popup-open]:rotate-180" />
            </MenuTrigger>
            <MenuContent align="end" sideOffset={12} className="w-72 rounded-2xl p-1.5">
              <div className="flex items-center gap-3 px-3 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-gold to-teal font-condensed text-sm font-semibold text-white">
                  {initials(user.fullName)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{user.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  {user.patientCode && (
                    <span className="mt-1.5 inline-block rounded-full bg-teal-deep/10 px-2 py-0.5 font-mono text-[10px] text-teal-deep">
                      {user.patientCode}
                    </span>
                  )}
                </div>
              </div>
              <MenuSeparator />
              <MenuLinkItem render={<Link href="/patient" />} closeOnClick className="gap-3 py-2.5">
                <LayoutDashboard className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                Tổng quan
              </MenuLinkItem>
              <MenuLinkItem render={<Link href="/patient/account" />} closeOnClick className="gap-3 py-2.5">
                <UserRound className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                Hồ sơ &amp; mật khẩu
              </MenuLinkItem>
              <MenuLinkItem render={<Link href="/patient/history" />} closeOnClick className="gap-3 py-2.5">
                <BookOpenText className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                Sổ khám mắt
              </MenuLinkItem>
              <MenuLinkItem render={<Link href="/" />} closeOnClick className="gap-3 py-2.5">
                <Home className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                Trang chủ
              </MenuLinkItem>
              <MenuSeparator />
              <MenuItem
                onClick={() => logout()}
                closeOnClick
                className="gap-3 py-2.5 text-muted-foreground data-highlighted:bg-destructive/10 data-highlighted:text-destructive"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
                Đăng xuất
              </MenuItem>
            </MenuContent>
          </Menu>
        )}
      </div>
    </header>
  );
}
