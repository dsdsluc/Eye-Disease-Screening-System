"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Aperture,
  CalendarClock,
  Camera,
  ClipboardCheck,
  Cpu,
  Crop,
  Layers,
  ListChecks,
  MousePointerClick,
  ScanEye,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TrendingUp,
  User,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

type Step = {
  icon: LucideIcon;
  title: string;
  body: string;
  /** Not built yet -- shown on the roadmap with a "Sắp có" tag. */
  upcoming?: boolean;
};

type Flow = {
  key: string;
  tab: string;
  /** Icon + one-line caption shown on the flow's tab card. */
  tabIcon: LucideIcon;
  caption: string;
  steps: Step[];
};

// Three real flows through the product, 5 steps each. Steps that don't exist
// yet are kept in place (marked upcoming) so each flow reads as the full
// intended journey, not just the part that ships today.
const FLOWS: Flow[] = [
  {
    key: "nguoi-dung",
    tab: "Người dùng",
    tabIcon: User,
    caption: "Tự sàng lọc từ một ảnh chụp",
    steps: [
      {
        icon: MousePointerClick,
        title: "Chọn dịch vụ",
        body: "5 dịch vụ sàng lọc bệnh mắt.",
      },
      {
        icon: Camera,
        title: "Tải hoặc chụp ảnh",
        body: "Ảnh đáy mắt hoặc ảnh cận mắt.",
      },
      {
        icon: ScanEye,
        title: "Nhận kết quả",
        body: "Có kết quả sau vài giây.",
      },
      {
        icon: TrendingUp,
        title: "Lưu & theo dõi",
        body: "Xem tiến triển qua từng lần.",
      },
      {
        icon: Stethoscope,
        title: "Bác sĩ xác nhận",
        body: "Ghi chú hiện ngay trên kết quả.",
      },
    ],
  },
  {
    key: "bac-si",
    tab: "Bác sĩ",
    tabIcon: Stethoscope,
    caption: "Đọc, đối chiếu và xác nhận",
    steps: [
      {
        icon: UserPlus,
        title: "Tạo ca khám",
        body: "Thông tin, lâm sàng và ảnh.",
      },
      {
        icon: ListChecks,
        title: "Hàng chờ duyệt",
        body: "Các ca AI đã chấm chờ duyệt.",
      },
      {
        icon: ClipboardCheck,
        title: "Đối chiếu & xác nhận",
        body: "Chốt chẩn đoán và lịch tái khám.",
      },
      {
        icon: Users,
        title: "Hồ sơ bệnh nhân",
        body: "Toàn bộ lịch sử từng người.",
      },
      {
        icon: CalendarClock,
        title: "Hẹn & trao đổi",
        body: "Nhắc lịch và nhắn tin trực tiếp.",
        upcoming: true,
      },
    ],
  },
  {
    key: "ben-trong-ai",
    tab: "Bên trong AI",
    tabIcon: Cpu,
    caption: "Các lớp xử lý mỗi ảnh",
    steps: [
      {
        icon: ShieldCheck,
        title: "Kiểm tra loại ảnh",
        body: "Từ chối ảnh sai loại.",
      },
      {
        icon: Aperture,
        title: "Đánh giá chất lượng",
        body: "Cảnh báo ảnh mờ, thiếu sáng.",
      },
      {
        icon: Crop,
        title: "Tiền xử lý theo bệnh",
        body: "Chuẩn hóa ảnh theo từng bệnh.",
      },
      {
        icon: Layers,
        title: "Mô hình phân tích",
        body: "Ensemble 20 mô hình và mô hình chuyên biệt.",
      },
      {
        icon: Sparkles,
        title: "Giải thích kết quả",
        body: "Khoanh vùng tổn thương, diễn giải bằng lời.",
        upcoming: true,
      },
    ],
  },
];

