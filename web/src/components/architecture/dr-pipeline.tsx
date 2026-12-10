"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";

import { cn } from "@/lib/utils";
import { GRADE_COLORS, GRADE_LABELS } from "@/lib/screening/dr";
import { BACKBONES, SAMPLES, THRESHOLDS, WEIGHTS, scoreToGrade, type DrSample } from "@/components/architecture/dr-data";

// ---------------------------------------------------------------------------
// Steps: the order inference/ actually runs them in (routers/screening.py ->
// models/dr/engine.py). Step 0 is the idle "photo in" frame.
// ---------------------------------------------------------------------------

type Step = { title: string; body: string; formula?: string; ms: number };

const STEPS: Step[] = [
  { title: "Ảnh đầu vào", body: "Một ảnh chụp đáy mắt được gửi tới dịch vụ suy luận.", ms: 1400 },
  {
    title: "Kiểm tra loại ảnh",
    body: "Mô hình CLIP xác nhận đây là ảnh đáy mắt. Ảnh chụp mắt ngoài hay ảnh bất kỳ bị từ chối ngay tại đây — trước khi tới 20 mô hình.",
    ms: 2000,
  },
  {
    title: "Đánh giá chất lượng",
    body: "QuickQual xếp ảnh vào tốt / dùng được / cần chụp lại. Bước này chỉ cảnh báo, không chặn — ensemble vẫn chạy, kết quả kèm lưu ý.",
    ms: 2400,
  },
  {
    title: "Tiền xử lý",
    body: "Cắt viền đen quanh võng mạc, đưa về 224×224, rồi chuẩn hóa theo đúng cách mỗi họ mạng được huấn luyện: Inception về khoảng [−1, 1], SE-ResNeXt theo mean/std của ImageNet.",
    ms: 2600,
  },
  {
    title: "20 mô hình cùng đọc",
    body: "4 kiến trúc × 5 fold. Mỗi fold học trên 4/5 dữ liệu và kiểm định trên 1/5 còn lại, nên 5 bản của cùng kiến trúc “nhìn” dữ liệu hơi khác nhau. Mỗi mô hình trả về một số thực (hồi quy), không phải 5 lớp. 5 fold cùng kiến trúc chạy trong một lượt (vmap) — 4 lượt thay vì 20.",
    formula: "backbone → Dropout(0.5) → Linear → 1 điểm",
    ms: 4200,
  },
  {
    title: "Trung bình theo kiến trúc",
    body: "Điểm của 5 fold được lấy trung bình, cho ra một điểm đại diện cho mỗi kiến trúc.",
    formula: "sₖ = trung bình(fold₁ … fold₅)",
    ms: 2400,
  },
  {
    title: "Gộp có trọng số",
    body: "Bốn điểm được gộp theo trọng số đã tối ưu trên tập kiểm định — kiến trúc đáng tin hơn có tiếng nói lớn hơn (độ dày đường nối).",
    formula: "score = 0.201·s₁ + 0.172·s₂ + 0.361·s₃ + 0.265·s₄",
    ms: 2800,
  },
  {
    title: "Ngưỡng tối ưu QWK",
    body: "Điểm liên tục được cắt bằng 4 ngưỡng — chọn sao cho Quadratic Weighted Kappa cao nhất — thành mức độ 0–4. Mức độ = số ngưỡng mà điểm vượt qua.",
    formula: "ngưỡng = 0.57 · 1.36 · 2.79 · 3.33",
    ms: 4000,
  },
];
const LAST = STEPS.length - 1;

// ---------------------------------------------------------------------------
// Geometry (SVG viewBox units)
// ---------------------------------------------------------------------------

const W = 1380;
const H = 600;
const IMG = { cx: 112, cy: 300, r: 82 };
const GATE = { x: 250, y: 168, w: 176, h: 80 };
const QUAL = { x: 250, y: 352, w: 176, h: 80 };
const PRE = { x: 478, y: 226, w: 156, h: 148 };
const ROW_Y = [118, 218, 382, 482];
const LABEL_X = 704;
const CELL = { x0: 846, w: 36, gap: 6 };
const MEAN = { x: 1066, w: 64, h: 30 };
const SIGMA = { cx: 1196, cy: 300, r: 30 };
const GAUGE = { x: 1272, top: 80, bottom: 520, max: 4.5 };

