"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Eye, Focus, Glasses, HeartPulse, ScanFace, type LucideIcon } from "lucide-react";

import { FeatureCard } from "@/components/landing/feature-card";
import { SectionHeading } from "@/components/landing/section-heading";
import { cn } from "@/lib/utils";

type Condition = {
  label: string;
  status: string;
  icon: LucideIcon;
  /** Accent for the icon disc, status line and link -- each condition's own
   * color elsewhere in the app (teal-deep for glaucoma, sev-* for the rest). */
  color: string;
  body: ReactNode;
  href: string;
  cta: string;
  /** Top row (2 wide cards) vs. bottom row (3 narrower ones) of the bento. */
  featured?: boolean;
};

// Body copy condensed from the same source DiseaseInfoDialog shows post-screen
// (components/multidisease/disease-explanations.ts), trimmed to ~2 lines each
// so every card in the grid ends up the same height.
const CONDITIONS: Condition[] = [
  {
    label: "Tăng nhãn áp (Glaucoma)",
    status: "Sàng lọc chuyên biệt",
    icon: Eye,
    color: "var(--color-teal-deep)",
    body: (
      <>
        Áp lực trong mắt tăng cao làm tổn thương dây thần kinh thị giác — thường{" "}
        <strong className="font-medium text-foreground">diễn tiến âm thầm</strong>, chỉ lộ rõ khi đã muộn.
      </>
    ),
    href: "/glaucoma",
    cta: "Sàng lọc ngay",
    featured: true,
  },
  {
    label: "Đục thủy tinh thể (Cataract)",
    status: "Chuyên biệt · ảnh cận mắt",
    icon: ScanFace,
    color: "var(--color-sev-1)",
    body: (
      <>
        Thủy tinh thể mờ đục dần theo tuổi tác. Nhận diện qua ảnh chụp cận mắt,{" "}
        <strong className="font-medium text-foreground">không phải ảnh đáy mắt</strong>.
      </>
    ),
    href: "/cataract",
    cta: "Sàng lọc ngay",
    featured: true,
  },
  {
    label: "Thoái hóa điểm vàng",
    status: "Thử nghiệm",
    icon: Focus,
    color: "var(--color-sev-3)",
    body: "Vùng trung tâm võng mạc, nơi giúp nhìn chi tiết, bị thoái hóa dần theo tuổi.",
    href: "/amd",
    cta: "Sàng lọc ngay",
  },
  {
    label: "Võng mạc do tăng huyết áp",
    status: "Qua sàng lọc đa bệnh",
    icon: HeartPulse,
    color: "var(--color-sev-4)",
    body: "Huyết áp cao kéo dài có thể làm hẹp và tổn thương mạch máu võng mạc.",
    href: "/multidisease?focus=hypertension",
    cta: "Sàng lọc đa bệnh",
  },
  {
    label: "Cận thị bệnh lý",
    status: "Qua sàng lọc đa bệnh",
    icon: Glasses,
    color: "var(--color-sev-2)",
    body: "Trục nhãn cầu dài quá mức khiến ảnh hội tụ trước võng mạc, gây nhìn xa mờ.",
    href: "/multidisease?focus=myopia",
    cta: "Sàng lọc đa bệnh",
  },
];

/** "Bệnh về mắt" -- sits right after the hero, before ServicesSection, to
 * motivate why screening for more than DR matters. All five conditions use
 * ONE card anatomy (icon disc + status line, title, ~2-line body, link pinned
 * to the bottom) and only differ in width: a bento on a 6-column grid, the
 * two specialist screens (glaucoma, cataract) spanning 3 columns on top, the
 * other three spanning 2 below. Every card links somewhere real: glaucoma/
 * cataract/AMD to their own screening pages (AMD flagged "Thử nghiệm" -- its
 * model is the least validated in the system, see config/amd/config.json),
 * hypertension/myopia to the multi-disease screen, which is the only model
 * that covers them. */
export function EyeConditionsSection() {
  return (
    <section id="benh-ve-mat" className="relative mx-auto max-w-6xl scroll-mt-24 px-6 pt-28 pb-8">
      <SectionHeading
        eyebrow="Bệnh về mắt"
        title="Nhiều bệnh mắt tiến triển âm thầm, không chỉ võng mạc tiểu đường."
        description="Phát hiện sớm giúp giữ thị lực. Fundas sàng lọc năm nhóm bệnh thường gặp — mỗi nhóm có mô hình riêng hoặc qua sàng lọc đa bệnh."
      />

      <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-6">
        {CONDITIONS.map((condition, i) => (
          <motion.div
            key={condition.label}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.5, delay: 0.06 * i }}
            className={cn(
              condition.featured ? "lg:col-span-3" : "lg:col-span-2",
              // 2-column (sm/md) layout leaves the 5th card alone on its row --
              // let it span the full width there instead of a lone half card.
              i === CONDITIONS.length - 1 && "sm:col-span-2"
            )}
          >
            <FeatureCard
              icon={condition.icon}
              color={condition.color}
              status={condition.status}
              title={condition.label}
              body={condition.body}
              href={condition.href}
              cta={condition.cta}
            />
          </motion.div>
        ))}
      </div>
    </section>
  );
}