export function HowItWorks() {
  const [activeKey, setActiveKey] = useState(FLOWS[0].key);
  const flow = FLOWS.find((f) => f.key === activeKey) ?? FLOWS[0];
  const n = flow.steps.length;
  // Last step that already ships -- the drawn line stops there; the rest of
  // the track stays dashed, visually separating today from the roadmap.
  const lastLiveIndex = flow.steps.reduce((acc, s, i) => (s.upcoming ? acc : i), 0);

  return (
    <section id="cach-hoat-dong" className="bg-secondary/40 py-24">
      <div className="mx-auto max-w-6xl px-6">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="mb-3 font-condensed text-xs uppercase tracking-[0.3em] text-teal-deep"
        >
          Quy trình
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5, delay: 0.05 }}
          className="text-2xl leading-snug font-semibold tracking-tight text-foreground sm:text-3xl"
        >
          Ba luồng làm việc, từ ảnh chụp đến bác sĩ xác nhận.
        </motion.h2>

        <div className="mt-10 flex flex-col gap-4">
          {/* Same card language as FeatureCard above (rounded-3xl, card/80 +
              backdrop-blur, tinted icon disc, condensed-caps caption); the
              active tab gets the glossy/bubble treatment reserved for
              tappable elements, plus a sliding teal bar. */}
          <div role="tablist" aria-label="Chọn quy trình" className="grid gap-4 sm:grid-cols-3">
            {FLOWS.map((f) => {
              const active = f.key === activeKey;
              const Icon = f.tabIcon;
              return (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveKey(f.key)}
                  className={cn(
                    "group relative flex items-center gap-4 overflow-hidden rounded-3xl border px-5 py-4 text-left backdrop-blur-xl transition-all duration-300",
                    active
                      ? "glossy shadow-bubble border-teal-deep/30 bg-card"
                      : "border-border/60 bg-card/60 hover:-translate-y-0.5 hover:bg-card/90"
                  )}
                >
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors duration-300",
                      active ? "bg-teal-deep/15" : "bg-teal-deep/8"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] transition-colors",
                        active ? "text-teal-deep" : "text-muted-foreground group-hover:text-teal-deep"
                      )}
                      strokeWidth={1.75}
                    />
                  </span>
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block text-base font-semibold transition-colors",
                        active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
                      )}
                    >
                      {f.tab}
                    </span>
                    <span className="mt-0.5 block truncate font-condensed text-[10px] uppercase tracking-wider text-muted-foreground">
                      {f.caption}
                    </span>
                  </span>
                  {active && (
                    <motion.span
                      layoutId="flow-tab-bar"
                      className="absolute inset-x-6 bottom-0 h-0.5 rounded-full bg-teal-deep"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <span className="flex items-center gap-4 self-end font-condensed text-[10px] uppercase tracking-wider text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-deep" /> Đã hoạt động
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full border border-dashed border-muted-foreground" /> Sắp có
            </span>
          </span>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={flow.key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <div className="relative mt-10">
              {/* Track between the first and last icon centers (each of the n
                  equal columns is centered at (i + 0.5) / n). Solid + drawn
                  over the live steps, dashed over the upcoming ones. */}
              <div
                className="absolute top-7 hidden border-t border-dashed border-border lg:block"
                style={{ left: `${50 / n}%`, right: `${50 / n}%` }}
              />
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                className="absolute top-7 hidden h-px origin-left bg-teal-deep lg:block"
                style={{ left: `${50 / n}%`, width: `${(lastLiveIndex / n) * 100}%` }}
              />

              <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
                {flow.steps.map((step, i) => (
                  <motion.li
                    key={step.title}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.08 * i }}
                    className={cn(
                      "relative flex flex-col items-start rounded-3xl border bg-card/80 p-6 backdrop-blur-xl lg:items-center lg:border-0 lg:bg-transparent lg:p-0 lg:text-center lg:backdrop-blur-none",
                      step.upcoming ? "border-dashed border-border" : "border-border/60"
                    )}
                  >
                    <div
                      className={cn(
                        "relative z-10 flex h-14 w-14 items-center justify-center rounded-full",
                        step.upcoming
                          ? "border border-dashed border-muted-foreground/50 bg-secondary"
                          : "glossy shadow-bubble border border-border bg-card"
                      )}
                    >
                      <step.icon
                        className={cn("h-6 w-6", step.upcoming ? "text-muted-foreground" : "text-gold-deep")}
                        strokeWidth={1.75}
                      />
                    </div>
                    <span className="mt-4 flex items-center gap-2 font-mono text-xs text-muted-foreground">
                      {String(i + 1).padStart(2, "0")}
                      {step.upcoming && (
                        <span className="rounded-full border border-dashed border-muted-foreground/60 px-2 py-0.5 font-condensed text-[9px] uppercase tracking-wider">
                          Sắp có
                        </span>
                      )}
                    </span>
                    <h3
                      className={cn(
                        "mt-1 text-lg font-semibold",
                        step.upcoming ? "text-muted-foreground" : "text-foreground"
                      )}
                    >
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                  </motion.li>
                ))}
              </ol>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
