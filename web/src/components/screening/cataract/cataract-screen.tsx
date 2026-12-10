"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Focus, Gauge, Percent, ScanFace, Stethoscope, Sun } from "lucide-react";

import { CATARACT_ADVICE_TIERS, analyzeCataract, previewCataractCrop, type CataractCropPreview, type CataractResult } from "@/lib/screening/cataract";
import { useAuth } from "@/lib/auth/auth-context";
import { routeForRole } from "@/lib/auth/account";
import { notifyError } from "@/lib/common/toast";
import { cn } from "@/lib/utils";
import { UploadDropzone } from "@/components/common/form/upload-dropzone";
import { CameraCapture } from "@/components/screening/cataract/camera-capture";
import { CataractCropConfirm, type ConfirmedCrop } from "@/components/screening/cataract/cataract-crop-confirm";
import { CataractResultPanel } from "@/components/screening/cataract/cataract-result-panel";
import { CataractAnalysisDialog } from "@/components/screening/cataract/cataract-analysis-dialog";
import { ScreeningWorkspaceShell } from "@/components/screening/shared/screening-workspace-shell";
import type { AnalysisPhase } from "@/components/screening/shared/analysis-dialog";
import { DRAWER_SHIFT_PX, DrawerList, DrawerScale, EdgeDrawer } from "@/components/screening/shared/edge-drawer";
import { OtherServicesContent } from "@/components/screening/shared/other-services";
import { ResultActionBar } from "@/components/screening/shared/result-action-bar";
import { ScreeningStepsHeader } from "@/components/screening/shared/steps-header";

/** data: URI -> File, so the crop the user just confirmed on
 * CataractCropConfirm can be POSTed through analyzeCataract() exactly like
 * any other upload -- /cataract-crop-preview only ever hands back base64
 * PNG bytes (inference/models/cataract/engine.py's detect_crop()), never a File. */
function dataUriToFile(dataUri: string, filename: string): File {
  const [meta, b64] = dataUri.split(",");
  const mime = /data:(.*);base64/.exec(meta)?.[1] ?? "image/png";
  const bytes = atob(b64);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new File([arr], filename, { type: mime });
}

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0 },
};

// What makes a photo readable for THIS model: a close-up of the eye from a
// regular camera (not a fundus photo -- the CLIP gate rejects those here),
// with enough face visible for YuNet to locate the eye, which the user then
// confirms on the crop step.
const TIPS = [
  {
    icon: ScanFace,
    title: "Thấy rõ khuôn mặt và mắt",
    body: "Hệ thống tự tìm vùng mắt, bạn xác nhận lại trước khi phân tích.",
  },
  {
    icon: Sun,
    title: "Đủ ánh sáng",
    body: "Chụp nơi sáng, tránh bóng đổ hay lóa lên mắt.",
  },
  {
    icon: Focus,
    title: "Rõ nét",
    body: "Giữ máy ổn định, lấy nét đúng vào mắt.",
  },
];

const PILLS = ["Không cần ảnh đáy mắt", "Bạn xác nhận vùng mắt", "Không thay thế bác sĩ"];


// "What you get back" -- each item maps to something CataractResultPanel
// really renders (probability %, the 5-tier gauge + advice, DoctorReviewNote).
const RESULT_ITEMS = [
  { icon: Percent, title: "Xác suất", body: "Khả năng có dấu hiệu đục thủy tinh thể." },
  { icon: Gauge, title: "Mức khuyến nghị", body: "5 mức, kèm lời khuyên cho từng mức." },
  { icon: Stethoscope, title: "Ghi chú bác sĩ", body: "Hiện khi bác sĩ đã xem lại kết quả." },
];

// Same 5 bands CataractResultPanel's gauge uses (CATARACT_ADVICE_TIERS).
const TIER_SHORT = ["Rất tốt", "Nên theo dõi", "Cần chú ý", "Nghi ngờ", "Nên khám sớm"] as const;
const TIER_ROWS = CATARACT_ADVICE_TIERS.map((tier, i) => {
  const lo = i === 0 ? 0 : Math.round(CATARACT_ADVICE_TIERS[i - 1].maxProb * 100);
  const hi = Math.round(Math.min(tier.maxProb, 1) * 100);
  return {
    key: tier.title,
    mark: i === CATARACT_ADVICE_TIERS.length - 1 ? `≥ ${lo}%` : i === 0 ? `< ${hi}%` : `${lo}–${hi}%`,
    label: TIER_SHORT[i] ?? tier.title,
    color: tier.color,
  };
});

