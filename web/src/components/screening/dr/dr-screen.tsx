"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Aperture, FileImage, Focus, Gauge, Layers, ScanEye } from "lucide-react";

import { uploadImage, GRADE_COLORS, GRADE_LABELS, type ScanResult } from "@/lib/screening/dr";
import { useAuth } from "@/lib/auth/auth-context";
import { routeForRole } from "@/lib/auth/account";
import { notifyError } from "@/lib/common/toast";
import { UploadDropzone } from "@/components/common/form/upload-dropzone";
import { ScanResultPanel } from "@/components/screening/dr/scan-result-panel";
import { ScreeningWorkspaceShell } from "@/components/screening/shared/screening-workspace-shell";
import { DrAnalysisDialog } from "@/components/screening/dr/dr-analysis-dialog";
import type { AnalysisPhase } from "@/components/screening/shared/analysis-dialog";
import { DRAWER_SHIFT_PX, DrawerList, DrawerScale, EdgeDrawer } from "@/components/screening/shared/edge-drawer";
import { OtherServicesContent } from "@/components/screening/shared/other-services";
import { ResultActionBar } from "@/components/screening/shared/result-action-bar";
import { ScreeningStepsHeader } from "@/components/screening/shared/steps-header";

/** Floor on the whole "uploading" -> "done" screen, enforced regardless of
 * how fast uploadImage actually resolves (inference/'s own docs put
 * warm-cache predictions at ~1.3-1.9s) -- DrAnalysisDialog's staged
 * quality-check/ensemble copy needs real time on screen to read as genuine
 * instead of flashing past. Same convention as /amd, /multidisease, and
 * /glaucoma's own MIN_LOADING_MS. Only gates the success path: an error
 * still surfaces as soon as it's known. */
/** Where a signed-in patient does this screening. */
const PATIENT_ROUTE = "/patient/screening/dr";

const MIN_LOADING_MS = 3000;

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
};

// What makes a photo readable -- matched to what the pipeline actually
// checks: the CLIP modality gate rejects non-fundus photos, QuickQual flags
// blurry/dark ones, and the dropzone only accepts .jpg/.png.
const TIPS = [
  {
    icon: ScanEye,
    title: "Đúng loại ảnh",
    body: "Chụp bằng máy chụp đáy mắt — ảnh chụp mắt thường sẽ bị từ chối.",
  },
  {
    icon: Focus,
    title: "Rõ nét, đủ sáng",
    body: "Thấy rõ đĩa thị và vùng hoàng điểm, không bị lóa hay tối.",
  },
  {
    icon: FileImage,
    title: "File gốc",
    body: "JPG hoặc PNG, tối đa 20MB — không chụp lại từ màn hình.",
  },
];

const PILLS = ["Kết quả trong vài giây", "20 mô hình cùng đọc", "Không thay thế bác sĩ"];

// "What you get back" -- each item maps to something ScanResultPanel really
// renders (SeverityGauge, ConsensusIndicator, the quality Alert).
const RESULT_ITEMS = [
  { icon: Gauge, title: "Mức độ 0–4", body: "Theo thang phân độ quốc tế, có màu theo mức độ." },
  { icon: Layers, title: "Độ đồng thuận", body: "Mức thống nhất giữa 4 kiến trúc mô hình." },
  { icon: Aperture, title: "Chất lượng ảnh", body: "Cảnh báo khi ảnh mờ hoặc thiếu sáng." },
];

const GRADE_ROWS = [0, 1, 2, 3, 4].map((g) => ({
  key: String(g),
  mark: String(g),
  label: GRADE_LABELS[g],
  color: GRADE_COLORS[g],
}));

const EYEBROW = "Sàng lọc võng mạc tiểu đường";
const STEPS = ["Tải ảnh", "AI phân tích", "Kết quả"] as const;
const STEP_TITLES = ["Tải ảnh đáy mắt", "Đang phân tích ảnh", "Kết quả sàng lọc"] as const;

const QUALITY_WARNING: Record<"usable" | "reject", { title: string; body: string; variant: "default" | "destructive" }> = {
  usable: {
    title: "Chất lượng ảnh chỉ ở mức tạm được",
    body: "Ảnh hơi mờ, thiếu sáng hoặc lệch tâm -- kết quả bên dưới vẫn hiển thị nhưng có thể kém chính xác hơn. Nên chụp lại nếu có thể.",
    variant: "default",
  },
  reject: {
    title: "Chất lượng ảnh không đạt",
    body: "Ảnh quá mờ/tối/lệch tâm để đọc chính xác. Kết quả bên dưới có độ tin cậy thấp -- vui lòng chụp lại ảnh rõ nét, đủ sáng, canh giữa đáy mắt.",
    variant: "destructive",
  },
};

