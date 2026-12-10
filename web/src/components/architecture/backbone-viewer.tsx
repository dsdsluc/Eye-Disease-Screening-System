"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";

import { cn } from "@/lib/utils";
import { GRADE_COLORS } from "@/lib/screening/dr";
import { FundasMark } from "@/components/common/layout/site-header";
import { scoreToGrade } from "@/components/architecture/dr-data";
import type { BackboneSpec, Stage } from "@/components/architecture/backbone-spec";

// ---------------------------------------------------------------------------
// The walk: input -> stages -> pool -> head -> score
// ---------------------------------------------------------------------------

type NodeKind = "input" | "stage" | "pool" | "head" | "output";
type Node = {
  key: string;
  kind: NodeKind;
  label: string;
  shape: string;
  face: number;
  depth: number;
  stage?: Stage;
  img?: string;
};
type Placed = Node & { x: number; w: number };

const fmtShape = (s: [number, number, number]) => `${s[0]} × ${s[1]} × ${s[2]}`;
const fmtParams = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} triệu` : n.toLocaleString("vi-VN"));

const STEP_MS = 1600;
const DX = 0.78; // depth -> x offset
const DY = -0.55; // depth -> y offset
const GAP = 34;
const CY = 236;
const PAD = 40;
const VIEW_H = 430;

const mapsFor = (spec: BackboneSpec, key: string) => Array.from({ length: 6 }, (_, i) => `${spec.mapDir}/${key}-${i}.png`);

function buildNodes(spec: BackboneSpec): Node[] {
  return [
    { key: "input", kind: "input", label: "Ảnh vào", shape: "3 × 224 × 224", face: 128, depth: 5, img: `${spec.mapDir}/input.png` },
    ...spec.stages.map<Node>((s) => ({
      key: s.key,
      kind: "stage",
      label: s.repeat > 1 ? `${s.label} ×${s.repeat}` : s.label,
      shape: fmtShape(s.out),
      face: s.slab.face,
      depth: s.slab.depth,
      stage: s,
      img: mapsFor(spec, s.key)[0],
    })),
    { key: "pool", kind: "pool", label: "Global Avg Pool", shape: `${spec.pooled}`, face: 140, depth: 0 },
    { key: "head", kind: "head", label: "Đầu hồi quy", shape: `${spec.pooled} → 1`, face: 64, depth: 0 },
    { key: "output", kind: "output", label: `Điểm (fold ${spec.fold})`, shape: spec.score.toFixed(2), face: 72, depth: 0 },
  ];
}

function layout(nodes: Node[]): { nodes: Placed[]; width: number } {
  let x = PAD;
  const placed = nodes.map((n) => {
    const ghosts = n.stage && n.stage.repeat > 1 ? Math.min(n.stage.repeat - 1, 3) * 7 : 0;
    const w = n.kind === "pool" ? 16 : n.kind === "head" ? 118 : n.kind === "output" ? n.face : n.face + n.depth * DX + ghosts;
    const p = { ...n, x, w };
    x += w + GAP;
    return p;
  });
  return { nodes: placed, width: x - GAP + PAD };
}

// ---------------------------------------------------------------------------

export function BackboneViewer({ spec }: { spec: BackboneSpec }) {
  const reduced = useReducedMotion();
  const { nodes, width } = useMemo(() => layout(buildNodes(spec)), [spec]);
  const last = nodes.length - 1;
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const scoreColor = GRADE_COLORS[scoreToGrade(spec.score)];

  useEffect(() => {
    if (!reduced) setPlaying(true);
  }, [reduced]);

  useEffect(() => {
    if (!playing) return;
    if (active >= last) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setActive((a) => a + 1), STEP_MS);
    return () => window.clearTimeout(t);
  }, [playing, active, last]);

  const go = (i: number) => {
    setPlaying(false);
    setActive(Math.max(0, Math.min(last, i)));
  };
  const node = nodes[active];
  const grid = spec.stages[spec.stages.length - 1].out[1];
  const descriptions: Record<string, string> = {
    input: spec.inputNote,
    pool: `Global Average Pooling lấy trung bình mỗi kênh trên lưới ${grid}×${grid}, cho ra vector ${spec.pooled} số — mỗi số cho biết một đặc trưng xuất hiện mạnh đến đâu trong ảnh. Không có tham số.`,
    head: `Đầu hồi quy riêng của Fundas thay cho lớp phân loại ImageNet: Dropout 0.5 (chỉ bật khi huấn luyện) → Linear ${spec.pooled} → 1. Chỉ có ${spec.headParams.toLocaleString("vi-VN")} tham số.`,
    output:
      "Một số thực duy nhất — điểm của riêng fold này cho ảnh mẫu. Đây là 1 trong 20 điểm đi vào ensemble; điểm cuối cùng là trung bình có trọng số của cả 20.",
  };

  return (
    <div className="dark flex h-full flex-col bg-ink text-foreground">
      {/* Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" aria-label="Về trang chủ" className="shrink-0 transition-opacity hover:opacity-80">
            <FundasMark className="h-7 w-7" />
          </Link>
          <Link
            href="/architecture"
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            Ensemble DR
          </Link>
          <span className="h-5 w-px shrink-0 bg-white/15" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{spec.name} · bên trong một mô hình</p>
            <p className="hidden truncate text-[11px] text-muted-foreground xl:block">
              Fold {spec.fold} · {fmtParams(spec.totalParams)} tham số · kích hoạt thật trên ảnh mẫu mức 2
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <IconButton label="Tầng trước" onClick={() => go(active - 1)} disabled={active === 0}>
            <ChevronLeft className="h-4 w-4" />
          </IconButton>
          {active >= last && !playing ? (
            <button
              type="button"
              onClick={() => {
                setActive(0);
                setPlaying(true);
              }}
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
          <IconButton label="Tầng sau" onClick={() => go(active + 1)} disabled={active === last}>
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      {/* Diagram */}
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-x-auto px-2 py-2 md:overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid meet"
          className="block h-auto w-full min-w-230 md:h-full md:max-h-full md:min-w-0"
          role="img"
          aria-label={`Kiến trúc ${spec.name}: các tầng từ ảnh vào đến điểm số`}
        >
          <pattern id={`${spec.slug}-grid`} width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke="rgba(237,230,216,0.045)" strokeWidth="1" />
          </pattern>
          <rect width={width} height={VIEW_H} fill={`url(#${spec.slug}-grid)`} />

          {nodes.slice(0, -1).map((n, i) => {
            const next = nodes[i + 1];
            const x1 = n.x + n.w + 4;
            const x2 = next.x - 6;
            const d = `M${x1} ${CY} L${x2} ${CY}`;
            const lit = active > i;
            return (
              <g key={`e${n.key}`}>
                <path d={d} stroke="rgba(237,230,216,0.15)" strokeWidth={1.5} />
                <motion.path
                  d={d}
                  stroke="var(--color-teal)"
                  strokeWidth={1.5}
                  initial={false}
                  animate={{ pathLength: lit ? 1 : 0, opacity: lit ? 0.9 : 0 }}
                  transition={{ duration: 0.5 }}
                />
                <path
                  d={`M${x2 - 5} ${CY - 4} L${x2} ${CY} L${x2 - 5} ${CY + 4}`}
                  fill="none"
                  stroke={lit ? "var(--color-teal)" : "rgba(237,230,216,0.25)"}
                  strokeWidth={1.5}
                />
                {active === i + 1 && playing && (
                  <circle r={3.5} fill="var(--color-teal)">
                    <animateMotion dur="0.9s" repeatCount="indefinite" path={d} />
                  </circle>
                )}
              </g>
            );
          })}

          {nodes.map((n, i) => (
            <NodeShape key={n.key} n={n} reached={active >= i} current={active === i} onClick={() => go(i)} spec={spec} scoreColor={scoreColor} />
          ))}
        </svg>
      </div>

      {/* Detail panel -- fixed height on desktop so the diagram never jumps */}
      <div className="shrink-0 border-t border-white/10 px-4 py-4 sm:px-6 lg:h-64">
        <AnimatePresence mode="wait">
          <motion.div
            key={node.key}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="grid h-full gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_auto] lg:gap-8"
          >
            <div className="min-h-0 overflow-y-auto">
              <p className="font-mono text-xs text-teal">
                Tầng {active}/{last}
              </p>
              <h3 className="mt-1 flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight">
                {node.stage ? node.stage.label : node.label}
                {node.stage && node.stage.repeat > 1 && (
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-xs text-muted-foreground">×{node.stage.repeat} khối</span>
                )}
                {(node.stage?.residual || node.stage?.bottleneck) && (
                  <span className="rounded-md bg-gold/15 px-1.5 py-0.5 font-mono text-xs text-gold">residual</span>
                )}
              </h3>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
                <span>
                  ra: <span className="text-foreground">{node.kind === "output" ? "1 điểm" : node.shape}</span>
                </span>
                {node.stage && (
                  <span>
                    tham số: <span className="text-foreground">{fmtParams(node.stage.params)}</span>
                  </span>
                )}
                {node.kind === "head" && (
                  <span>
                    tham số: <span className="text-foreground">{fmtParams(spec.headParams)}</span>
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{node.stage ? node.stage.summary : descriptions[node.key]}</p>
            </div>

            <div className="min-h-0 overflow-auto">
              <BlockInside node={node} spec={spec} />
            </div>

            <div className="min-h-0">
              <Activations node={node} spec={spec} />
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Diagram node
// ---------------------------------------------------------------------------

function NodeShape({
  n,
  reached,
  current,
  onClick,
  spec,
  scoreColor,
}: {
  n: Placed;
  reached: boolean;
  current: boolean;
  onClick: () => void;
  spec: BackboneSpec;
  scoreColor: string;
}) {
  const stroke = current ? "var(--color-teal)" : reached ? "rgba(127,214,204,0.5)" : "rgba(237,230,216,0.2)";
  const labelY = CY + 114;

  return (
    <g onClick={onClick} className="cursor-pointer" role="button" aria-label={n.label}>
      <rect x={n.x - 8} y={CY - 140} width={n.w + 16} height={290} fill="transparent" />

      {(n.kind === "input" || n.kind === "stage") && <Slab n={n} reached={reached} stroke={stroke} current={current} />}

      {n.kind === "pool" && (
        <g>
          <rect x={n.x} y={CY - n.face / 2} width={n.w} height={n.face} rx={4} fill="rgba(237,230,216,0.04)" stroke={stroke} strokeWidth={current ? 2 : 1} />
          {Array.from({ length: 14 }, (_, k) => (
            <motion.rect
              key={k}
              x={n.x + 3}
              y={CY - n.face / 2 + 4 + k * 9.5}
              width={n.w - 6}
              height={6}
              rx={2}
              fill="var(--color-teal)"
              initial={false}
              animate={{ opacity: reached ? 0.25 + ((k * 37) % 70) / 100 : 0.06 }}
              transition={{ duration: 0.4, delay: reached ? k * 0.03 : 0 }}
            />
          ))}
        </g>
      )}

      {n.kind === "head" && (
        <g>
          <rect x={n.x} y={CY - 34} width={n.w} height={68} rx={12} fill="rgba(237,230,216,0.04)" stroke={stroke} strokeWidth={current ? 2 : 1} />
          <text x={n.x + n.w / 2} y={CY - 6} textAnchor="middle" className="fill-muted-foreground font-mono text-[11px]">
            Dropout 0.5
          </text>
          <text x={n.x + n.w / 2} y={CY + 14} textAnchor="middle" className="fill-foreground font-mono text-[12px] font-semibold">
            Linear → 1
          </text>
        </g>
      )}

      {n.kind === "output" && (
        <g>
          <motion.circle
            cx={n.x + n.w / 2}
            cy={CY}
            r={n.face / 2}
            fill={scoreColor}
            initial={false}
            animate={{ fillOpacity: reached ? 0.25 : 0.04 }}
            stroke={reached ? scoreColor : stroke}
            strokeWidth={current ? 2.5 : 1.5}
          />
          <motion.text
            x={n.x + n.w / 2}
            y={CY + 7}
            textAnchor="middle"
            className="fill-foreground font-mono text-[20px] font-semibold"
            initial={false}
            animate={{ opacity: reached ? 1 : 0.15 }}
          >
            {spec.score.toFixed(2)}
          </motion.text>
        </g>
      )}

      <text x={n.x + n.w / 2} y={labelY} textAnchor="middle" className={cn("text-[13px] font-semibold", current ? "fill-foreground" : "fill-foreground/75")}>
        {n.label}
      </text>
      <text x={n.x + n.w / 2} y={labelY + 18} textAnchor="middle" className="fill-muted-foreground font-mono text-[11px]">
        {n.kind === "output" ? "điểm hồi quy" : n.shape}
      </text>
    </g>
  );
}

function Slab({ n, reached, stroke, current }: { n: Placed; reached: boolean; stroke: string; current: boolean }) {
  const f = n.face;
  const dx = n.depth * DX;
  const dy = n.depth * DY;
  const ghostCount = n.stage && n.stage.repeat > 1 ? Math.min(n.stage.repeat - 1, 3) : 0;

  const slabAt = (ox: number, oy: number) => {
    const x = n.x + ox;
    const y = CY - f / 2 + oy;
    return {
      x,
      y,
      top: `${x},${y} ${x + dx},${y + dy} ${x + f + dx},${y + dy} ${x + f},${y}`,
      side: `${x + f},${y} ${x + f + dx},${y + dy} ${x + f + dx},${y + f + dy} ${x + f},${y + f}`,
    };
  };

  const ghosts = Array.from({ length: ghostCount }, (_, k) => slabAt((ghostCount - k) * 7, -(ghostCount - k) * 5));
  const main = slabAt(0, 0);
  const clipId = `clip-${n.key}`;
  const topY = main.y + dy - ghostCount * 5;

  return (
    <g>
      {/* residual: a skip connection arching over the whole block group */}
      {(n.stage?.residual || n.stage?.bottleneck) && (
        <g>
          <motion.path
            d={`M${n.x - 4} ${main.y + f * 0.35} C ${n.x - 4} ${topY - 46}, ${n.x + n.w + 4} ${topY - 46}, ${n.x + n.w + 4} ${main.y + f * 0.35}`}
            fill="none"
            stroke="var(--color-gold)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            initial={false}
            animate={{ opacity: reached ? 0.9 : 0.25 }}
          />
          <circle cx={n.x + n.w / 2} cy={topY - 33} r={9} fill="#0b0a09" stroke="var(--color-gold)" strokeWidth={1.5} opacity={reached ? 1 : 0.4} />
          <text x={n.x + n.w / 2} y={topY - 29} textAnchor="middle" className="fill-gold font-mono text-[12px] font-bold" opacity={reached ? 1 : 0.4}>
            +
          </text>
        </g>
      )}

      {ghosts.map((g, k) => (
        <g key={k} opacity={0.35 + k * 0.15}>
          <polygon points={g.top} fill="rgba(237,230,216,0.06)" stroke="rgba(237,230,216,0.18)" />
          <polygon points={g.side} fill="rgba(237,230,216,0.04)" stroke="rgba(237,230,216,0.18)" />
          <rect x={g.x} y={g.y} width={f} height={f} fill="#17140f" stroke="rgba(237,230,216,0.18)" />
        </g>
      ))}

      <polygon points={main.top} fill={reached ? "rgba(127,214,204,0.16)" : "rgba(237,230,216,0.06)"} stroke={stroke} />
      <polygon points={main.side} fill={reached ? "rgba(127,214,204,0.09)" : "rgba(237,230,216,0.03)"} stroke={stroke} />

      <clipPath id={clipId}>
        <rect x={main.x} y={main.y} width={f} height={f} />
      </clipPath>
      <rect x={main.x} y={main.y} width={f} height={f} fill="#17140f" />
      {n.img && (
        <motion.image
          href={n.img}
          x={main.x}
          y={main.y}
          width={f}
          height={f}
          preserveAspectRatio="none"
          clipPath={`url(#${clipId})`}
          initial={false}
          animate={{ opacity: reached ? 1 : 0 }}
          transition={{ duration: 0.6 }}
        />
      )}
      <rect x={main.x} y={main.y} width={f} height={f} fill="none" stroke={stroke} strokeWidth={current ? 2 : 1} />

      {ghostCount > 0 && n.stage && (
        <g>
          <rect x={main.x + f + dx - 34} y={main.y + dy - 30} width={34} height={18} rx={9} fill="var(--color-teal)" fillOpacity={reached ? 0.9 : 0.25} />
          <text x={main.x + f + dx - 17} y={main.y + dy - 17} textAnchor="middle" className="fill-ink font-mono text-[10px] font-bold">
            ×{n.stage.repeat}
          </text>
        </g>
      )}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Detail panel pieces
// ---------------------------------------------------------------------------

function Chip({ children, tone = "teal", title }: { children: React.ReactNode; tone?: "teal" | "gold" | "plain"; title?: string }) {
  return (
    <span
      title={title}
      className={cn(
        "truncate rounded-md border px-1.5 py-1 text-center font-mono text-[10px]",
        tone === "gold" && "border-gold/30 bg-gold/10 text-gold",
        tone === "teal" && "border-teal/30 bg-teal/10 text-foreground",
        tone === "plain" && "border-white/15 bg-white/5 text-foreground"
      )}
    >
      {children}
    </span>
  );
}

function BlockInside({ node, spec }: { node: Placed; spec: BackboneSpec }) {
  const s = node.stage;
  if (s?.bottleneck) {
    const b = s.bottleneck;
    const out = s.out[0];
    const shortcutChanges = b.stride > 1 || b.inChannels !== out;
    return (
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">
          Bên trong một khối — bottleneck tích chập nhóm, cổng SE chấm điểm từng kênh, rồi cộng đường tắt
        </p>
        <div className="flex items-stretch gap-2">
          <div className="flex w-20 shrink-0 flex-col items-center justify-between gap-1 rounded-md border border-dashed border-gold/40 px-1 py-1.5 text-center">
            <span className="font-mono text-[10px] text-gold">x</span>
            <span className="text-[9px] leading-tight text-gold/80">đường tắt</span>
            {shortcutChanges && (
              <span className="text-[9px] leading-tight text-gold/80">
                khối đầu: 1×1{b.stride > 1 ? " /2" : ""} · {out}
              </span>
            )}
            <span className="font-mono text-[10px] text-gold">↓</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="grid grid-cols-3 gap-1.5">
              <Chip tone="teal">1×1 · {b.width}</Chip>
              <Chip tone="teal" title={`3×3, ${b.groups} nhóm × ${b.width / b.groups} kênh`}>
                3×3{b.stride > 1 ? " /2" : ""} · {b.groups} nhóm
              </Chip>
              <Chip tone="teal">1×1 · {out}</Chip>
            </div>
            <div className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/3 px-1.5 py-1">
              <span className="shrink-0 text-[10px] font-semibold text-foreground/80">SE</span>
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1 font-mono text-[10px]">
                <Chip tone="gold">AvgPool</Chip>
                <span className="text-muted-foreground">→</span>
                <Chip tone="plain">FC {b.se}</Chip>
                <span className="text-muted-foreground">→</span>
                <Chip tone="plain">FC {out}</Chip>
                <span className="text-muted-foreground">→</span>
                <Chip tone="plain">sigmoid</Chip>
                <span className="text-muted-foreground">→</span>
                <Chip tone="gold">× từng kênh</Chip>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <Chip tone="gold">⊕ x</Chip>
          <span className="text-muted-foreground">→</span>
          <Chip tone="plain">ReLU</Chip>
          <span className="text-muted-foreground">
            · nhóm 3×3: {b.groups} × {b.width / b.groups} kênh
          </span>
        </div>
      </div>
    );
  }
  if (s?.branches) {
    const res = s.residual;
    return (
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">
          {res
            ? "Bên trong một khối — nhánh song song → ghép → 1×1 → nhân hệ số → cộng vào đầu vào"
            : "Bên trong một khối — các nhánh chạy song song rồi ghép kênh"}
        </p>
        <div className="flex items-stretch gap-2">
          {res && (
            // the skip path, drawn beside the branches
            <div className="flex w-14 shrink-0 flex-col items-center justify-between rounded-md border border-dashed border-gold/40 px-1 py-1.5">
              <span className="font-mono text-[10px] text-gold">x</span>
              <span className="text-center text-[9px] leading-tight text-gold/80">đường tắt</span>
              <span className="font-mono text-[10px] text-gold">↓</span>
            </div>
          )}
          <div className="flex min-w-0 flex-1 items-start gap-2">
            {s.branches.map((b, i) => (
              <div key={i} className="flex min-w-0 flex-1 flex-col items-stretch">
                {b.ops.map((op, j) => (
                  <div key={j} className="flex flex-col items-stretch">
                    {j > 0 && <span className="mx-auto h-2 w-px bg-white/25" />}
                    <Chip tone={op.includes("Pool") ? "gold" : "teal"} title={op}>
                      {op}
                    </Chip>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        {res ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <Chip tone="plain">ghép</Chip>
            <span className="text-muted-foreground">→</span>
            <Chip tone="teal">1×1 · {res.projection}</Chip>
            <span className="text-muted-foreground">→</span>
            <Chip tone="gold">× {res.scale}</Chip>
            <span className="text-muted-foreground">→</span>
            <Chip tone="gold">⊕ x</Chip>
            <span className="text-muted-foreground">→</span>
            <Chip tone="plain">ReLU</Chip>
            {res.note && <span className="text-muted-foreground">({res.note})</span>}
          </div>
        ) : (
          <div className="mt-2 flex items-center gap-2">
            <span className="h-px flex-1 bg-white/20" />
            <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-foreground">ghép kênh → {s.out[0]}</span>
            <span className="h-px flex-1 bg-white/20" />
          </div>
        )}
      </div>
    );
  }
  if (s?.sequence) {
    return (
      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">Các lớp bên trong (‖ = nhánh song song)</p>
        <ol className="flex flex-col gap-1">
          {s.sequence.map((l, i) => (
            <li key={i} className="flex items-center gap-3 rounded-md border border-white/10 bg-white/3 px-2.5 py-1 font-mono text-[11px]">
              <span className="w-4 text-muted-foreground">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-foreground" title={l.op}>
                {l.op}
              </span>
              <span className="shrink-0 text-teal">{l.out}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  }
  if (node.kind === "input") return <Formula lines={["cắt viền đen → resize 224 × 224", spec.inputFormula]} />;
  if (node.kind === "pool") {
    const g = spec.stages[spec.stages.length - 1].out[1];
    return <Formula lines={[`vₖ = trung bình của kênh k trên ${g} × ${g} ô`, `${spec.pooled} kênh → vector ${spec.pooled} số`]} />;
  }
  if (node.kind === "head") return <Formula lines={["score = w · v + b", `w: ${spec.pooled} trọng số · b: 1 hệ số tự do`]} />;
  return (
    <div className="flex h-full flex-col items-start justify-center gap-3">
      <Formula lines={[`fold ${spec.fold} → ${spec.score.toFixed(2)}`, `trung bình 5 fold → điểm ${spec.name} trong ensemble`]} />
      <Link
        href="/architecture"
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 px-3 text-xs font-medium text-foreground transition-colors hover:bg-white/10"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Xem điểm này đi vào ensemble
      </Link>
    </div>
  );
}

function Formula({ lines }: { lines: string[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      {lines.map((l) => (
        <p key={l} className="w-fit rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-mono text-[12px] text-foreground">
          {l}
        </p>
      ))}
    </div>
  );
}

function Activations({ node, spec }: { node: Placed; spec: BackboneSpec }) {
  if (node.kind === "input") {
    return (
      <figure className="flex flex-col items-start gap-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
        <img src={`${spec.mapDir}/input.png`} alt="Ảnh đầu vào 224×224" className="h-36 w-36 rounded-lg object-cover ring-1 ring-white/15" />
        <figcaption className="text-[11px] text-muted-foreground">Ảnh mạng thực sự nhìn thấy</figcaption>
      </figure>
    );
  }
  if (!node.stage) return null;
  return (
    <figure className="flex flex-col items-start gap-1.5">
      <div className="grid grid-cols-3 gap-1.5">
        {mapsFor(spec, node.stage.key).map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- local activation thumbnails
          <img
            key={src}
            src={src}
            alt={`Kênh kích hoạt mạnh thứ ${i + 1}`}
            className="h-16.5 w-16.5 rounded-md object-cover ring-1 ring-white/10 [image-rendering:pixelated]"
          />
        ))}
      </div>
      <figcaption className="text-[11px] text-muted-foreground">
        6 kênh kích hoạt mạnh nhất · {node.stage.out[1]}×{node.stage.out[2]}
      </figcaption>
    </figure>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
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
