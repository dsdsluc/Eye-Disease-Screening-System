"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { ChevronsLeft, ChevronsRight, Eye, Focus, Layers, ListChecks, ScanEye, ScanFace, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/ui/tooltip";

export type DoctorModelKey = "dr" | "multidisease" | "glaucoma" | "cataract" | "amd";

// One workspace per disease model. AMD has no workspace page yet -- its
// row opens the online cases filtered to AMD.
const MODELS: { key: DoctorModelKey; title: string; tip: string; icon: LucideIcon; color: string; reviewable: boolean }[] = [
  { key: "dr", title: "Võng mạc", tip: "Võng mạc tiểu đường — phân độ 0–4 bằng ensemble 20 mô hình", icon: ScanEye, color: "var(--color-gold-deep)", reviewable: true },
  { key: "multidisease", title: "Đa bệnh", tip: "Sàng lọc 8 nhóm bệnh từ một ảnh đáy mắt (thử nghiệm)", icon: Layers, color: "var(--color-maroon-deep)", reviewable: true },
  { key: "glaucoma", title: "Tăng nhãn áp", tip: "Tăng nhãn áp (glaucoma) — tự khoanh vùng đĩa thị", icon: Eye, color: "var(--color-teal-deep)", reviewable: true },
  { key: "cataract", title: "Đục thủy tinh thể", tip: "Đục thủy tinh thể — từ ảnh chụp mắt ngoài", icon: ScanFace, color: "var(--color-sev-1)", reviewable: true },
  { key: "amd", title: "Điểm vàng", tip: "Thoái hóa điểm vàng (AMD) — chưa có khu riêng, mở ca online lọc theo AMD", icon: Focus, color: "var(--color-sev-3)", reviewable: true },
];

// Models that already have their own workspace route (the rest still open
// the shared queue filtered by ?type=).
const WORKSPACE_ROUTES: Partial<Record<DoctorModelKey, string>> = {
  dr: "/doctor/workspace/dr",
  multidisease: "/doctor/workspace/multidisease",
  glaucoma: "/doctor/workspace/glaucoma",
  cataract: "/doctor/workspace/cataract",
};

const OPEN_WIDTH = 248;
const RAIL_WIDTH = 68;
const STORAGE_KEY = "fundas.doctorSidebarOpen";

/** "Khu làm việc" -- a docked left sidebar of the doctor workspace (lg+):
 * a compact list -- one workspace per disease model with its pending count,
 * a colored bar marking the open one -- opening
 * the queue filtered to that model (/doctor/queue?type=...). Collapsible to
 * an icon rail (count shown as a dot badge, name as a tooltip); the
 * open/closed choice is remembered per browser. Pushes the page content
 * aside rather than overlaying it. Sits under the sticky header
 * (top offset = header height). */
export function DoctorModelSidebar({ pending }: { pending: Record<DoctorModelKey, number> }) {
  const pathname = usePathname();
  // Start collapsed on a workspace page so it doesn't flash open first.
  const [open, setOpen] = useState(() => !pathname.startsWith("/doctor/workspace/"));
  const typeParam = useSearchParams().get("type");
  const activeType = pathname === "/doctor/queue" ? typeParam : null;
  const totalPending = MODELS.reduce((sum, m) => sum + (m.reviewable ? (pending[m.key] ?? 0) : 0), 0);

  // Entering a model workspace collapses the sidebar (the workspace's table
  // needs the width); elsewhere the remembered state is restored (browser
  // storage may be unavailable). The doctor can still open it either way.
  const inWorkspace = pathname.startsWith("/doctor/workspace/");
  useEffect(() => {
    if (inWorkspace) {
      setOpen(false);
      return;
    }
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved !== null) setOpen(saved === "1");
    } catch {
      // keep default
    }
  }, [inWorkspace]);

  const toggle = () => {
    setOpen((o) => {
      const next = !o;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // not persisted -- fine
      }
      return next;
    });
  };

  return (
    <motion.aside
      aria-label="Khu làm việc"
      initial={false}
      animate={{ width: open ? OPEN_WIDTH : RAIL_WIDTH }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="sticky top-[65px] hidden h-[calc(100dvh-65px)] shrink-0 overflow-hidden border-r border-border/60 bg-card/60 backdrop-blur-xl lg:block"
    >
      <div className="flex h-full flex-col px-3 py-5">
        {/* Title + toggle */}
        <div className={cn("mb-4 flex items-center", open ? "justify-between pl-3" : "justify-center")}>
          {open && <p className="text-xs font-semibold text-muted-foreground">Khu làm việc</p>}
          <button
            type="button"
            onClick={toggle}
            aria-label={open ? "Thu gọn khu làm việc" : "Mở khu làm việc"}
            aria-expanded={open}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            {open ? <ChevronsLeft className="h-4 w-4" strokeWidth={1.75} /> : <ChevronsRight className="h-4 w-4" strokeWidth={1.75} />}
          </button>
        </div>

        <nav className="flex flex-col gap-1">
          <SidebarRow
            open={open}
            href="/doctor/queue"
            active={pathname === "/doctor/queue" && !activeType}
            icon={ListChecks}
            color="var(--color-foreground)"
            title="Ca online"
            tip="Ca bệnh nhân tự sàng lọc online đang chờ bác sĩ xem, mọi bệnh"
            count={totalPending}
          />
          <div className={cn("my-2 h-px bg-border/70", open ? "mx-3" : "mx-2")} />
          {MODELS.map((m) => (
            <SidebarRow
              key={m.key}
              open={open}
              href={m.reviewable ? (WORKSPACE_ROUTES[m.key] ?? `/doctor/queue?type=${m.key}`) : null}
              active={WORKSPACE_ROUTES[m.key] ? pathname.startsWith(WORKSPACE_ROUTES[m.key]!) : activeType === m.key}
              icon={m.icon}
              color={m.color}
              title={m.title}
              tip={m.tip}
              count={m.reviewable ? (pending[m.key] ?? 0) : null}
            />
          ))}
        </nav>
      </div>
    </motion.aside>
  );
}

