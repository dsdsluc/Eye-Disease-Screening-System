"use client";

import Image from "next/image";
import { motion } from "motion/react";
import {
  Aperture,
  Crosshair,
  Eye,
  Focus,
  Layers,
  ScanEye,
  ScanFace,
  Stethoscope,
  type LucideIcon,
} from "lucide-react";

import { FeatureCard } from "@/components/landing/feature-card";

// tone drives the status line's color, independently of each card's own
// accent: "live" = fully supported (green); "beta" = fully wired (real model,
// real persistence) but explicitly lower-confidence or not independently
// validated -- gold, not green, so the homepage never overstates confidence
// before the visitor reaches the feature page's own disclaimer (glaucoma/
// multidisease carry their real measured number, cataract/AMD have no
// real-world number to show yet); "auto" = live but runs inside another flow,
// no page of its own; "soon" = not built yet (muted card, no link).
type Tone = "live" | "beta" | "auto" | "soon";

const TONE_COLOR: Record<Tone, string> = {
  live: "var(--color-sev-0)",
  beta: "var(--color-gold-deep)",
  auto: "var(--color-sev-0)",
  soon: "var(--muted-foreground)",
};

type Service = {
  title: string;
  body: string;
  status: string;
  tone: Tone;
  icon: LucideIcon;
  color: string;
  href?: string;
  cta?: string;
};

// Ordered as a 4 x 2 grid on desktop: row 1 = the four main screens, row 2 =
// AMD plus the supporting/upcoming features. Copy kept to one short line each
// so every card in a row ends up the same height.
const SERVICES: Service[] = [
  {
    title: "Võng mạc tiểu đường",
    body: "Phân độ bệnh 0–4 từ ảnh đáy mắt trong vài giây, kèm mức đồng thuận giữa các mô hình.",
    status: "Đang hoạt động",
    tone: "live",
    icon: ScanEye,
    color: "var(--color-gold-deep)",
    href: "/upload",
    cta: "Sàng lọc ngay",
  },
  {
    title: "Sàng lọc đa bệnh",
    body: "Một ảnh đáy mắt, đối chiếu nhanh với 8 nhóm bệnh mắt thường gặp.",
    status: "Thử nghiệm · ~62%",
    tone: "beta",
    icon: Layers,
    color: "var(--color-maroon-deep)",
    href: "/multidisease",
    cta: "Sàng lọc ngay",
  },
  {
    title: "Tăng nhãn áp",
    body: "Tự khoanh vùng đĩa thị trước khi phân tích bằng mô hình chuyên biệt.",
    status: "Thử nghiệm · ~77%",
    tone: "beta",
    icon: Eye,
    color: "var(--color-teal-deep)",
    href: "/glaucoma",
    cta: "Sàng lọc ngay",
  },
  {
    title: "Đục thủy tinh thể",
    body: "Chỉ cần ảnh chụp cận mắt bằng điện thoại, không cần ảnh đáy mắt.",
    status: "Thử nghiệm",
    tone: "beta",
    icon: ScanFace,
    color: "var(--color-sev-1)",
    href: "/cataract",
    cta: "Sàng lọc ngay",
  },
  {
    title: "Thoái hóa điểm vàng",
    body: "Tự cân chỉnh sáng và tương phản ảnh trước khi phân tích vùng hoàng điểm.",
    status: "Thử nghiệm",
    tone: "beta",
    icon: Focus,
    color: "var(--color-sev-3)",
    href: "/amd",
    cta: "Sàng lọc ngay",
  },
  {
    title: "Kiểm tra chất lượng ảnh",
    body: "Cảnh báo ảnh mờ, thiếu sáng ngay khi sàng lọc võng mạc tiểu đường.",
    status: "Tự động",
    tone: "auto",
    icon: Aperture,
    color: "var(--color-sev-0)",
  },
  {
    title: "Bác sĩ xác nhận",
    body: "Bác sĩ xem lại kết quả AI và để lại ghi chú ngay trong lịch sử của bạn.",
    status: "Đang hoạt động",
    tone: "live",
    icon: Stethoscope,
    color: "var(--foreground)",
    href: "/patient/history",
    cta: "Xem lịch sử",
  },
  {
    title: "Khoanh vùng tổn thương",
    body: "Định vị vi phình mạch, xuất huyết, xuất tiết ngay trên ảnh.",
    status: "Sắp ra mắt",
    tone: "soon",
    icon: Crosshair,
    color: "var(--muted-foreground)",
  },
];

export function ServicesSection() {
  return (
    <section id="dich-vu" className="relative overflow-hidden pt-36 pb-24">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-40 h-120 w-120 opacity-[0.14] sm:-right-20">
        <Image src="/samples/grade-2.png" alt="" fill sizes="480px" className="rounded-full object-cover blur-2xl" />
      </div>
      <div className="relative mx-auto max-w-6xl px-6">
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5 }}
          className="mb-3 font-condensed text-xs uppercase tracking-[0.3em] text-teal-deep"
        >
          Dịch vụ
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5, delay: 0.05 }}
          className="text-2xl leading-snug font-semibold tracking-tight text-foreground sm:text-3xl"
        >
          Một điểm chăm sóc cho đôi mắt, không chỉ một phép đo.
        </motion.h2>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((service, i) => (
            <motion.div
              key={service.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: 0.05 * i }}
            >
              <FeatureCard
                icon={service.icon}
                color={service.color}
                status={service.status}
                statusColor={TONE_COLOR[service.tone]}
                title={service.title}
                body={service.body}
                href={service.href}
                cta={service.cta}
                dimmed={service.tone === "soon"}
              />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