const gaugeY = (s: number) => GAUGE.bottom - (Math.max(-0.2, Math.min(GAUGE.max, s)) / GAUGE.max) * (GAUGE.bottom - GAUGE.top);
const fmt = (n: number) => (n < 0 ? "−" : "") + Math.abs(n).toFixed(2);
const gradeColor = (score: number) => GRADE_COLORS[scoreToGrade(score)];

const EDGE = {
  inGate: `M${IMG.cx + IMG.r} ${IMG.cy} C ${IMG.cx + IMG.r + 30} ${IMG.cy}, ${GATE.x - 30} ${GATE.y + GATE.h / 2}, ${GATE.x} ${GATE.y + GATE.h / 2}`,
  gateQual: `M${GATE.x + GATE.w / 2} ${GATE.y + GATE.h} L ${QUAL.x + QUAL.w / 2} ${QUAL.y}`,
  qualPre: `M${QUAL.x + QUAL.w} ${QUAL.y + QUAL.h / 2} C ${QUAL.x + QUAL.w + 30} ${QUAL.y + QUAL.h / 2}, ${PRE.x - 30} ${PRE.y + PRE.h / 2}, ${PRE.x} ${PRE.y + PRE.h / 2}`,
  preRow: (y: number) => `M${PRE.x + PRE.w} ${PRE.y + PRE.h / 2} C ${PRE.x + PRE.w + 40} ${PRE.y + PRE.h / 2}, ${LABEL_X - 50} ${y}, ${LABEL_X - 10} ${y}`,
  rowSigma: (y: number) => `M${MEAN.x + MEAN.w} ${y} C ${MEAN.x + MEAN.w + 30} ${y}, ${SIGMA.cx - 50} ${SIGMA.cy}, ${SIGMA.cx - SIGMA.r} ${SIGMA.cy}`,
  sigmaGauge: `M${SIGMA.cx + SIGMA.r} ${SIGMA.cy} L ${GAUGE.x - 8} ${SIGMA.cy}`,
};

// ---------------------------------------------------------------------------

/** Full-viewport stage: slim toolbar on top, the diagram fitted (width AND
 * height) in the middle, a fixed-height step rail + caption at the bottom.
 * `toolbarStart` is the page's own slot at the toolbar's left (brand + which
 * system is shown). */
/** Backbones that have their own architecture walkthrough page. */
const ARCH_PAGES: Partial<Record<string, string>> = {
  inception_v4: "/architecture/inception-v4",
  inception_resnet_v2: "/architecture/inception-resnet-v2",
  seresnext50_32x4d: "/architecture/seresnext50",
  seresnext101_32x4d: "/architecture/seresnext101",
};