/** /upload -- the DR screening page. Anonymous results are never persisted
 * (see web/src/app/api/scans/route.ts's `persist` check), logged-in ones
 * are. The whole flow -- upload widget, "AI is working" modal, and the
 * result -- lives in this one client page, switching its own layout once
 * `result` is set instead of navigating away. Shares its chrome (steps
 * header, edge drawers, result action bar) with /glaucoma and /cataract via
 * components/screening/. */
export function DrScreen({ embedded = false }: { embedded?: boolean }) {
  const { user, loading } = useAuth();

  // Guest route vs. patient workspace are separate: a signed-in patient on
  // the guest page is sent to their own route; the embedded (patient) page
  // is patients-only.
  const router = useRouter();
  const redirecting =
    !loading && (embedded ? !user || user.role !== "patient" || !user.patientCode : user?.role === "patient");
  useEffect(() => {
    if (loading) return;
    if (embedded) {
      if (!user) router.replace("/login");
      else if (user.role !== "patient") router.replace(routeForRole(user.role));
      else if (!user.patientCode) router.replace("/patient/setup");
    } else if (user?.role === "patient") {
      router.replace(PATIENT_ROUTE);
    }
  }, [embedded, loading, user, router]);
  const [phase, setPhase] = useState<AnalysisPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [showTechnical, setShowTechnical] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const fileRef = useRef<File | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runUpload = useCallback(async (file: File) => {
    setError(null);
    setResult(null);
    setPhase("uploading");
    // uploadImage resolves with the finished grade in one round trip
    // (inference/ is synchronous) -- "processing" is a timed visual
    // transition, not a real status to poll for.
    timerRef.current = setTimeout(() => setPhase((p) => (p === "uploading" ? "processing" : p)), 500);
    const startedAt = Date.now();
    try {
      const uploaded = await uploadImage(file);
      if (uploaded.status === "failed") {
        clearTimeout(timerRef.current);
        const message = uploaded.error ?? "Xử lý ảnh thất bại.";
        setError(message);
        setPhase("error");
        notifyError(message);
        return;
      }
      const remaining = MIN_LOADING_MS - (Date.now() - startedAt);
      if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
      clearTimeout(timerRef.current);
      setResult(uploaded);
      setDrawerOpen(false);
      setPhase("done");
      timerRef.current = setTimeout(() => setPhase("idle"), 900);
    } catch (e) {
      clearTimeout(timerRef.current);
      const message = e instanceof Error ? e.message : "Có lỗi xảy ra, thử lại nhé.";
      setError(message);
      setPhase("error");
      notifyError(message);
    }
  }, []);

  const handleFile = useCallback(
    (file: File) => {
      fileRef.current = file;
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
      runUpload(file);
    },
    [runUpload]
  );

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
    setShowTechnical(false);
    setDrawerOpen(false);
    setPhase("idle");
    fileRef.current = null;
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  // A quick "try another photo" path once a result is showing -- Esc is the
  // obvious key for "back out of this" and costs nothing to wire up.
  useEffect(() => {
    if (!result) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") reset();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [result, reset]);

  const gradeColor = result ? GRADE_COLORS[result.grade] : "var(--color-border)";
  const qualityWarning = result?.quality && result.quality.label !== "good" ? QUALITY_WARNING[result.quality.label] : null;
  const shiftX = drawerOpen ? DRAWER_SHIFT_PX : 0;

  const uploadOrResult = (
    <AnimatePresence mode="wait">
      {!result ? (
        <motion.div
          key="upload"
          initial={{ opacity: 0, y: 16 }}
          // Nudges right while a drawer is open (partial overlap is fine).
          animate={{ opacity: 1, y: 0, x: shiftX }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="relative isolate w-full max-w-6xl overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04),0_24px_48px_-28px_rgba(23,19,16,0.18)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-120 w-120 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-3xl lg:left-[74%]"
            style={{ background: "radial-gradient(circle, var(--color-gold) 0%, transparent 70%)" }}
          />

          <div className="relative grid gap-12 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-12">
            {/* Left: what makes a usable photo -- real guidance, since photo
                quality genuinely affects the reading. */}
            <motion.div
              initial="hidden"
              animate="show"
              transition={{ staggerChildren: 0.12, delayChildren: 0.05 }}
              className="min-w-0"
            >
              <motion.p
                variants={fadeUp}
                transition={{ duration: 0.5 }}
                className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-deep/20 bg-teal-deep/5 px-3 py-1 font-condensed text-[11px] uppercase tracking-[0.2em] text-teal-deep before:h-1.5 before:w-1.5 before:rounded-full before:bg-teal-deep before:content-['']"
              >
                Trước khi tải lên
              </motion.p>
              <motion.h2
                variants={fadeUp}
                transition={{ duration: 0.6 }}
                className="text-2xl leading-tight font-semibold tracking-tight text-balance text-foreground sm:text-[2rem]"
              >
                Chọn một ảnh đáy mắt rõ nét
              </motion.h2>
              <motion.p
                variants={fadeUp}
                transition={{ duration: 0.6 }}
                className="mt-3 max-w-md text-base leading-relaxed text-muted-foreground"
              >
                Ảnh càng rõ, kết quả càng đáng tin. Kiểm tra nhanh 3 điểm sau:
              </motion.p>

              <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="mt-8 flex flex-col gap-2.5">
                {TIPS.map((tip) => (
                  <div key={tip.title} className="flex items-start gap-3.5 rounded-2xl border border-border/60 bg-secondary/30 p-3.5 transition-colors hover:bg-secondary/60">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-card shadow-xs">
                      <tip.icon className="h-4.5 w-4.5 text-gold-deep" strokeWidth={1.75} />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{tip.title}</p>
                      <p className="mt-0.5 text-sm leading-snug text-muted-foreground">{tip.body}</p>
                    </div>
                  </div>
                ))}
              </motion.div>
            </motion.div>

            {/* Right: the aperture itself, plus reassurance pills right under it. */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="flex min-w-0 flex-col items-center gap-6"
            >
              <UploadDropzone onFile={handleFile} disabled={phase !== "idle"} />
              <div className="flex flex-wrap items-center justify-center gap-2">
                {PILLS.map((text) => (
                  <span
                    key={text}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-3 py-1 text-xs text-muted-foreground shadow-xs before:h-1.5 before:w-1.5 before:rounded-full before:bg-sev-0 before:content-['']"
                  >
                    {text}
                  </span>
                ))}
              </div>
            </motion.div>
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="result"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0, x: shiftX }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="relative isolate w-full overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04),0_24px_48px_-28px_rgba(23,19,16,0.18)]"
        >
          <ScanResultPanel
            imageUrl={previewUrl}
            imageAlt="Ảnh đáy mắt vừa tải lên"
            gradeColor={gradeColor}
            grade={result.grade}
            backboneScores={result.backboneScores}
            qualityWarning={qualityWarning}
            showTechnical={showTechnical}
            onToggleTechnical={() => setShowTechnical((v) => !v)}
          />
          <ResultActionBar loggedIn={!!user} onReset={reset} detailHref={`/patient/results/${result.imageId}`} />
        </motion.div>
      )}
    </AnimatePresence>
  );

  // 0 = choosing a photo, 1 = AI working, 2 = reading the result.
  const step = result ? 2 : phase === "uploading" || phase === "processing" || phase === "done" ? 1 : 0;

  return (
    <ScreeningWorkspaceShell
      embedded={embedded}
      redirecting={redirecting}
      user={user}
      eyebrow={EYEBROW}
      title={STEP_TITLES[step]}
      content={
        <div className="flex w-full flex-col items-center gap-8">
          <ScreeningStepsHeader eyebrow={EYEBROW} steps={STEPS} step={step} wide={!!result} />
          {uploadOrResult}
        </div>
      }
    >
      {result ? (
        <EdgeDrawer key="services" open={drawerOpen} onOpenChange={setDrawerOpen} label="Khám thêm">
          <OtherServicesContent current="dr" forPatient={embedded} />
        </EdgeDrawer>
      ) : (
        <EdgeDrawer key="guide" open={drawerOpen} onOpenChange={setDrawerOpen} label="Chú thích">
          <DrawerList first title="Kết quả gồm" items={RESULT_ITEMS} />
          <DrawerScale title="Thang mức độ" rows={GRADE_ROWS} />
        </EdgeDrawer>
      )}
      <DrAnalysisDialog
        phase={phase}
        error={error}
        previewUrl={previewUrl}
        onRetry={() => fileRef.current && runUpload(fileRef.current)}
        onChooseAnother={() => setPhase("idle")}
      />
    </ScreeningWorkspaceShell>
  );
}
