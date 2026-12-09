"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ChevronDown, ChevronRight, ClipboardList, FilePlus2, Home, LayoutDashboard, ListChecks, LogOut, UserRound, Users } from "lucide-react";

import { cn } from "@/lib/utils";
import { FundasMark } from "@/components/common/layout/site-header";
import { useAuth } from "@/lib/auth/auth-context";
import { Menu, MenuContent, MenuItem, MenuLinkItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1]?.[0]?.toUpperCase() ?? "?";
}

// The doctor's basic routes. Per-disease work lives in the "Khu làm việc"
// sidebar (components/doctor/doctor-model-sidebar.tsx).
const NAV_LINKS = [
  { href: "/doctor", label: "Tổng quan", icon: LayoutDashboard, exact: true },
  { href: "/doctor/queue", label: "Ca online", icon: ListChecks, exact: false },
  { href: "/doctor/patients", label: "Bệnh nhân", icon: Users, exact: false },
  { href: "/doctor/new-case", label: "Ca mới", icon: FilePlus2, exact: false },
  { href: "/doctor/encounters", label: "Ca đã khám", icon: ClipboardList, exact: false },
];

// Breadcrumb title per route (longest prefix wins). Pages for one case keep
// the patient's name as their own heading; the header just names the area.
const PAGE_TITLES: [prefix: string, title: string][] = [
  ["/doctor/workspace/dr/", "Ca võng mạc tiểu đường"],
  ["/doctor/workspace/dr", "Khu võng mạc tiểu đường"],
  ["/doctor/workspace/multidisease/", "Ca sàng lọc đa bệnh"],
  ["/doctor/workspace/multidisease", "Khu sàng lọc đa bệnh"],
  ["/doctor/workspace/glaucoma/", "Ca tăng nhãn áp"],
  ["/doctor/workspace/glaucoma", "Khu tăng nhãn áp"],
  ["/doctor/workspace/cataract/", "Ca đục thủy tinh thể"],
  ["/doctor/workspace/cataract", "Khu đục thủy tinh thể"],
  ["/doctor/encounters/", "Lượt khám"],
  ["/doctor/encounters", "Ca đã khám"],
  ["/doctor/patients/", "Hồ sơ bệnh nhân"],
  ["/doctor/patients", "Bệnh nhân"],
  ["/doctor/queue", "Ca online chờ xem"],
  ["/doctor/new-case", "Ca mới"],
  ["/doctor/profile", "Hồ sơ bác sĩ"],
  ["/doctor/case/", "Ca võng mạc tiểu đường"],
  ["/doctor/screening/", "Ca sàng lọc đa bệnh"],
  ["/doctor/glaucoma/", "Ca tăng nhãn áp"],
  ["/doctor/cataract/", "Ca đục thủy tinh thể"],
  ["/doctor", "Bàn khám"],
];

function titleFor(pathname: string): string | null {
  return PAGE_TITLES.find(([prefix]) => pathname === prefix || pathname.startsWith(prefix))?.[1] ?? null;
}

const navItemClass =
  "relative isolate flex items-center gap-1.5 rounded-full px-3 py-1.5 whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40";

/** Full-width header of the doctor workspace -- same look as the patient
 * workspace's PatientHeader (brand accent line, logo mark + area badge,
 * plain-text nav with a sliding underline, avatar menu), with the doctor's
 * routes. */
export function DoctorWorkspaceHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const title = titleFor(pathname);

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
        {/* Brand + area badge */}
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Về trang chủ">
            <FundasMark className="h-8 w-8" />
            <span className="hidden font-display text-[17px] font-semibold tracking-tight text-foreground sm:inline">Fundas</span>
          </Link>
          <span className="hidden h-5 w-px bg-border md:block" />
          <span className="hidden shrink-0 rounded-md bg-maroon-deep/10 px-2 py-0.5 font-condensed text-[10px] font-semibold uppercase tracking-wider text-maroon-deep md:inline">
            Bác sĩ
          </span>
          {title && (
            <>
              <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/60 xl:block" />
              <h1 className="hidden truncate text-sm font-medium text-foreground/80 xl:block">{title}</h1>
            </>
          )}
        </div>

        {/* Main nav */}
        <nav className="flex items-center gap-0.5 rounded-full border border-border/70 bg-secondary/60 p-1 font-display text-sm">
          {NAV_LINKS.map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(navItemClass, active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {active && (
                  <motion.span
                    layoutId="doctor-nav-pill"
                    className="absolute inset-0 -z-10 rounded-full bg-card shadow-[0_1px_3px_rgba(23,19,16,0.12)] ring-1 ring-border/60"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <Icon className="h-4 w-4 lg:hidden" strokeWidth={1.75} />
                <span className="hidden lg:inline">{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Account */}
        {user ? (
          <Menu>
            <MenuTrigger
              aria-label="Tài khoản"
              className="group flex items-center gap-2 justify-self-end rounded-full border border-border/70 bg-card py-1 pr-2.5 pl-1 shadow-xs transition-colors outline-none hover:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-ring/40 data-[popup-open]:bg-secondary/60"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-maroon to-gold-deep font-condensed text-[11px] font-semibold text-white">
                {initials(user.fullName)}
              </span>
              <span className="hidden max-w-32 truncate text-sm font-medium text-foreground sm:inline">{user.fullName}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[popup-open]:rotate-180" />
            </MenuTrigger>
            <MenuContent align="end" sideOffset={12} className="w-72 rounded-2xl p-1.5">
              <div className="flex items-center gap-3 px-3 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-maroon to-gold-deep font-condensed text-sm font-semibold text-white">
                  {initials(user.fullName)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{user.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
              </div>
              <MenuSeparator />
              <MenuLinkItem render={<Link href="/doctor/profile" />} closeOnClick className="gap-3 py-2.5">
                <UserRound className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                Hồ sơ bác sĩ
              </MenuLinkItem>
              <MenuLinkItem render={<Link href="/" />} closeOnClick className="gap-3 py-2.5">
                <Home className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                Trang chủ
              </MenuLinkItem>
              <MenuSeparator />
              <MenuItem
                onClick={async () => {
                  await logout();
                  router.push("/");
                }}
                closeOnClick
                className="gap-3 py-2.5 text-muted-foreground data-highlighted:bg-destructive/10 data-highlighted:text-destructive"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
                Đăng xuất
              </MenuItem>
            </MenuContent>
          </Menu>
        ) : (
          <Link
            href="/login"
            className="justify-self-end rounded-full border border-border/60 bg-card px-4 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
          >
            Đăng nhập
          </Link>
        )}
      </div>
    </header>
  );
}
