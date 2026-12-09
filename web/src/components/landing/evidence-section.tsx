"use client";

import { motion } from "motion/react";

import { AnimatedNumber } from "@/components/common/charts/animated-number";
import { RadialRing } from "@/components/common/charts/radial-ring";
import { SectionHeading } from "@/components/landing/section-heading";

const BACKBONES = ["Inception v4", "Inception-ResNet v2", "SE-ResNeXt50", "SE-ResNeXt101"];

const GRADES = [
  { grade: 0, label: "Không DR", color: "var(--color-sev-0)" },
  { grade: 1, label: "Nhẹ", color: "var(--color-sev-1)" },
  { grade: 2, label: "Trung bình", color: "var(--color-sev-2)" },
  { grade: 3, label: "Nặng", color: "var(--color-sev-3)" },
  { grade: 4, label: "Tăng sinh", color: "var(--color-sev-4)" },
] as const;

// Neutral, factual copy only: each card states the metric, what the model
// does, and the dataset it was measured on -- no confidence badges. The
// metric line still says where the number comes from ("tập validate" vs the
// full pipeline) so nothing is presented as more validated than it is.
const MODELS: {
  name: string;
  value: number;
  decimals: number;
  metric: string;
  note: string;
  dataset: string;
}[] = [
  {
    name: "Tăng nhãn áp",
    value: 78.8,
    decimals: 1,
    metric: "F1 · toàn bộ pipeline",
    note: "Đo trên 770 ảnh, gồm cả bước tự khoanh vùng đĩa thị; ngưỡng 0.40, recall 85.2%. Trên tập validate: 87.3%.",
    dataset: "EyePACS-AIROGS",
  },
  {
    name: "Sàng lọc đa bệnh",
    value: 62.2,
    decimals: 1,
    metric: "Accuracy · 8 nhóm bệnh",
    note: "Phân loại 8 nhóm bệnh mắt thường gặp từ một ảnh đáy mắt.",
    dataset: "ODIR-5K",
  },
  {
    name: "Chất lượng ảnh",
    value: 88.5,
    decimals: 1,
    metric: "Accuracy · 3 mức · công bố",
    note: "Phân loại ảnh tốt, dùng được hoặc cần chụp lại. Số liệu do tác giả QuickQual công bố trên EyeQ, Fundas dùng nguyên mô hình.",
    dataset: "EyeQ · QuickQual",
  },
  {
    name: "Đục thủy tinh thể",
    value: 100,
    decimals: 0,
    metric: "F1 · tập validate *",
    note: "Nhận diện đục thủy tinh thể từ ảnh chụp cận mắt.",
    dataset: "Eye Diseases Classification",
  },
  {
    name: "Thoái hóa điểm vàng",
    value: 99.1,
    decimals: 1,
    metric: "F1 · tập validate *",
    note: "Tự cân chỉnh sáng và tương phản trước khi phân tích.",
    dataset: "AMDNet23",
  },
];

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
} as const;

/** "Kiểm chứng minh bạch" -- merges the old grading-scale showcase (kept its
 * dark teal stage) and the old trust section into one place for every
 * model's numbers: the DR ensemble as the headline panel (cross-validation
 * QWK ring, the 4 x 5 backbone breakdown, and the 0-4 scale it grades on),
 * then one compact card per other model: metric (incl. where it was
 * measured), what the model does, and its dataset. */
