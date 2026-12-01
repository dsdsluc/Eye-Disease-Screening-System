"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { ChevronDown, ClipboardList, FilePlus2, Home, LayoutDashboard, ListChecks, LogOut, UserRound, Users } from "lucide-react";

import { cn } from "@/lib/utils";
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

const navItemClass = "relative flex items-center gap-1 rounded-full px-3 py-1.5 transition-colors outline-none";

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
        "sticky top-0 z-30 border-b border-border/70 bg-card/85 backdrop-blur-xl transition-shadow duration-300",
        scrolled && "shadow-[0_10px_30px_-18px_rgba(23,19,16,0.35)]"
      )}
    >
      <div aria-hidden="true" className="h-[3px] bg-linear-to-r from-maroon-deep via-gold to-teal-deep" />
      <div className="mx-auto grid max-w-[1600px] grid-cols-[1fr_auto_1fr] items-center gap-4 px-6 py-3">
        {/* Brand + area badge */}
        <div className="flex min-w-0 items-center gap-2.5">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Về trang chủ">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-linear-to-br from-gold to-teal-deep shadow-sm">
              <span className="h-3 w-3 rounded-full bg-card ring-2 ring-card/40" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-foreground">Fundas</span>
          </Link>
          <span className="hidden shrink-0 rounded-full border border-maroon-deep/25 bg-maroon-deep/10 px-2.5 py-0.5 font-condensed text-[10px] uppercase tracking-wider text-maroon-deep md:inline">
            Bác sĩ
          </span>
          {title && (
            <>
              <span className="hidden text-muted-foreground/50 lg:inline">/</span>
              <h1 className="hidden truncate text-sm text-muted-foreground lg:block">{title}</h1>
            </>
          )}
        </div>

        {/* Main nav */}
        <nav className="flex items-center gap-1 font-display text-sm sm:gap-4">
          {NAV_LINKS.map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(navItemClass, active ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                <Icon className="h-4 w-4 md:hidden" strokeWidth={1.75} />
                <span className="hidden md:inline">{label}</span>
                {active && (
                  <motion.span
                    layoutId="doctor-nav-underline"
                    className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-teal-deep"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Account */}
        {user ? (
          <Menu>
            <MenuTrigger
              aria-label="Tài khoản"
              className="group glossy shadow-bubble flex items-center gap-2 justify-self-end rounded-full border border-border/60 bg-card py-1 pr-2.5 pl-1 transition-colors outline-none hover:bg-secondary data-[popup-open]:bg-secondary"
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