const EYEBROW = "Sàng lọc đục thủy tinh thể";
const STEPS = ["Chụp ảnh", "Xác nhận vùng mắt", "AI phân tích", "Kết quả"] as const;
const STEP_TITLES = ["Chụp ảnh mắt", "Xác nhận vùng mắt", "Đang phân tích ảnh", "Kết quả sàng lọc"] as const;

const DROPZONE_HINT = "hoặc bấm để chọn ảnh cận mặt/mắt — .jpg / .png";

/** Floor on the whole "uploading" -> "done" screen, enforced regardless of
 * how fast analyzeCataract actually resolves -- same convention as /amd,
 * /upload, /multidisease, and /glaucoma's own MIN_LOADING_MS. Only gates
 * the success path: an error still surfaces as soon as it's known. */
/** Where a signed-in patient does this screening. */
const PATIENT_ROUTE = "/patient/screening/cataract";

const MIN_LOADING_MS = 3000;

/** /cataract -- a standalone entry point for the cataract specialist model
 * (inference/models/cataract/engine.py: YuNet face detection -> eye-ROI crop,
 * then the same seresnext50_32x4d shape glaucoma/AMD use). The ONE
 * screening feature here that does NOT take a fundus photo -- it wants a
 * close-up face/eye shot instead (inference/models/cataract/engine.py's own
 * docstring: "the first task in this system that does NOT use fundus
 * photos") -- so the copy below and UploadDropzone's `hint` override both
 * say so explicitly instead of leaving every other page's fundus-photo
 * wording in place, which would be actively misleading here.
 *
 * Same chrome as /upload and /glaucoma (ScreeningWorkspaceShell + the
 * shared components/screening/ steps header, edge drawers and result action
 * bar). `useAuth` also drives ResultActionBar's save status, since
 * `analyzeCataract` (lib/cataract.ts) calls the REAL /api/cataract route
 * (Cloudinary + a CataractScreening row when logged in), not a fake.
 * /amd's threshold-advice result panel and specialist loading dialog
 * conventions are carried over here too, rather than the plain-disclaimer/
 * generic-dialog shape glaucoma still uses -- see components/cataract/
 * cataract-result-panel.tsx and cataract-analysis-dialog.tsx for why those
 * fit this model's own caveats (config/cataract/config.json's
 * "known_caveats") better. */