export function EvidenceSection() {
  return (
    <section id="do-tin-cay" className="scroll-mt-24 px-4 pt-16 pb-20 sm:px-6">
      <div className="dark relative isolate overflow-hidden rounded-[2.5rem] bg-[#12312e] py-20 text-[#f4f1ea]">
        {/* Soft teal/gold light pools + a faint dot grid -- gives the dark
            stage depth instead of a flat fill. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 -left-32 -z-10 h-112 w-112 rounded-full bg-[#7fd6cc]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -bottom-48 -z-10 h-120 w-120 rounded-full bg-gold/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-40"
          style={{
            backgroundImage: "radial-gradient(rgba(244,241,234,0.12) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
            maskImage: "linear-gradient(to bottom, black, transparent 70%)",
            WebkitMaskImage: "linear-gradient(to bottom, black, transparent 70%)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-6">
          <SectionHeading
            tone="dark"
            eyebrow="Kiểm chứng minh bạch"
            title="Số liệu thật của từng mô hình, không phải lời quảng cáo."
            description="Mỗi con số đều ghi rõ đo trên tập dữ liệu nào và theo chỉ số gì."
          />

          {/* Headline panel: DR ensemble */}
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mt-12 grid gap-8 rounded-[2rem] border border-white/10 bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-sm p-7 sm:p-9 lg:grid-cols-[auto_1fr_1.1fr] lg:gap-10"
          >
            <div className="flex flex-col items-center gap-3 lg:items-start">
              <RadialRing value={0.919} size={132} strokeWidth={10} color="#7fd6cc">
                <span className="font-mono text-2xl font-semibold">
                  <AnimatedNumber value={0.919} decimals={3} />
                </span>
              </RadialRing>
              <span className="text-center font-condensed text-[11px] uppercase tracking-wider text-[#f4f1ea]/60 lg:text-left">
                QWK trung bình 20 fold · kiểm định chéo
              </span>
            </div>

            <div className="flex flex-col justify-center gap-5 border-t border-white/10 pt-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
              <div>
                <p className="font-mono text-3xl font-semibold">
                  <AnimatedNumber value={20} />
                </p>
                <p className="mt-1 text-sm text-[#f4f1ea]/70">mô hình trong ensemble (4 kiến trúc × 5 fold)</p>
                <div className="mt-3 flex flex-col gap-1.5">
                  {BACKBONES.map((name) => (
                    <div key={name} className="flex items-center gap-3">
                      <span className="w-32 shrink-0 font-condensed text-[10px] uppercase tracking-wider text-[#f4f1ea]/55">
                        {name}
                      </span>
                      <div className="flex gap-1">
                        {Array.from({ length: 5 }, (_, i) => (
                          <span key={i} className="h-1.5 w-1.5 rounded-full bg-[#7fd6cc]/80" />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-center border-t border-white/10 pt-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
              <p className="font-condensed text-[11px] uppercase tracking-wider text-[#f4f1ea]/60">
                Thang chấm điểm quốc tế 0–4
              </p>
              <div className="mt-4 flex gap-1.5">
                {GRADES.map((g) => (
                  <span key={g.grade} className="h-2 flex-1 rounded-full" style={{ backgroundColor: g.color }} />
                ))}
              </div>
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {GRADES.map((g) => (
                  <div key={g.grade} className="min-w-0">
                    <p className="font-mono text-sm font-semibold">{g.grade}</p>
                    <p className="font-condensed text-[9px] leading-tight uppercase tracking-wider text-[#f4f1ea]/55">
                      {g.label}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-sm leading-relaxed text-[#f4f1ea]/70">
                QWK đo độ khớp giữa mức AI chấm và mức thật trên thang này, phạt nặng khi lệch xa — cũng là
                chỉ số dùng để tối ưu ensemble.
              </p>
            </div>
          </motion.div>

          {/* One compact card per other model */}
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {MODELS.map((m, i) => (
              <motion.div
                key={m.name}
                {...fadeUp}
                transition={{ duration: 0.5, delay: 0.05 * i }}
                className={
                  "flex flex-col rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-colors duration-300 hover:border-white/20 hover:bg-white/[0.07] " +
                  (i === MODELS.length - 1 ? "sm:col-span-2 lg:col-span-1" : "")
                }
              >
                <p className="text-sm font-semibold">{m.name}</p>
                <p className="mt-4 font-mono text-3xl font-semibold">
                  <AnimatedNumber value={m.value} decimals={m.decimals} />%
                </p>
                <p className="mt-1 font-condensed text-[10px] uppercase tracking-wider text-[#f4f1ea]/60">
                  {m.metric}
                </p>
                <p className="mt-3 flex-1 text-xs leading-relaxed text-[#f4f1ea]/65">{m.note}</p>
                <span className="mt-4 flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7fd6cc]" />
                  <span className="font-condensed text-[10px] uppercase tracking-wider text-[#7fd6cc]">
                    {m.dataset}
                  </span>
                </span>
              </motion.div>
            ))}
          </div>

          <p className="mt-10 border-t border-white/10 pt-6 font-condensed text-xs leading-relaxed text-[#f4f1ea]/55">
            * Chỉ đo trên tập validate, chưa kiểm định trên ảnh thực tế. Toàn bộ số liệu là kiểm thử nội bộ, không
            thay thế thẩm định lâm sàng chính thức. Fundas là công cụ hỗ trợ — quyết định chẩn đoán và điều trị luôn
            thuộc về bác sĩ chuyên khoa.
          </p>
        </div>
      </div>
    </section>
  );
}
