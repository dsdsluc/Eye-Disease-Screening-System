import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { GRADE_COLORS, GRADE_LABELS } from "@/lib/screening/dr";
import { FundasMark } from "@/components/common/layout/site-header";
import { SiteFooter } from "@/components/landing/site-footer";
import { SectionHeading } from "@/components/landing/section-heading";
import { DrPipeline } from "@/components/architecture/dr-pipeline";
import { BACKBONES, THRESHOLDS, WEIGHTS } from "@/components/architecture/dr-data";
import type { BackboneSpec } from "@/components/architecture/backbone-spec";
import { INCEPTION_V4 } from "@/components/architecture/inception-v4-data";
import { INCEPTION_RESNET_V2 } from "@/components/architecture/inception-resnet-v2-data";
import { SERESNEXT50 } from "@/components/architecture/seresnext50-data";
import { SERESNEXT101 } from "@/components/architecture/seresnext101-data";

export const metadata: Metadata = {
  title: "Kiến trúc hệ thống — Fundas",
  description: "Xem từng bước ảnh đáy mắt đi qua ensemble 20 mô hình để ra mức độ võng mạc tiểu đường.",
};

// Same order as BACKBONES (and WEIGHTS).
const SPECS: Record<string, { spec: BackboneSpec; family: string; block: string }> = {
  inception_v4: { spec: INCEPTION_V4, family: "Họ Inception", block: "Khối nhiều nhánh song song" },
  inception_resnet_v2: { spec: INCEPTION_RESNET_V2, family: "Họ Inception", block: "Nhiều nhánh + đường tắt residual" },
  seresnext50_32x4d: { spec: SERESNEXT50, family: "Họ ResNeXt", block: "Bottleneck 32 nhóm + cổng SE" },
  seresnext101_32x4d: { spec: SERESNEXT101, family: "Họ ResNeXt", block: "Như SE-ResNeXt50, tầng 3 sâu ×23" },
};

const WHY = [
  {
    title: "Vì sao 20 mô hình?",
    body: "Mỗi kiến trúc được huấn luyện 5 lần theo 5-fold cross-validation — mỗi lần giữ lại 1/5 dữ liệu để kiểm định. 5 bản “nhìn” dữ liệu hơi khác nhau nên sai lệch riêng của từng bản bị triệt tiêu khi lấy trung bình; 4 kiến trúc khác nhau bổ sung thêm góc nhìn.",
  },
  {
    title: "Vì sao hồi quy, không phải phân loại?",
    body: "Mức 0–4 có thứ tự: đoán mức 3 cho ca mức 4 ít sai hơn đoán mức 0. Vì vậy mỗi mô hình trả về một số thực, rồi 4 ngưỡng được chọn để tối đa Quadratic Weighted Kappa — chỉ số phạt nặng khi lệch xa.",
  },
  {
    title: "Chạy nhanh thế nào?",
    body: "Cả 20 mô hình nằm sẵn trong VRAM ở dạng fp16 (khoảng 4.8 GB thay vì 9.6 GB fp32). 5 fold cùng kiến trúc được gộp chạy một lượt bằng vmap — 4 lượt suy luận thay vì 20.",
  },
  {
    title: "Bản đồ nhiệt giải thích được gì?",
    body: "Grad-CAM được tính cho từng kiến trúc (trung bình 5 fold), rồi gộp bằng đúng bộ trọng số dùng để tính điểm — nên vùng sáng luôn khớp với mức độ mà nó giải thích.",
  },
];

const fmtParams = (n: number) => `${(n / 1e6).toFixed(1)} tr`;
const SCALE_MAX = 4.2;

