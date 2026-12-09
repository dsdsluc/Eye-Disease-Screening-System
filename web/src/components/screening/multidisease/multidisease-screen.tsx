"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Eye, FileImage, Focus, LayoutGrid, ScanEye, Trophy } from "lucide-react";

import {
  DISEASE_INFO,
  DISEASE_LABELS,
  screenMultiDisease,
  type DiseaseLabel,
  type MultiDiseaseResult,
} from "@/lib/screening/multidisease";
import { analyzeGlaucoma, type GlaucomaResult } from "@/lib/screening/glaucoma";
import { useAuth } from "@/lib/auth/auth-context";
import { routeForRole } from "@/lib/auth/account";
import { notifyError } from "@/lib/common/toast";
import { UploadDropzone } from "@/components/common/form/upload-dropzone";
import { MultidiseaseResultPanel } from "@/components/screening/multidisease/result-panel";
import { MultidiseaseAnalysisDialog } from "@/components/screening/multidisease/multidisease-analysis-dialog";
import { GlaucomaResultDialog } from "@/components/screening/glaucoma/glaucoma-result-dialog";
import { ScreeningWorkspaceShell } from "@/components/screening/shared/screening-workspace-shell";
import { AnalysisDialog, type AnalysisPhase } from "@/components/screening/shared/analysis-dialog";
import { DRAWER_SHIFT_PX, DrawerList, DrawerScale, EdgeDrawer } from "@/components/screening/shared/edge-drawer";
import { OtherServicesContent } from "@/components/screening/shared/other-services";
import { ResultActionBar } from "@/components/screening/shared/result-action-bar";
import { ScreeningStepsHeader } from "@/components/screening/shared/steps-header";

/** Floor on the MAIN screening's "uploading" -> "done" screen (not the
 * glaucoma deep-dive below, which keeps the shared AnalysisDialog and no
 * floor), enforced regardless of how fast screenMultiDisease actually
 * resolves -- MultidiseaseAnalysisDialog's staged copy needs real time on
 * screen to read as genuine instead of flashing past. Same convention as
 * /amd, /upload, and /glaucoma's own MIN_LOADING_MS. Only gates the success
 * path: an error still surfaces as soon as it's known. */
/** Where a signed-in patient does this screening. */
const PATIENT_ROUTE = "/patient/screening/multidisease";

const MIN_LOADING_MS = 3000;

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
};

// What makes a photo readable -- same pipeline checks as the other fundus
// screens (CLIP modality gate, .jpg/.png only), and the whole retina matters
// here since the 8 groups show up in different regions of it.
const TIPS = [
  {
    icon: ScanEye,
    title: "Đúng loại ảnh",
    body: "Chụp bằng máy chụp đáy mắt — ảnh chụp mắt thường sẽ bị từ chối.",
  },
  {
    icon: Focus,
    title: "Rõ nét, đủ sáng",
    body: "Thấy rõ đĩa thị, mạch máu và vùng hoàng điểm.",
  },
  {
    icon: FileImage,
    title: "File gốc",
    body: "JPG hoặc PNG, tối đa 20MB — không chụp lại từ màn hình.",
  },
];

const PILLS = ["8 nhóm bệnh cùng lúc", "Kết quả trong vài giây", "Không thay thế bác sĩ"];

// "What you get back" -- each item maps to something MultidiseaseResultPanel
// really renders (top-label headline, the probability grid, and the
// glaucoma deep-dive banner/button).
const RESULT_ITEMS = [
  { icon: Trophy, title: "Nhóm nổi bật nhất", body: "Nhóm bệnh có xác suất cao nhất trong ảnh." },
  { icon: LayoutGrid, title: "Xác suất 8 nhóm", body: "Bấm vào từng nhóm để xem giải thích." },
  { icon: Eye, title: "Phân tích tăng nhãn áp", body: "Chạy thêm mô hình chuyên biệt trên cùng ảnh." },
];