export function DrPipeline({ toolbarStart }: { toolbarStart?: React.ReactNode }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [sampleIdx, setSampleIdx] = useState(2);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const sample = SAMPLES[sampleIdx];

  // Autoplay once on mount (skipped with reduced motion -- then every step is
  // reached with the step buttons instead).
  useEffect(() => {
    if (!reduced) setPlaying(true);
  }, [reduced]);

  useEffect(() => {
    if (!playing) return;
    if (step >= LAST) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setStep((s) => s + 1), STEPS[step].ms);
    return () => window.clearTimeout(t);
  }, [playing, step]);

  const pick = (i: number) => {
    setSampleIdx(i);
    setStep(0);
    setPlaying(!reduced);
  };
  const replay = () => {
    setStep(0);
    setPlaying(true);
  };

  return (
    <div className="dark flex h-full flex-col bg-ink text-foreground">
      {/* Toolbar: page slot | sample picker | transport */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">{toolbarStart}</div>
        <div className="order-3 flex w-full items-center justify-center gap-3 lg:order-0 lg:w-auto">
          <span className="text-xs text-muted-foreground">Ảnh mẫu</span>
          <div className="flex gap-2">
            {SAMPLES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => pick(i)}
                aria-pressed={i === sampleIdx}
                aria-label={`Ảnh mẫu mức ${s.grade}`}
                className={cn(
                  "relative h-10 w-10 overflow-hidden rounded-full ring-2 transition-all",
                  i === sampleIdx ? "ring-offset-2 ring-offset-ink" : "opacity-60 ring-transparent hover:opacity-100"
                )}
                style={i === sampleIdx ? ({ "--tw-ring-color": GRADE_COLORS[s.grade] } as React.CSSProperties) : undefined}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- tiny local thumbnail */}
                <img src={s.src} alt="" className="h-full w-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 bg-black/60 text-center font-mono text-[9px] leading-tight text-white">{s.grade}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <IconButton label="Bước trước" onClick={() => { setPlaying(false); setStep((s) => Math.max(0, s - 1)); }} disabled={step === 0}>
            <ChevronLeft className="h-4 w-4" />
          </IconButton>
          {step >= LAST && !playing ? (
            <button
              type="button"
              onClick={replay}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-teal px-4 text-sm font-medium text-ink transition-transform active:scale-[0.97]"
            >
              <RotateCcw className="h-4 w-4" />
              Chạy lại
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex h-9 w-28 items-center justify-center gap-1.5 rounded-full bg-teal text-sm font-medium text-ink transition-transform active:scale-[0.97]"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {playing ? "Tạm dừng" : "Chạy"}
            </button>
          )}
          <IconButton label="Bước sau" onClick={() => { setPlaying(false); setStep((s) => Math.min(LAST, s + 1)); }} disabled={step === LAST}>
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      {/* Diagram -- fitted into whatever height is left and centred (meet);
          on phones it keeps a readable width and scrolls sideways instead. */}
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-x-auto px-2 py-2 md:overflow-hidden">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="xMidYMid meet"
          className="block h-auto w-full min-w-230 md:h-full md:max-h-full md:min-w-0"
          role="img"
          aria-label="Sơ đồ luồng dữ liệu của ensemble võng mạc tiểu đường"
        >
          <defs>
            <clipPath id="dr-img-clip">
              <circle cx={IMG.cx} cy={IMG.cy} r={IMG.r} />
            </clipPath>
            <clipPath id="dr-pre-clip">
              <rect x={PRE.x + 48} y={PRE.y + 22} width={60} height={60} rx={6} />
            </clipPath>
            <radialGradient id="dr-glow">
              <stop offset="0%" stopColor="var(--color-gold)" stopOpacity="0.35" />
              <stop offset="100%" stopColor="var(--color-gold)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* faint grid */}
          <pattern id="dr-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke="rgba(237,230,216,0.045)" strokeWidth="1" />
          </pattern>
          <rect width={W} height={H} fill="url(#dr-grid)" />

          {/* group labels */}
          <StageLabel x={IMG.cx} text="Đầu vào" />
          <StageLabel x={GATE.x + GATE.w / 2} text="Cổng kiểm tra" />
          <StageLabel x={PRE.x + PRE.w / 2} text="Tiền xử lý" />
          <StageLabel x={(LABEL_X + MEAN.x + MEAN.w) / 2} text="Ensemble 4 × 5 mô hình" />
          <StageLabel x={(SIGMA.cx + GAUGE.x) / 2 + 10} text="Gộp & phân độ" />

          {/* ---------- edges (always drawn faintly, lit when reached) ---------- */}
          <Edge d={EDGE.inGate} lit={step >= 1} flowing={step === 1} />
          <Edge d={EDGE.gateQual} lit={step >= 2} flowing={step === 2} />
          <Edge d={EDGE.qualPre} lit={step >= 3} flowing={step === 3} />
          {ROW_Y.map((y, i) => (
            <Edge key={`pr${i}`} d={EDGE.preRow(y)} lit={step >= 4} flowing={step === 4} color={BACKBONES[i].norm === "inception" ? "#7fd6cc" : "#e3c46a"} />
          ))}
          {ROW_Y.map((y, i) => (
            <Edge key={`rs${i}`} d={EDGE.rowSigma(y)} lit={step >= 6} flowing={step === 6} width={1.5 + WEIGHTS[i] * 16} />
          ))}
          <Edge d={EDGE.sigmaGauge} lit={step >= 7} flowing={step === 7} />

          {/* ---------- input photo ---------- */}
          <circle cx={IMG.cx} cy={IMG.cy} r={IMG.r + 40} fill="url(#dr-glow)" />
          <AnimatePresence mode="wait">
            <motion.image
              key={sample.src}
              href={sample.src}
              x={IMG.cx - IMG.r}
              y={IMG.cy - IMG.r}
              width={IMG.r * 2}
              height={IMG.r * 2}
              clipPath="url(#dr-img-clip)"
              preserveAspectRatio="xMidYMid slice"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
            />
          </AnimatePresence>
          <circle cx={IMG.cx} cy={IMG.cy} r={IMG.r} fill="none" stroke="rgba(237,230,216,0.35)" strokeWidth="1.5" />
          <circle cx={IMG.cx} cy={IMG.cy} r={IMG.r + 7} fill="none" stroke="rgba(237,230,216,0.15)" strokeWidth="1" strokeDasharray="2 5" />
          <text x={IMG.cx} y={IMG.cy + IMG.r + 30} textAnchor="middle" className="fill-muted-foreground font-mono text-[12px]">
            ảnh đáy mắt
          </text>

          {/* ---------- gate ---------- */}
          <Box {...GATE} lit={step >= 1} active={step === 1} title="CLIP · loại ảnh">
            {step >= 1 && (
              <motion.text
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                x={GATE.x + 16}
                y={GATE.y + 56}
                className="fill-sev-0 text-[14px] font-semibold"
              >
                ✓ Ảnh đáy mắt
              </motion.text>
            )}
          </Box>

          {/* ---------- quality ---------- */}
          <Box {...QUAL} lit={step >= 2} active={step === 2} title="QuickQual · chất lượng">
            {step >= 2 && <QualityBars x={QUAL.x + 16} y={QUAL.y + 42} sample={sample} />}
          </Box>

          {/* ---------- preprocess ---------- */}
          <Box {...PRE} lit={step >= 3} active={step === 3} title="">
            <motion.image
              href={sample.src}
              x={PRE.x + 48}
              y={PRE.y + 22}
              width={60}
              height={60}
              clipPath="url(#dr-pre-clip)"
              preserveAspectRatio="xMidYMid slice"
              animate={{ opacity: step >= 3 ? 1 : 0.15 }}
              transition={{ duration: 0.5 }}
            />
            <rect x={PRE.x + 48} y={PRE.y + 22} width={60} height={60} rx={6} fill="none" stroke="rgba(237,230,216,0.3)" />
            <text x={PRE.x + PRE.w / 2} y={PRE.y + 102} textAnchor="middle" className="fill-foreground font-mono text-[12px]">
              224 × 224
            </text>
            <text x={PRE.x + PRE.w / 2} y={PRE.y + 122} textAnchor="middle" className="fill-muted-foreground text-[11px]">
              cắt viền đen · resize
            </text>
          </Box>
          {step >= 3 && (
            <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.3 }}>
              <text x={PRE.x + PRE.w + 22} y={ROW_Y[0] + 56} className="fill-[#7fd6cc] font-mono text-[11px]">
                chuẩn hóa [−1, 1]
              </text>
              <text x={PRE.x + PRE.w + 22} y={ROW_Y[3] - 46} className="fill-[#e3c46a] font-mono text-[11px]">
                mean/std ImageNet
              </text>
            </motion.g>
          )}

          {/* ---------- 4 x 5 grid ---------- */}
          {BACKBONES.map((b, row) => {
            const y = ROW_Y[row];
            const folds = sample.perFold[b.key];
            const mean = sample.backbone[b.key];
            const rowDelay = reduced ? 0 : row * 0.55;
            return (
              <g key={b.key}>
                {ARCH_PAGES[b.key] ? (
                  // Backbones with their own walkthrough page open it on click.
                  <g
                    role="link"
                    tabIndex={0}
                    aria-label={`Xem kiến trúc ${b.name}`}
                    className="group/arch cursor-pointer outline-none"
                    onClick={() => router.push(ARCH_PAGES[b.key]!)}
                    onKeyDown={(e) => e.key === "Enter" && router.push(ARCH_PAGES[b.key]!)}
                  >
                    <rect x={LABEL_X - 8} y={y - 22} width={134} height={44} rx={10} className="fill-transparent transition-colors group-hover/arch:fill-white/5 group-focus-visible/arch:fill-white/10" />
                    <text x={LABEL_X} y={y - 4} className="fill-foreground text-[13px] font-semibold underline-offset-4 group-hover/arch:underline">
                      {b.name}
                    </text>
                    <text x={LABEL_X} y={y + 13} className="font-mono text-[10px]">
                      <tspan className="fill-muted-foreground">w = {WEIGHTS[row].toFixed(3)}</tspan>
                      <tspan className="fill-teal" dx={8}>
                        kiến trúc ›
                      </tspan>
                    </text>
                  </g>
                ) : (
                  <>
                    <text x={LABEL_X} y={y - 4} className="fill-foreground text-[13px] font-semibold">
                      {b.name}
                    </text>
                    <text x={LABEL_X} y={y + 13} className="fill-muted-foreground font-mono text-[10px]">
                      w = {WEIGHTS[row].toFixed(3)}
                    </text>
                  </>
                )}
                {folds.map((v, f) => {
                  const x = CELL.x0 + f * (CELL.w + CELL.gap);
                  const on = step >= 4;
                  return (
                    <g key={f}>
                      <title>{`${b.name} · fold ${f + 1}: ${fmt(v)}`}</title>
                      <rect x={x} y={y - CELL.w / 2} width={CELL.w} height={CELL.w} rx={7} fill="rgba(237,230,216,0.04)" stroke="rgba(237,230,216,0.12)" />
                      <motion.rect
                        x={x}
                        y={y - CELL.w / 2}
                        width={CELL.w}
                        height={CELL.w}
                        rx={7}
                        fill={gradeColor(v)}
                        initial={false}
                        animate={{ opacity: on ? 0.9 : 0 }}
                        transition={{ duration: 0.45, delay: on && step === 4 ? rowDelay : 0 }}
                      />
                      <motion.text
                        x={x + CELL.w / 2}
                        y={y + 4}
                        textAnchor="middle"
                        className="fill-white font-mono text-[10px] font-semibold"
                        initial={false}
                        animate={{ opacity: on ? 1 : 0 }}
                        transition={{ duration: 0.3, delay: on && step === 4 ? rowDelay + 0.2 : 0 }}
                      >
                        {fmt(v)}
                      </motion.text>
                      {f === 0 && (
                        <text x={x} y={y - CELL.w / 2 - 6} className="fill-muted-foreground/70 font-mono text-[9px]">
                          {row === 0 ? "fold 1 … 5" : ""}
                        </text>
                      )}
                    </g>
                  );
                })}
                {/* row mean */}
                <rect x={MEAN.x} y={y - MEAN.h / 2} width={MEAN.w} height={MEAN.h} rx={MEAN.h / 2} fill="rgba(237,230,216,0.05)" stroke="rgba(237,230,216,0.15)" />
                <motion.g initial={false} animate={{ opacity: step >= 5 ? 1 : 0 }} transition={{ duration: 0.4, delay: step === 5 && !reduced ? row * 0.25 : 0 }}>
                  <rect x={MEAN.x} y={y - MEAN.h / 2} width={MEAN.w} height={MEAN.h} rx={MEAN.h / 2} fill={gradeColor(mean)} opacity={0.25} stroke={gradeColor(mean)} />
                  <text x={MEAN.x + MEAN.w / 2} y={y + 4} textAnchor="middle" className="fill-foreground font-mono text-[12px] font-semibold">
                    {fmt(mean)}
                  </text>
                </motion.g>
                {row === 0 && (
                  <text x={MEAN.x + MEAN.w / 2} y={y - MEAN.h / 2 - 8} textAnchor="middle" className="fill-muted-foreground/70 font-mono text-[9px]">
                    sₖ
                  </text>
                )}
              </g>
            );
          })}

          {/* ---------- sigma ---------- */}
          <motion.circle
            cx={SIGMA.cx}
            cy={SIGMA.cy}
            r={SIGMA.r}
            fill="rgba(237,230,216,0.05)"
            stroke={step >= 6 ? "var(--color-teal)" : "rgba(237,230,216,0.2)"}
            strokeWidth={step === 6 ? 2.5 : 1.5}
          />
          <text x={SIGMA.cx} y={SIGMA.cy + 7} textAnchor="middle" className="fill-foreground text-[20px]">
            Σ
          </text>
          {step >= 6 && (
            <motion.text
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
              x={SIGMA.cx}
              y={SIGMA.cy + SIGMA.r + 24}
              textAnchor="middle"
              className="fill-foreground font-mono text-[15px] font-semibold"
            >
              {fmt(sample.score)}
            </motion.text>
          )}

          {/* ---------- gauge with QWK thresholds ---------- */}
          <Gauge step={step} sample={sample} reduced={!!reduced} />
        </svg>
      </div>

      {/* Step rail + caption -- fixed height so the diagram never jumps */}
      <div className="grid shrink-0 gap-4 border-t border-white/10 px-4 py-4 sm:px-6 lg:h-40 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-8">
        <ol className="flex flex-wrap content-start gap-1.5">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStep(i);
                }}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors",
                  i === step
                    ? "border-teal/40 bg-teal/15 font-medium text-foreground"
                    : i < step
                      ? "border-white/10 text-foreground/80 hover:bg-white/5"
                      : "border-white/10 text-muted-foreground hover:bg-white/5"
                )}
              >
                <span
                  className={cn(
                    "grid h-4 w-4 place-items-center rounded-full font-mono text-[9px]",
                    i <= step ? "bg-teal text-ink" : "border border-white/20"
                  )}
                >
                  {i}
                </span>
                {s.title}
              </button>
            </li>
          ))}
        </ol>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="min-h-0 overflow-y-auto"
          >
            <p className="font-mono text-xs text-teal">
              Bước {step}/{LAST}
            </p>
            <h3 className="mt-1 text-lg font-semibold tracking-tight">{STEPS[step].title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{STEPS[step].body}</p>
            {STEPS[step].formula && (
              <p className="mt-3 inline-block rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-mono text-[13px] text-foreground">
                {STEPS[step].formula}
              </p>
            )}
            {step === LAST && (
              <p className="mt-3 flex items-center gap-2 text-sm">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: GRADE_COLORS[sample.grade] }} />
                Ảnh mẫu này: điểm <span className="font-mono font-semibold">{fmt(sample.score)}</span> → mức{" "}
                <span className="font-semibold" style={{ color: GRADE_COLORS[sample.grade] }}>
                  {sample.grade} · {GRADE_LABELS[sample.grade]}
                </span>
              </p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SVG pieces
// ---------------------------------------------------------------------------

function StageLabel({ x, text }: { x: number; text: string }) {
  return (
    <text x={x} y={34} textAnchor="middle" className="fill-muted-foreground/80 text-[11px] tracking-[0.18em] uppercase">
      {text}
    </text>
  );
}

function Edge({
  d,
  lit,
  flowing,
  color = "var(--color-teal)",
  width = 1.5,
}: {
  d: string;
  lit: boolean;
  flowing: boolean;
  color?: string;
  width?: number;
}) {
  return (
    <g>
      <path d={d} fill="none" stroke="rgba(237,230,216,0.12)" strokeWidth={Math.max(1, width)} strokeLinecap="round" />
      <motion.path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        initial={false}
        animate={{ pathLength: lit ? 1 : 0, opacity: lit ? 0.85 : 0 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      />
      {/* data "packets" travelling along the edge while this step is active */}
      {flowing &&
        [0, 0.35, 0.7].map((begin) => (
          <circle key={begin} r={3.5} fill={color}>
            <animateMotion dur="1.1s" begin={`${begin}s`} repeatCount="indefinite" path={d} />
          </circle>
        ))}
    </g>
  );
}

function Box({
  x,
  y,
  w,
  h,
  lit,
  active,
  title,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  lit: boolean;
  active: boolean;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <g>
      <motion.rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={14}
        fill="rgba(237,230,216,0.04)"
        initial={false}
        animate={{
          stroke: active ? "var(--color-teal)" : lit ? "rgba(127,214,204,0.45)" : "rgba(237,230,216,0.15)",
          strokeWidth: active ? 2 : 1,
        }}
      />
      {title && (
        <text x={x + 16} y={y + 26} className="fill-muted-foreground text-[11px]">
          {title}
        </text>
      )}
      {children}
    </g>
  );
}

function QualityBars({ x, y, sample }: { x: number; y: number; sample: DrSample }) {
  const rows = [
    { key: "good", label: "tốt", color: "var(--color-sev-0)" },
    { key: "usable", label: "dùng được", color: "var(--color-sev-2)" },
    { key: "reject", label: "chụp lại", color: "var(--color-sev-4)" },
  ];
  return (
    <g>
      {rows.map((r, i) => {
        const p = sample.quality.probs[r.key] ?? 0;
        return (
          <g key={r.key} transform={`translate(${x} ${y + i * 12})`}>
            <text x={0} y={4} className="fill-muted-foreground text-[9px]">
              {r.label}
            </text>
            <rect x={54} y={-3} width={80} height={6} rx={3} fill="rgba(237,230,216,0.08)" />
            <motion.rect
              x={54}
              y={-3}
              height={6}
              rx={3}
              fill={r.color}
              initial={{ width: 0 }}
              animate={{ width: 80 * p }}
              transition={{ duration: 0.7, delay: i * 0.1 }}
            />
            <text x={140} y={4} className="fill-foreground font-mono text-[9px]">
              {Math.round(p * 100)}%
            </text>
          </g>
        );
      })}
    </g>
  );
}

function Gauge({ step, sample, reduced }: { step: number; sample: DrSample; reduced: boolean }) {
  const bands = useMemo(() => {
    const cuts = [-0.2, ...THRESHOLDS, GAUGE.max];
    return cuts.slice(0, -1).map((lo, g) => ({ g, y1: gaugeY(cuts[g + 1]), y2: gaugeY(lo) }));
  }, []);
  const show = step >= 7;
  const needleY = gaugeY(sample.score);

  return (
    <g>
      {/* grade bands */}
      {bands.map((b) => (
        <rect
          key={b.g}
          x={GAUGE.x - 8}
          y={b.y1}
          width={16}
          height={b.y2 - b.y1}
          fill={GRADE_COLORS[b.g]}
          opacity={show && sample.grade === b.g ? 0.95 : 0.35}
        />
      ))}
      <rect x={GAUGE.x - 8} y={GAUGE.top} width={16} height={GAUGE.bottom - GAUGE.top} fill="none" stroke="rgba(237,230,216,0.2)" rx={3} />

      {/* grade numbers inside each band */}
      {bands.map((b) => (
        <text key={`n${b.g}`} x={GAUGE.x + 22} y={(b.y1 + b.y2) / 2 + 4} className="fill-foreground font-mono text-[12px] font-semibold">
          {b.g}
        </text>
      ))}

      {/* threshold ticks */}
      {THRESHOLDS.map((t) => (
        <g key={t}>
          <line x1={GAUGE.x - 14} x2={GAUGE.x + 14} y1={gaugeY(t)} y2={gaugeY(t)} stroke="rgba(237,230,216,0.6)" strokeDasharray="3 2" />
          <text x={GAUGE.x - 18} y={gaugeY(t) + 3} textAnchor="end" className="fill-muted-foreground font-mono text-[9px]">
            {t.toFixed(2)}
          </text>
        </g>
      ))}

      {/* needle */}
      <motion.g
        initial={false}
        animate={{ y: show ? needleY : GAUGE.bottom, opacity: show ? 1 : 0 }}
        transition={{ duration: reduced ? 0 : 1.4, ease: [0.16, 1, 0.3, 1] }}
      >
        <path d={`M${GAUGE.x - 22} 0 L${GAUGE.x - 10} -6 L${GAUGE.x - 10} 6 Z`} fill="var(--color-teal)" />
        <line x1={GAUGE.x - 10} x2={GAUGE.x + 10} y1={0} y2={0} stroke="white" strokeWidth={2} />
      </motion.g>

      {/* verdict */}
      {show && (
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 1.2 }}>
          <text x={GAUGE.x} y={GAUGE.bottom + 34} textAnchor="middle" className="text-[13px] font-semibold" style={{ fill: GRADE_COLORS[sample.grade] }}>
            Mức {sample.grade}
          </text>
          <text x={GAUGE.x} y={GAUGE.bottom + 52} textAnchor="middle" className="fill-muted-foreground text-[10px]">
            {GRADE_LABELS[sample.grade]}
          </text>
        </motion.g>
      )}
    </g>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid h-9 w-9 place-items-center rounded-full border border-white/15 text-foreground transition-colors hover:bg-white/10 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