export default function ArchitecturePage() {
  return (
    <div className="font-display flex flex-1 flex-col bg-[#faf8f4]">
      <main className="flex-1">
        {/* First screen = the walkthrough itself, full viewport, no header/title
            above it -- everything else is below the fold for whoever scrolls. */}
        <section className="h-dvh min-h-140">
          <DrPipeline
            toolbarStart={
              <>
                <Link
                  href="/"
                  aria-label="Về trang chủ"
                  className="flex shrink-0 items-center gap-2 rounded-full py-1 pr-2 text-[15px] font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
                >
                  <FundasMark className="h-7 w-7" />
                  <span className="hidden sm:inline">Fundas</span>
                </Link>
                <span className="h-5 w-px shrink-0 bg-white/15" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">Kiến trúc · Võng mạc tiểu đường</p>
                  <p className="hidden truncate text-[11px] text-muted-foreground xl:block">
                    Ensemble 20 mô hình · số liệu thật trên 5 ảnh mẫu
                  </p>
                </div>
              </>
            }
          />
        </section>

        {/* ---------- the four backbones ---------- */}
        <section className="mx-auto max-w-6xl px-6 pt-24">
          <SectionHeading
            eyebrow="Bốn kiến trúc"
            title="Mỗi hàng trong sơ đồ là một mạng khác nhau."
            description="Hai mạng họ Inception và hai mạng họ ResNeXt — khác nhau về cách nhìn ảnh, nên sai sót của chúng ít trùng nhau. Mở từng mạng để xem ảnh đi qua các tầng của nó."
          />

          <div className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2">
            {BACKBONES.map((b, i) => {
              const { spec, family, block } = SPECS[b.key];
              const first = spec.stages[0];
              const mid = spec.stages[Math.floor(spec.stages.length / 2)];
              const last = spec.stages[spec.stages.length - 1];
              return (
                <Link
                  key={b.key}
                  href={`/architecture/${spec.slug}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-border hover:shadow-[0_12px_32px_-14px_rgba(23,19,16,0.22)]"
                >
                  {/* real activations: early -> middle -> last stage */}
                  <div className="relative flex items-center gap-2 bg-ink px-5 py-4">
                    {[first, mid, last].map((s, k) => (
                      <div key={s.key} className="flex items-center gap-2">
                        {k > 0 && <ArrowRight className="h-3 w-3 text-white/30" strokeWidth={2} />}
                        {/* eslint-disable-next-line @next/next/no-img-element -- local activation thumbnail */}
                        <img
                          src={`${spec.mapDir}/${s.key}-0.png`}
                          alt=""
                          className="h-14 w-14 rounded-md object-cover ring-1 ring-white/10 [image-rendering:pixelated]"
                        />
                      </div>
                    ))}
                    <span className="ml-auto text-right font-mono text-[10px] leading-relaxed text-white/50">
                      {first.out[1]}×{first.out[2]} → {last.out[1]}×{last.out[2]}
                      <br />
                      {first.out[0]} → {last.out[0]} kênh
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">{family}</p>
                        <h3 className="mt-0.5 text-lg font-semibold tracking-tight text-foreground">{spec.name}</h3>
                      </div>
                      <span className="rounded-full border border-border/70 bg-secondary/50 px-2.5 py-0.5 font-mono text-xs text-foreground">
                        {fmtParams(spec.totalParams)} tham số
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{block}</p>

                    <div className="mt-5 flex items-center gap-3">
                      <span className="text-xs text-muted-foreground">Trọng số</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                        <span className="block h-full rounded-full bg-teal-deep" style={{ width: `${(WEIGHTS[i] / 0.4) * 100}%` }} />
                      </span>
                      <span className="font-mono text-xs font-semibold text-foreground">{WEIGHTS[i].toFixed(3)}</span>
                    </div>

                    <span className="mt-5 inline-flex items-center gap-1.5 border-t border-border/60 pt-4 text-sm font-medium text-teal-deep">
                      Xem bên trong
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" strokeWidth={2} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* ---------- from 20 scores to a grade ---------- */}
        <section className="mx-auto max-w-6xl px-6 pt-24">
          <SectionHeading
            eyebrow="Gộp kết quả"
            title="Từ 20 điểm số thành một mức độ."
            description="Mỗi mô hình trả về một số thực. Hệ thống lấy trung bình theo kiến trúc, gộp theo trọng số, rồi so với 4 ngưỡng."
          />
          <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
              <ol className="flex flex-col gap-4 text-sm">
                <li>
                  <p className="text-xs text-muted-foreground">1 · Trung bình 5 fold</p>
                  <p className="mt-1 font-mono text-foreground">sₖ = (f₁ + f₂ + f₃ + f₄ + f₅) / 5</p>
                </li>
                <li>
                  <p className="text-xs text-muted-foreground">2 · Gộp có trọng số</p>
                  <p className="mt-1 font-mono text-foreground">
                    score = {WEIGHTS.map((w, i) => `${w.toFixed(3)}·s${"₁₂₃₄"[i]}`).join(" + ")}
                  </p>
                </li>
                <li>
                  <p className="text-xs text-muted-foreground">3 · So với ngưỡng</p>
                  <p className="mt-1 font-mono text-foreground">mức = số ngưỡng mà score vượt qua</p>
                </li>
              </ol>
            </div>

            <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-[0_1px_2px_rgba(23,19,16,0.04)]">
              <p className="text-xs text-muted-foreground">Thang điểm và 4 ngưỡng tối ưu QWK</p>
              <div className="relative mt-8 mb-2">
                <div className="flex h-3 overflow-hidden rounded-full">
                  {[0, ...THRESHOLDS].map((lo, g) => {
                    const hi = g < THRESHOLDS.length ? THRESHOLDS[g] : SCALE_MAX;
                    return <span key={g} style={{ width: `${((hi - lo) / SCALE_MAX) * 100}%`, backgroundColor: GRADE_COLORS[g] }} />;
                  })}
                </div>
                {THRESHOLDS.map((t) => (
                  <span key={t} className="absolute -top-6 -translate-x-1/2 font-mono text-[11px] text-foreground" style={{ left: `${(t / SCALE_MAX) * 100}%` }}>
                    {t.toFixed(2)}
                    <span className="absolute top-5 left-1/2 h-5 w-px -translate-x-1/2 bg-foreground/40" />
                  </span>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-5 gap-2">
                {[0, 1, 2, 3, 4].map((g) => (
                  <div key={g} className="min-w-0">
                    <p className="flex items-center gap-1.5 font-mono text-sm font-semibold text-foreground">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: GRADE_COLORS[g] }} />
                      {g}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">{GRADE_LABELS[g]}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ---------- design choices ---------- */}
        <section className="mx-auto max-w-6xl px-6 pt-24">
          <SectionHeading eyebrow="Thiết kế" title="Những lựa chọn phía sau sơ đồ." />
          <div className="mt-10 grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2">
            {WHY.map(({ title, body }, i) => (
              <div key={title} className="flex gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-teal-deep/25 bg-teal-deep/10 font-mono text-sm font-semibold text-teal-deep">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-base font-semibold tracking-tight text-foreground">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- CTA ---------- */}
        <section className="mx-auto max-w-6xl px-6 py-24">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-border/70 bg-card p-8 shadow-[0_1px_2px_rgba(23,19,16,0.04)] sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Thử với ảnh của bạn.</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">Cùng luồng xử lý ở trên — 20 mô hình, kết quả sau vài giây.</p>
            </div>
            <Link
              href="/upload"
              className="glossy shadow-bubble group inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary pr-5 pl-6 text-sm font-medium text-primary-foreground transition-transform active:scale-[0.98]"
            >
              Bắt đầu sàng lọc
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