function SidebarRow({
  open,
  href,
  active,
  icon: Icon,
  color,
  title,
  tip,
  count,
}: {
  open: boolean;
  /** null = not available (rendered disabled) */
  href: string | null;
  active: boolean;
  icon: LucideIcon;
  color: string;
  title: string;
  /** Tooltip text (shown open or collapsed). */
  tip: string;
  /** null = no count shown (model can't be reviewed) */
  count: number | null;
}) {
  const body = (
    <>
      {/* active marker: a short bar in the model's own color */}
      {active && (
        <motion.span
          layoutId="doctor-sidebar-active"
          className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full"
          style={{ backgroundColor: color }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
        />
      )}
      <span className="relative shrink-0">
        <span
          className="grid h-7 w-7 place-items-center rounded-lg"
          style={{ backgroundColor: `color-mix(in oklab, ${color} 10%, transparent)` }}
        >
          <Icon className="h-4 w-4" strokeWidth={1.75} style={{ color }} />
        </span>
        {!open && count !== null && count > 0 && (
          <span className="absolute -top-1.5 -right-2 grid h-4 min-w-4 place-items-center rounded-full bg-teal-deep px-1 font-mono text-[9px] font-semibold text-paper ring-2 ring-card">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
      {open && (
        <>
          <span className="min-w-0 flex-1 truncate text-sm">{title}</span>
          {count !== null && (
            <span
              className={cn(
                "min-w-6 rounded-full px-1.5 py-px text-center font-mono text-[11px]",
                count > 0 ? "bg-teal-deep/10 font-semibold text-teal-deep" : "text-muted-foreground/50"
              )}
            >
              {count}
            </span>
          )}
        </>
      )}
    </>
  );

  const className = cn(
    "relative flex items-center gap-3 rounded-xl px-3 py-2 transition-colors",
    !open && "justify-center px-0",
    active
      ? "bg-card font-medium text-foreground shadow-[0_1px_3px_rgba(23,19,16,0.1)] ring-1 ring-border/60"
      : "text-muted-foreground",
    href && !active && "hover:bg-secondary/70 hover:text-foreground"
  );

  const content = (
    <span className="block">
      <span className="block font-semibold">{title}</span>
      <span className="block opacity-80">{tip}</span>
      {count !== null && <span className="mt-1 block font-mono opacity-80">{count} ca chờ xác nhận</span>}
    </span>
  );

  return (
    <Tooltip content={content} side="right" sideOffset={12}>
      {href ? (
        <Link href={href} aria-current={active ? "page" : undefined} className={className}>
          {body}
        </Link>
      ) : (
        <span tabIndex={0} aria-disabled="true" className={cn(className, "cursor-not-allowed opacity-45")}>
          {body}
        </span>
      )}
    </Tooltip>
  );
}