// The 8 ODIR-5K groups this model scores, in its own label order/colors.
const GROUP_ROWS = DISEASE_LABELS.map((label) => ({
  key: label,
  mark: "",
  label: DISEASE_INFO[label].label,
  color: DISEASE_INFO[label].color,
}));

const EYEBROW = "Sàng lọc đa bệnh";
const STEPS = ["Tải ảnh", "AI phân tích", "Kết quả"] as const;
const STEP_TITLES = ["Tải ảnh đáy mắt", "Đang phân tích ảnh", "Kết quả sàng lọc"] as const;

/** /multidisease -- the multi-disease screening feature (single-label
 * 8-group ODIR-5K model). Deliberately its own route, not folded into
 * /upload's result view: this model's ~62% accuracy is well below the DR
 * ensemble's, so it must never look like the same kind of result. A result
 * can launch the glaucoma specialist model on the same photo as a deep-dive
 * (its own dialogs below). Same chrome as the other screening pages via
 * components/screening/. */
/** `?focus=<label>` (e.g. from the landing page's hypertension/myopia
 * cards, which have no specialist model of their own -- only this one
 * covers them) names the group the visitor came here about: shown as a
 * chip on the intro box, then as its own callout + outlined tile on the
 * result. Unknown values are ignored. */
function useFocusLabel(): DiseaseLabel | undefined {
  const focus = useSearchParams().get("focus");
  return focus && (DISEASE_LABELS as readonly string[]).includes(focus) ? (focus as DiseaseLabel) : undefined;
}

