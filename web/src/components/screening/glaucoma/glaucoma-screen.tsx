"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CircleCheck, Crosshair, FileImage, Percent, ScanEye, Stethoscope } from "lucide-react";

import { analyzeGlaucoma, type GlaucomaResult } from "@/lib/screening/glaucoma";
import { DISEASE_INFO } from "@/lib/screening/multidisease";
import { useAuth } from "@/lib/auth/auth-context";
import { routeForRole } from "@/lib/auth/account";
import { notifyError } from "@/lib/common/toast";
import { UploadDropzone } from "@/components/common/form/upload-dropzone";
import { GlaucomaResultPanel } from "@/components/screening/glaucoma/glaucoma-result-panel";
import { GlaucomaAnalysisDialog } from "@/components/screening/glaucoma/glaucoma-analysis-dialog";
import { ScreeningWorkspaceShell } from "@/components/screening/shared/screening-workspace-shell";
import type { AnalysisPhase } from "@/components/screening/shared/analysis-dialog";
import { DRAWER_SHIFT_PX, DrawerList, DrawerScale, EdgeDrawer } from "@/components/screening/shared/edge-drawer";
import { OtherServicesContent } from "@/components/screening/shared/other-services";
import { ResultActionBar } from "@/components/screening/shared/result-action-bar";
import { ScreeningStepsHeader } from "@/components/screening/shared/steps-header";

/** Floor on the whole "uploading" -> "done" screen, enforced regardless of
 * how fast analyzeGlaucoma actually resolves -- GlaucomaAnalysisDialog's
 * staged optic-disc-crop copy needs real time on screen to read as genuine
 * instead of flashing past. Same convention as /amd, /upload, and
 * /multidisease's own MIN_LOADING_MS. Only gates the success path: an error
 * still surfaces as soon as it's known. */
/** Where a signed-in patient does this screening. */
const PATIENT_ROUTE = "/patient/screening/glaucoma";

const MIN_LOADING_MS = 3000;

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
};

// What makes a photo readable for THIS model: the CLIP gate rejects
// non-fundus photos, and the optic-disc auto-crop (inference/
// glaucoma_engine.py) needs the disc inside the frame to find it.
const TIPS = [
  {
    icon: ScanEye,
    title: "Đúng loại ảnh",
    body: "Chụp bằng máy chụp đáy mắt — ảnh chụp mắt thường sẽ bị từ chối.",
  },
  {
    icon: Crosshair,
    title: "Thấy trọn đĩa thị",
    body: "Mô hình tự khoanh vùng đĩa thị — đừng để nó bị cắt mất ở mép ảnh.",
  },
  {
    icon: FileImage,
    title: "File gốc",
    body: "JPG hoặc PNG, tối đa 20MB — không chụp lại từ màn hình.",
  },
];

const PILLS = ["Kết quả trong vài giây", "Tự khoanh vùng đĩa thị", "Không thay thế bác sĩ"];

// "What you get back" -- each item maps to something GlaucomaResultPanel
// really renders (headline verdict, probability line, DoctorReviewNote).
const RESULT_ITEMS = [
  { icon: CircleCheck, title: "Kết luận", body: "Bình thường hoặc nghi ngờ tăng nhãn áp." },
  { icon: Percent, title: "Xác suất", body: "Khả năng có dấu hiệu glaucoma theo mô hình." },
  { icon: Stethoscope, title: "Ghi chú bác sĩ", body: "Hiện khi bác sĩ đã xem lại kết quả." },
];

// The model's own decision threshold (config/glaucoma/config.json
// decision_threshold, read by inference/models/glaucoma/engine.py): 0.40.
const PROB_ROWS = [
  { key: "low", mark: "< 40%", label: "Không phát hiện dấu hiệu rõ rệt", color: "var(--color-sev-0)" },
  { key: "high", mark: "≥ 40%", label: "Nghi ngờ tăng nhãn áp", color: DISEASE_INFO.glaucoma.color },
];

const EYEBROW = "Sàng lọc tăng nhãn áp";
const STEPS = ["Tải ảnh", "AI phân tích", "Kết quả"] as const;
const STEP_TITLES = ["Tải ảnh đáy mắt", "Đang phân tích ảnh", "Kết quả sàng lọc"] as const;

/** /glaucoma -- the standalone entry point for the glaucoma specialist model
 * (inference/models/glaucoma/engine.py via /api/glaucoma). An anonymous visitor
 * gets a full working result, nothing saved; a logged-in visitor's
 * screening persists automatically (GlaucomaScreening row). Same chrome as
 * /upload and /cataract (steps header, edge drawers, result action bar) via
 * components/screening/. */
export function GlaucomaScreen({ embedded = false }: { embedded?: boolean }) {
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
  const [result, setResult] = useState<GlaucomaResult | null>(null);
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

  const runScreen = useCallback(async (file: File) => {
    setError(null);
    setResult(null);
    setPhase("uploading");
    const startedAt = Date.now();
    timerRef.current = setTimeout(() => setPhase((p) => (p === "uploading" ? "processing" : p)), 500);
    try {
      const screened = await analyzeGlaucoma(file);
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
            style={{ background: "radial-gradient(circle, var(--color-teal) 0%, transparent 70%)" }}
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
                Tăng nhãn áp thường diễn tiến âm thầm. Kiểm tra nhanh 3 điểm sau để có kết quả đáng tin:
              </motion.p>

              <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="mt-8 flex flex-col gap-2.5">
                {TIPS.map((tip) => (
                  <div key={tip.title} className="flex items-start gap-3.5 rounded-2xl border border-border/60 bg-secondary/30 p-3.5 transition-colors hover:bg-secondary/60">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-card shadow-xs">
                      <tip.icon className="h-4.5 w-4.5 text-teal-deep" strokeWidth={1.75} />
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
          <GlaucomaResultPanel
            imageUrl={previewUrl}
            imageAlt="Ảnh đáy mắt vừa tải lên"
            result={result}
            onReset={reset}
            showReset={false}
          />
          <ResultActionBar
            loggedIn={!!user}
            onReset={reset}
            detailHref={result.id ? `/patient/glaucoma/${result.id}` : null}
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
          <OtherServicesContent current="glaucoma" forPatient={embedded} />
        </EdgeDrawer>
      ) : (
        <EdgeDrawer key="guide" open={drawerOpen} onOpenChange={setDrawerOpen} label="Chú thích">
          <DrawerList first title="Kết quả gồm" items={RESULT_ITEMS} />
          <DrawerScale title="Cách đọc xác suất" rows={PROB_ROWS} />
        </EdgeDrawer>
      )}
      <GlaucomaAnalysisDialog
        phase={phase}
        error={error}
        previewUrl={previewUrl}
        onRetry={() => fileRef.current && runScreen(fileRef.current)}
        onChooseAnother={() => setPhase("idle")}
      />
    </ScreeningWorkspaceShell>
  );
}