export function CataractScreen({ embedded = false }: { embedded?: boolean }) {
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
  // Two ways to get a File into handleFile below: pick one from disk
  // (UploadDropzone) or capture one live (CameraCapture, getUserMedia +
  // canvas -- see that component's own header comment for why this needs
  // zero changes on the inference side). Purely a web-layer choice.
  const [captureMode, setCaptureMode] = useState<"upload" | "camera">("upload");
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  // One entry per analysed eye (a face photo can give both). `result` is
  // the first one -- what the steps header / Escape / detail link key off.
  const [results, setResults] = useState<{ eye: ConfirmedCrop["eye"]; imageUrl: string; result: CataractResult }[]>([]);
  const result = results[0]?.result ?? null;
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Set once /cataract-crop-preview returns, cleared once the user either
  // confirms (-> runScreen) or retakes (-> backToCapture). Non-null is what
  // switches the page into the confirm-crop view below -- see uploadOrResult.
  const [pendingCrop, setPendingCrop] = useState<CataractCropPreview | null>(null);
  const fileRef = useRef<File | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Whichever async step last failed (crop-preview or the actual classify
  // call) -- the single CataractAnalysisDialog below is shared by both, so
  // its one onRetry needs to know which one to re-run.
  const retryRef = useRef<() => void>(() => {});

  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Second half of the confirm-before-classify flow (plans/archetechture.txt):
  // takes the crop the user just approved on CataractCropConfirm and runs
  // the actual model on it, with already_cropped=true so inference/
  // cataract_engine.py classifies it as-is instead of re-running YuNet.
  // retryRef is set by callers (handleConfirmCrop), not here -- referencing
  // this function's own name from inside its body before the `const`
  // finishes assigning is fragile (react-hooks/immutability).
  const runScreen = useCallback((crops: ConfirmedCrop[], eyeCropApplied: boolean) => {
    setError(null);
    setResults([]);
    setPhase("uploading");
    const startedAt = Date.now();
    timerRef.current = setTimeout(() => setPhase((p) => (p === "uploading" ? "processing" : p)), 500);
    (async () => {
      try {
        // One request per selected eye, in order (right eye first).
        const done: { eye: ConfirmedCrop["eye"]; imageUrl: string; result: CataractResult }[] = [];
        for (const c of crops) {
          const file = dataUriToFile(c.croppedPng, `cataract-${c.side}.png`);
          const screened = await analyzeCataract(file, { eyeCropApplied, side: c.side, eye: c.eye });
          done.push({ eye: c.eye, imageUrl: c.croppedPng, result: screened });
        }
        const remaining = MIN_LOADING_MS - (Date.now() - startedAt);
        if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
        clearTimeout(timerRef.current);
        setPendingCrop(null);
        setResults(done);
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
    })();
  }, []);

  // First half: CLIP modality gate + YuNet crop only, no classification yet
  // -- see inference/routers/screening.py's /cataract-crop-preview. Reuses the same
  // dialog's "uploading" phase since this IS a brief upload+detect step; it
  // never advances to "processing" (no fake sub-narrative needed for
  // something this quick) and closes back to idle once the crop is ready
  // for the user to review, rather than continuing on to "done". retryRef
  // is set by handleFile below, same reasoning as runScreen above.
  const runCropPreview = useCallback((file: File) => {
    setError(null);
    setPendingCrop(null);
    setPhase("uploading");
    (async () => {
      try {
        const preview = await previewCataractCrop(file);
        setPhase("idle");
        setPendingCrop(preview);
      } catch (e) {
        const message = e instanceof Error ? e.message : "Không thể xử lý ảnh, thử lại nhé.";
        setError(message);
        setPhase("error");
        notifyError(message);
      }
    })();
  }, []);

  const handleFile = useCallback(
    (file: File) => {
      fileRef.current = file;
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
      retryRef.current = () => runCropPreview(file);
      runCropPreview(file);
    },
    [runCropPreview]
  );

  const handleConfirmCrop = useCallback(
    (selected: ConfirmedCrop[]) => {
      if (!pendingCrop || selected.length === 0) return;
      // From here on, the approved crop -- not the original upload -- is
      // "the photo" for the analysis dialog.
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return selected[0].croppedPng;
      });
      const eyeCropApplied = pendingCrop.eyeCropApplied;
      retryRef.current = () => runScreen(selected, eyeCropApplied);
      runScreen(selected, eyeCropApplied);
    },
    [pendingCrop, runScreen]
  );

  const backToCapture = useCallback(() => {
    setPendingCrop(null);
    setError(null);
    setPhase("idle");
    fileRef.current = null;
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  const reset = useCallback(() => {
    setResults([]);
    setDrawerOpen(false);
    backToCapture();
  }, [backToCapture]);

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
      {result ? (
        <motion.div
          key="result"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0, x: shiftX }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="relative isolate w-full overflow-hidden rounded-[1.75rem] border border-border/70 bg-card shadow-[0_1px_2px_rgba(23,19,16,0.04),0_24px_48px_-28px_rgba(23,19,16,0.18)]"
        >
          <div className={cn("grid grid-cols-1", results.length > 1 && "divide-y divide-border/60 lg:grid-cols-2 lg:divide-x lg:divide-y-0")}>
            {results.map((r) => (
              <div key={r.imageUrl} className="flex flex-col">
                {(results.length > 1 || r.eye !== "unknown") && (
                  <p className="pt-6 text-center font-condensed text-xs uppercase tracking-[0.3em] text-teal-deep">
                    {r.eye === "right" ? "Mắt phải" : r.eye === "left" ? "Mắt trái" : "Mắt chưa xác định"}
                  </p>
                )}
                <CataractResultPanel
                  imageUrl={r.imageUrl}
                  imageAlt="Vùng mắt đã phân tích"
                  result={r.result}
                  onReset={reset}
                  showReset={false}
                />
              </div>
            ))}
          </div>
          <ResultActionBar
            loggedIn={!!user}
            onReset={reset}
            detailHref={result?.id ? `/patient/cataract/${result.id}` : null}
          />
        </motion.div>
      ) : pendingCrop ? (
        <motion.div
          key="confirm-crop"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0, x: shiftX }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className={cn(
            "relative w-full overflow-hidden rounded-[2rem] border border-border/60 bg-linear-to-br from-secondary/70 via-background to-background sm:rounded-[2.75rem]",
            pendingCrop.crops.length > 1 ? "max-w-2xl" : "max-w-lg"
          )}
        >
          <CataractCropConfirm
            crops={pendingCrop.crops}
            eyeCropApplied={pendingCrop.eyeCropApplied}
            onConfirm={handleConfirmCrop}
            onRetake={backToCapture}
          />
        </motion.div>
      ) : (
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
            style={{ background: "radial-gradient(circle, var(--color-sev-1) 0%, transparent 70%)" }}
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
                Trước khi chụp
              </motion.p>
              <motion.h2
                variants={fadeUp}
                transition={{ duration: 0.6 }}
                className="text-2xl leading-tight font-semibold tracking-tight text-balance text-foreground sm:text-[2rem]"
              >
                Chụp cận mắt bằng camera thường
              </motion.h2>
              <motion.p
                variants={fadeUp}
                transition={{ duration: 0.6 }}
                className="mt-3 max-w-md text-base leading-relaxed text-muted-foreground"
              >
                Khác các sàng lọc còn lại, ở đây <strong className="text-foreground">không cần ảnh đáy mắt</strong> — điện
                thoại là đủ. Kiểm tra nhanh 3 điểm sau:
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

            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="flex min-w-0 flex-col items-center gap-6"
            >
              <div className="flex gap-1 rounded-full border border-border bg-secondary p-1">
                {(
                  [
                    ["upload", "Tải ảnh lên"],
                    ["camera", "Dùng camera"],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={phase !== "idle"}
                    onClick={() => setCaptureMode(mode)}
                    className={cn(
                      "rounded-full px-4 py-1.5 font-condensed text-[11px] uppercase tracking-[0.2em] transition-colors disabled:cursor-not-allowed",
                      captureMode === mode
                        ? "bg-card text-gold-deep shadow-bubble"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {captureMode === "upload" ? (
                <UploadDropzone onFile={handleFile} disabled={phase !== "idle"} hint={DROPZONE_HINT} />
              ) : (
                <CameraCapture onCapture={handleFile} disabled={phase !== "idle"} />
              )}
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
      )}
    </AnimatePresence>
  );

  // 0 = capturing, 1 = confirming the eye crop, 2 = AI classifying, 3 = result.
  // The crop-preview request itself also uses the "uploading" phase, but
  // with no pendingCrop yet -- still step 0 (finding the eye, not analysing).
  const step = result ? 3 : pendingCrop ? (phase === "idle" || phase === "error" ? 1 : 2) : 0;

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
          <OtherServicesContent current="cataract" forPatient={embedded} />
        </EdgeDrawer>
      ) : (
        <EdgeDrawer key="guide" open={drawerOpen} onOpenChange={setDrawerOpen} label="Chú thích">
          <DrawerList first title="Kết quả gồm" items={RESULT_ITEMS} />
          <DrawerScale title="Các mức khuyến nghị" rows={TIER_ROWS} />
        </EdgeDrawer>
      )}
      <CataractAnalysisDialog
        phase={phase}
        error={error}
        previewUrl={previewUrl}
        onRetry={() => retryRef.current()}
        onChooseAnother={backToCapture}
      />
    </ScreeningWorkspaceShell>
  );
}