export function MultidiseaseScreen({ embedded = false }: { embedded?: boolean }) {
  const { user, loading } = useAuth();
  const focusLabel = useFocusLabel();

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
      router.replace(focusLabel ? `${PATIENT_ROUTE}?focus=${focusLabel}` : PATIENT_ROUTE);
    }
  }, [embedded, loading, user, router, focusLabel]);
  const [phase, setPhase] = useState<AnalysisPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<MultiDiseaseResult | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const fileRef = useRef<File | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Glaucoma deep-dive (plans/plan_glaucoma.txt) -- a second, independent
  // request/result pair layered on top of the multidisease one above, since
  // it's a separate model run on demand (threshold banner or the dialog
  // button), not part of the multidisease response itself.
  const [glaucomaPhase, setGlaucomaPhase] = useState<AnalysisPhase>("idle");
  const [glaucomaError, setGlaucomaError] = useState<string | null>(null);
  const [glaucomaResult, setGlaucomaResult] = useState<GlaucomaResult | null>(null);
  const glaucomaTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current);
      clearTimeout(glaucomaTimerRef.current);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runScreen = useCallback(async (file: File) => {
    setError(null);
    setResult(null);
    setPhase("uploading");
    const startedAt = Date.now();
    timerRef.current = setTimeout(() => setPhase((p) => (p === "uploading" ? "processing" : p)), 500);
    try {
      const screened = await screenMultiDisease(file);
      const remaining = MIN_LOADING_MS - (Date.now() - startedAt);
      if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
      clearTimeout(timerRef.current);
      setResult(screened);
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

  const runGlaucomaAnalysis = useCallback(async () => {
    const file = fileRef.current;
    if (!file) return;
    setGlaucomaError(null);
    setGlaucomaResult(null);
    setGlaucomaPhase("uploading");
    glaucomaTimerRef.current = setTimeout(() => setGlaucomaPhase((p) => (p === "uploading" ? "processing" : p)), 500);
    try {
      // result?.id links the new GlaucomaScreening back to this
      // MultidiseaseScreening (logged in only -- undefined for an
      // anonymous, unsaved result, same as screenMultiDisease itself).
      const analyzed = await analyzeGlaucoma(file, result?.id);
      clearTimeout(glaucomaTimerRef.current);
      setGlaucomaPhase("idle");
      setGlaucomaResult(analyzed);
    } catch (e) {
      clearTimeout(glaucomaTimerRef.current);
      const message = e instanceof Error ? e.message : "Có lỗi xảy ra, thử lại nhé.";
      setGlaucomaError(message);
      setGlaucomaPhase("error");
      notifyError(message);
    }
  }, [result]);

  const handleFile = useCallback(
    (file: File) => {
      fileRef.current = file;
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
      runScreen(file);
    },
    [runScreen]
  );

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
    setDrawerOpen(false);
    setPhase("idle");
    clearTimeout(glaucomaTimerRef.current);
    setGlaucomaResult(null);
    setGlaucomaError(null);
    setGlaucomaPhase("idle");
    fileRef.current = null;
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!result) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") reset();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [result, reset]);

  const shiftX = drawerOpen ? DRAWER_SHIFT_PX : 0;

  const uploadOrResult = (
    <AnimatePresence mode="wait">
      {!result ? (
        <motion.div
          key="intro"
          initial={{ opacity: 0, y: 16 }}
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
                Một ảnh, đối chiếu cùng lúc 8 nhóm bệnh mắt. Kiểm tra nhanh 3 điểm sau:
              </motion.p>

              {focusLabel && (
                <motion.div
                  variants={fadeUp}
                  transition={{ duration: 0.6 }}
                  className="mt-5 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5"
                  style={{
                    borderColor: `color-mix(in oklab, ${DISEASE_INFO[focusLabel].color} 40%, transparent)`,
                    backgroundColor: `color-mix(in oklab, ${DISEASE_INFO[focusLabel].color} 6%, transparent)`,
                  }}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: DISEASE_INFO[focusLabel].color }} />
                  <span className="text-sm text-muted-foreground">
                    Bạn quan tâm: <span className="font-medium text-foreground">{DISEASE_INFO[focusLabel].label}</span>
                  </span>
                </motion.div>
              )}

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
          <MultidiseaseResultPanel
            imageUrl={previewUrl}
            imageAlt="Ảnh đáy mắt vừa tải lên"
            result={result}
            onReset={reset}
            onAnalyzeGlaucoma={runGlaucomaAnalysis}
            showReset={false}
            focusLabel={focusLabel}
          />
          <ResultActionBar
            loggedIn={!!user}
            onReset={reset}
            detailHref={result.id ? `/patient/multidisease/${result.id}` : null}
          />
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
          <OtherServicesContent current="multidisease" forPatient={embedded} />
        </EdgeDrawer>
      ) : (
        <EdgeDrawer key="guide" open={drawerOpen} onOpenChange={setDrawerOpen} label="Chú thích">
          <DrawerList first title="Kết quả gồm" items={RESULT_ITEMS} />
          <DrawerScale title="8 nhóm được đối chiếu" rows={GROUP_ROWS} />
        </EdgeDrawer>
      )}

      <MultidiseaseAnalysisDialog
        phase={phase}
        error={error}
        previewUrl={previewUrl}
        onRetry={() => fileRef.current && runScreen(fileRef.current)}
        onChooseAnother={() => setPhase("idle")}
      />

      {/* Glaucoma deep-dive progress -- reuses the shared, generic
          AnalysisDialog (not MultidiseaseAnalysisDialog above): this is
          glaucoma's own model running as a secondary feature layered on top
          of a multidisease result, not this page's own pipeline. The
          "processing" -> "idle" transition itself is what swaps this dialog
          out for GlaucomaResultDialog below. */}
      <AnalysisDialog
        phase={glaucomaPhase}
        error={glaucomaError}
        previewUrl={previewUrl}
        onRetry={runGlaucomaAnalysis}
        onChooseAnother={() => setGlaucomaPhase("idle")}
      />
      <GlaucomaResultDialog
        result={glaucomaResult}
        imageUrl={previewUrl}
        imageAlt="Ảnh đáy mắt vừa tải lên"
        onOpenChange={(open) => !open && setGlaucomaResult(null)}
      />
    </ScreeningWorkspaceShell>
  );
}
