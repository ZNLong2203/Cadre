"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eraser,
  Loader2,
  Pipette,
  RotateCcw,
  Sparkles,
  Undo2,
  Upload,
  WandSparkles,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import { BeforeAfterSlider } from "@/components/studio/before-after-slider";
import {
  GRADIENT_BACKDROPS,
  SOLID_BACKDROPS,
  composeBackdropCanvas,
  hexToRgb,
  renderSmartKeyCutoutCanvas,
  rgbToHex,
  runAiBackgroundRemoval,
  sampleCornerColor,
  type AiBgModel,
  type BackdropType,
} from "@/lib/image-engine/remove-bg";
import {
  canvasToBlob,
  copyCanvasAsPngToClipboard,
  loadImageElement,
} from "@/lib/image-engine/transform";
import type {
  LoadedImage,
  OutputFormat,
  WorkspaceExportHandle,
} from "@/lib/image-engine/types";
import { cn } from "@/lib/utils/cn";
import { buildOutputFilename } from "@/lib/utils/format";

interface RemoveBgWorkspaceProps {
  image: LoadedImage;
  onUseInStudio: (blob: Blob, filename: string) => Promise<void>;
  onExportingChange?: (exporting: boolean) => void;
  onNotify?: (message: string, tone?: "default" | "success" | "error") => void;
}

export const RemoveBgWorkspace = forwardRef<
  WorkspaceExportHandle,
  RemoveBgWorkspaceProps
>(function RemoveBgWorkspace(
  { image, onUseInStudio, onExportingChange, onNotify },
  ref
) {
  const { t } = useLocale();
  const { registerExport } = useStudioSession();
  const [htmlImage, setHtmlImage] = useState<HTMLImageElement | null>(null);
  const [mode, setMode] = useState<"ai" | "smart-key">("ai");

  // AI mode state
  const [aiModel, setAiModel] = useState<AiBgModel>("isnet_quint8");
  const [aiRunning, setAiRunning] = useState(false);
  const [hasAiCutout, setHasAiCutout] = useState(false);
  const [aiProgress, setAiProgress] = useState({ stage: "", percent: 0 });
  const [aiError, setAiError] = useState<string | null>(null);

  // Smart color key state
  const [keyColorHex, setKeyColorHex] = useState("#1e1b4b");
  const [tolerance, setTolerance] = useState(32);
  const [feather, setFeather] = useState(14);
  const [contiguous, setContiguous] = useState(true);
  const [pickingColor, setPickingColor] = useState(false);

  // Backdrop state
  const [backdropType, setBackdropType] = useState<BackdropType>("transparent");
  const [solidColor, setSolidColor] = useState("#ffffff");
  const [gradientId, setGradientId] = useState(GRADIENT_BACKDROPS[0].id);
  const [backdropImg, setBackdropImg] = useState<HTMLImageElement | null>(null);
  const [dropShadow, setDropShadow] = useState(false);

  // Refine brush state
  const [brushMode, setBrushMode] = useState<"off" | "erase" | "restore">("off");
  const [brushSize, setBrushSize] = useState(32);
  const [canUndoBrush, setCanUndoBrush] = useState(false);

  // Export state
  const [format, setFormat] = useState<OutputFormat>("image/png");
  const [copyFeedback, setCopyFeedback] = useState<"idle" | "copied" | "error">("idle");
  const [resultPreviewUrl, setResultPreviewUrl] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Offscreen canvases for cutout mask + original pixels
  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cutoutCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseCutoutRef = useRef<HTMLCanvasElement | null>(null);
  const brushHistoryRef = useRef<ImageData[]>([]);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPaintingRef = useRef(false);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const prevPreviewUrlRef = useRef<string | null>(null);

  const refreshCompositePreview = useCallback(() => {
    const cutout = cutoutCanvasRef.current;
    if (!cutout) return;
    const composed = composeBackdropCanvas(cutout, {
      type: backdropType,
      solidColor,
      gradientId,
      backdropImage: backdropImg,
      dropShadow,
    });

    const display = displayCanvasRef.current;
    if (display) {
      display.width = composed.width;
      display.height = composed.height;
      const dCtx = display.getContext("2d");
      if (dCtx) {
        dCtx.clearRect(0, 0, composed.width, composed.height);
        dCtx.drawImage(composed, 0, 0);
      }
    }

    composed.toBlob((blob) => {
      if (!blob) return;
      const nextUrl = URL.createObjectURL(blob);
      if (prevPreviewUrlRef.current) URL.revokeObjectURL(prevPreviewUrlRef.current);
      prevPreviewUrlRef.current = nextUrl;
      setResultPreviewUrl(nextUrl);
    }, "image/png");
  }, [backdropType, solidColor, gradientId, backdropImg, dropShadow]);

  // Revoke preview URL on unmount
  useEffect(() => {
    return () => {
      if (prevPreviewUrlRef.current) URL.revokeObjectURL(prevPreviewUrlRef.current);
    };
  }, []);

  // Load source image & auto-sample background corner color
  useEffect(() => {
    let cancelled = false;
    setHtmlImage(null);
    setAiError(null);
    setHasAiCutout(false);
    brushHistoryRef.current = [];
    setCanUndoBrush(false);

    loadImageElement(image.objectUrl).then((el) => {
      if (cancelled) return;
      setHtmlImage(el);
      const orig = document.createElement("canvas");
      orig.width = el.naturalWidth || el.width;
      orig.height = el.naturalHeight || el.height;
      const oCtx = orig.getContext("2d");
      if (oCtx) oCtx.drawImage(el, 0, 0);
      origCanvasRef.current = orig;

      const sampled = sampleCornerColor(el);
      setKeyColorHex(rgbToHex(sampled));
    });

    return () => {
      cancelled = true;
    };
  }, [image.id, image.objectUrl]);

  // Re-run instant smart color key when settings change in smart-key mode
  useEffect(() => {
    if (!htmlImage || mode !== "smart-key") return;
    const timer = window.setTimeout(() => {
      const cutout = renderSmartKeyCutoutCanvas(
        htmlImage,
        hexToRgb(keyColorHex),
        tolerance,
        feather,
        contiguous
      );
      cutoutCanvasRef.current = cutout;
      const clone = document.createElement("canvas");
      clone.width = cutout.width;
      clone.height = cutout.height;
      clone.getContext("2d")?.drawImage(cutout, 0, 0);
      baseCutoutRef.current = clone;
      brushHistoryRef.current = [];
      setCanUndoBrush(false);
      refreshCompositePreview();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [htmlImage, mode, keyColorHex, tolerance, feather, contiguous, refreshCompositePreview]);

  // Update preview whenever backdrop settings change
  useEffect(() => {
    if (cutoutCanvasRef.current) {
      refreshCompositePreview();
    }
  }, [refreshCompositePreview]);

  const handleRunAi = async () => {
    if (!htmlImage) return;
    setAiRunning(true);
    setAiError(null);
    setAiProgress({ stage: "Initializing AI", percent: 5 });
    try {
      const outBlob = await runAiBackgroundRemoval(image.file, aiModel, (info) => {
        setAiProgress(info);
      });
      const outUrl = URL.createObjectURL(outBlob);
      const outImg = await loadImageElement(outUrl);
      URL.revokeObjectURL(outUrl);

      const cutout = document.createElement("canvas");
      cutout.width = outImg.naturalWidth || outImg.width;
      cutout.height = outImg.naturalHeight || outImg.height;
      cutout.getContext("2d")?.drawImage(outImg, 0, 0);
      cutoutCanvasRef.current = cutout;

      const clone = document.createElement("canvas");
      clone.width = cutout.width;
      clone.height = cutout.height;
      clone.getContext("2d")?.drawImage(cutout, 0, 0);
      baseCutoutRef.current = clone;
      brushHistoryRef.current = [];
      setCanUndoBrush(false);
      setHasAiCutout(true);

      refreshCompositePreview();
      onNotify?.(t.toast.aiDone, "success");
    } catch {
      setAiError(t.removeBg.aiFailed);
    } finally {
      setAiRunning(false);
    }
  };

  const handleEyedropperClick = (e: ReactMouseEvent<HTMLCanvasElement>) => {
    if (!pickingColor || !origCanvasRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * origCanvasRef.current.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * origCanvasRef.current.height);
    const ctx = origCanvasRef.current.getContext("2d");
    if (!ctx) return;
    const pixel = ctx.getImageData(
      Math.max(0, Math.min(origCanvasRef.current.width - 1, x)),
      Math.max(0, Math.min(origCanvasRef.current.height - 1, y)),
      1,
      1
    ).data;
    setKeyColorHex(rgbToHex([pixel[0], pixel[1], pixel[2]]));
    setPickingColor(false);
    setMode("smart-key");
  };

  const applyBrushAt = (clientX: number, clientY: number) => {
    const display = displayCanvasRef.current;
    const cutout = cutoutCanvasRef.current;
    const orig = origCanvasRef.current;
    if (!display || !cutout || !orig) return;

    const rect = display.getBoundingClientRect();
    const scaleX = cutout.width / rect.width;
    const scaleY = cutout.height / rect.height;
    const cx = (clientX - rect.left) * scaleX;
    const cy = (clientY - rect.top) * scaleY;
    const radius = Math.max(4, brushSize * scaleX);

    const ctx = cutout.getContext("2d");
    if (!ctx) return;

    if (brushMode === "erase") {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (brushMode === "restore") {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(orig, 0, 0, cutout.width, cutout.height);
      ctx.restore();
    }

    // Fast live redraw directly to display canvas
    const composed = composeBackdropCanvas(cutout, {
      type: backdropType,
      solidColor,
      gradientId,
      backdropImage: backdropImg,
      dropShadow,
    });
    const dCtx = display.getContext("2d");
    if (dCtx) {
      dCtx.clearRect(0, 0, display.width, display.height);
      dCtx.drawImage(composed, 0, 0);
    }
  };

  const handleBrushDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (brushMode === "off" || pickingColor) return;
    const cutout = cutoutCanvasRef.current;
    if (!cutout) return;
    const ctx = cutout.getContext("2d");
    if (ctx) {
      const maxHistory = cutout.width * cutout.height > 4_000_000 ? 6 : 12;
      const snap = ctx.getImageData(0, 0, cutout.width, cutout.height);
      brushHistoryRef.current = [...brushHistoryRef.current.slice(-(maxHistory - 1)), snap];
      setCanUndoBrush(true);
    }
    isPaintingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    applyBrushAt(e.clientX, e.clientY);
  };

  const handleBrushMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isPaintingRef.current) return;
    applyBrushAt(e.clientX, e.clientY);
  };

  const handleBrushUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isPaintingRef.current) return;
    isPaintingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    refreshCompositePreview();
  };

  const handleUndoBrush = () => {
    const cutout = cutoutCanvasRef.current;
    if (!cutout || brushHistoryRef.current.length === 0) return;
    const prev = brushHistoryRef.current.pop();
    if (prev) {
      cutout.getContext("2d")?.putImageData(prev, 0, 0);
      setCanUndoBrush(brushHistoryRef.current.length > 0);
      refreshCompositePreview();
    }
  };

  const handleResetMask = () => {
    const base = baseCutoutRef.current;
    const cutout = cutoutCanvasRef.current;
    if (!base || !cutout) return;
    const ctx = cutout.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, cutout.width, cutout.height);
      ctx.drawImage(base, 0, 0);
      brushHistoryRef.current = [];
      setCanUndoBrush(false);
      refreshCompositePreview();
    }
  };

  const handleBackdropUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    try {
      const bg = await loadImageElement(url);
      setBackdropImg(bg);
      setBackdropType("image");
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const buildExportCanvas = useCallback((): HTMLCanvasElement | null => {
    const cutout = cutoutCanvasRef.current;
    if (!cutout) return null;
    const composed = composeBackdropCanvas(cutout, {
      type: backdropType,
      solidColor,
      gradientId,
      backdropImage: backdropImg,
      dropShadow,
    });
    if (format === "image/jpeg") {
      const flat = document.createElement("canvas");
      flat.width = composed.width;
      flat.height = composed.height;
      const fCtx = flat.getContext("2d");
      if (fCtx) {
        fCtx.fillStyle = "#ffffff";
        fCtx.fillRect(0, 0, flat.width, flat.height);
        fCtx.drawImage(composed, 0, 0);
      }
      return flat;
    }
    return composed;
  }, [backdropType, solidColor, gradientId, backdropImg, dropShadow, format]);

  const handleDownload = useCallback(async () => {
    const canvas = buildExportCanvas();
    if (!canvas) return;
    setIsExporting(true);
    onExportingChange?.(true);
    try {
      const blob = await canvasToBlob(canvas, format, format === "image/png" ? undefined : 0.92);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = buildOutputFilename(image.name, canvas.width, canvas.height, format);
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify?.(t.toast.downloaded, "success");
    } finally {
      setIsExporting(false);
      onExportingChange?.(false);
    }
  }, [buildExportCanvas, format, image.name, onExportingChange, onNotify, t.toast.downloaded]);

  const handleCopy = async () => {
    const canvas = buildExportCanvas();
    if (!canvas) return;
    try {
      await copyCanvasAsPngToClipboard(canvas);
      setCopyFeedback("copied");
      onNotify?.(t.toast.copied, "success");
      window.setTimeout(() => setCopyFeedback("idle"), 2000);
    } catch {
      setCopyFeedback("error");
      onNotify?.(t.toast.copyFailed, "error");
      window.setTimeout(() => setCopyFeedback("idle"), 2400);
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      triggerExport: () => void handleDownload(),
    }),
    [handleDownload]
  );

  useEffect(() => {
    registerExport(() => void handleDownload());
    return () => registerExport(null);
  }, [handleDownload, registerExport]);

  const showInteractiveCanvas = pickingColor || brushMode !== "off";

  // Keep display canvas synced whenever toggling into eyedropper or refine brush mode.
  // Eyedropper ALWAYS renders origCanvasRef even when no cutout exists yet.
  useEffect(() => {
    if (!showInteractiveCanvas || !displayCanvasRef.current) return;
    const display = displayCanvasRef.current;

    if (pickingColor && origCanvasRef.current) {
      display.width = origCanvasRef.current.width;
      display.height = origCanvasRef.current.height;
      const dCtx = display.getContext("2d");
      if (dCtx) {
        dCtx.clearRect(0, 0, display.width, display.height);
        dCtx.drawImage(origCanvasRef.current, 0, 0);
      }
      return;
    }

    if (cutoutCanvasRef.current) {
      const composed = composeBackdropCanvas(cutoutCanvasRef.current, {
        type: backdropType,
        solidColor,
        gradientId,
        backdropImage: backdropImg,
        dropShadow,
      });
      display.width = composed.width;
      display.height = composed.height;
      const dCtx = display.getContext("2d");
      if (dCtx) {
        dCtx.clearRect(0, 0, composed.width, composed.height);
        dCtx.drawImage(composed, 0, 0);
      }
    }
  }, [
    showInteractiveCanvas,
    pickingColor,
    backdropType,
    solidColor,
    gradientId,
    backdropImg,
    dropShadow,
  ]);

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <input
        ref={bgInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleBackdropUpload(e)}
        className="hidden"
      />

      {/* Stage */}
      <section className="studio-dot-grid relative flex min-h-[420px] flex-1 flex-col items-center justify-center overflow-hidden p-4 sm:p-6 lg:min-h-0">
        {pickingColor && (
          <div className="mb-3 rounded-full border border-orange-500/35 bg-orange-500/15 px-3.5 py-1 text-xs font-medium text-orange-700 dark:text-orange-300">
            {t.removeBg.clickToSample}
          </div>
        )}

        <div className="relative flex max-h-full max-w-full items-center justify-center">
          {showInteractiveCanvas ? (
            <canvas
              ref={displayCanvasRef}
              onClick={handleEyedropperClick}
              onPointerDown={handleBrushDown}
              onPointerMove={handleBrushMove}
              onPointerUp={handleBrushUp}
              onPointerCancel={handleBrushUp}
              style={{ touchAction: "none" }}
              className={cn(
                "studio-checkerboard max-h-[calc(100vh-12rem)] max-w-full rounded-lg shadow-2xl ring-1 ring-black/10 dark:ring-white/10",
                pickingColor && "cursor-crosshair",
                brushMode !== "off" && !pickingColor && "cursor-cell"
              )}
            />
          ) : resultPreviewUrl ? (
            <BeforeAfterSlider
              beforeSrc={image.objectUrl}
              afterSrc={resultPreviewUrl}
              beforeLabel={t.common.before}
              afterLabel={t.common.after}
              checkerboardAfter
              aspectWidth={image.width}
              aspectHeight={image.height}
            />
          ) : mode === "ai" && !hasAiCutout ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={image.objectUrl}
              alt={image.name}
              className="max-h-[calc(100vh-12rem)] max-w-full rounded-lg shadow-2xl ring-1 ring-black/10 dark:ring-white/10"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-zinc-500">
              <Loader2 className="h-7 w-7 animate-spin" />
              <span className="text-xs">{t.common.processing}</span>
            </div>
          )}

          {/* Stage CTA overlay when AI mode hasn't run yet */}
          {mode === "ai" && !hasAiCutout && !aiRunning && !showInteractiveCanvas && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4">
              <button
                type="button"
                onClick={() => void handleRunAi()}
                className="pointer-events-auto inline-flex h-11 items-center gap-2 rounded-full bg-orange-600 px-6 text-sm font-semibold text-white shadow-xl shadow-black/30 transition-transform hover:scale-105 hover:bg-orange-500"
              >
                <Sparkles className="h-4 w-4" />
                <span>{t.removeBg.runAi}</span>
              </button>
            </div>
          )}

          {/* AI progress overlay */}
          {aiRunning && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-lg bg-zinc-950/75 p-6 text-white backdrop-blur-sm">
              <Loader2 className="mb-3 h-8 w-8 animate-spin text-orange-400" />
              <p className="text-sm font-semibold">{t.removeBg.aiRunning}</p>
              <p className="mt-1 text-xs text-zinc-300">
                {aiProgress.stage} · {aiProgress.percent}%
              </p>
              <div className="mt-3 h-1.5 w-52 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-orange-500 transition-all duration-150"
                  style={{ width: `${aiProgress.percent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Right Inspector */}
      <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[356px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
        <div className="flex-1 divide-y divide-zinc-200/75 overflow-y-auto dark:divide-zinc-800/80">
          {/* Method toggle */}
          <section className="p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.removeBg.modeLabel}
            </h2>
            <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => {
                  setMode("ai");
                  setPickingColor(false);
                }}
                className={cn(
                  "rounded-lg py-1.5 text-xs font-semibold transition-all",
                  mode === "ai"
                    ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                    : "text-zinc-600 dark:text-zinc-400"
                )}
              >
                {t.removeBg.modeAi}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("smart-key");
                  setAiError(null);
                }}
                className={cn(
                  "rounded-lg py-1.5 text-xs font-semibold transition-all",
                  mode === "smart-key"
                    ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                    : "text-zinc-600 dark:text-zinc-400"
                )}
              >
                {t.removeBg.modeSmartKey}
              </button>
            </div>

            {mode === "ai" ? (
              <div className="space-y-3">
                <div>
                  <span className="mb-1.5 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {t.removeBg.aiModel}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: "isnet_quint8", label: t.removeBg.modelFast },
                        { id: "isnet_fp16", label: t.removeBg.modelQuality },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAiModel(m.id)}
                        className={cn(
                          "rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors",
                          aiModel === m.id
                            ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                            : "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={aiRunning}
                  onClick={() => void handleRunAi()}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-orange-500 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{aiRunning ? t.removeBg.aiRunning : t.removeBg.runAi}</span>
                </button>
                <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {t.removeBg.modelHint}
                </p>
                {aiError && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-800 dark:text-amber-200">
                    <div className="flex items-start gap-1.5 font-medium">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{aiError}</span>
                    </div>
                    <p className="mt-1 opacity-90">{t.removeBg.aiOfflineFallback}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {t.removeBg.keyColor}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={keyColorHex}
                      onChange={(e) => setKeyColorHex(e.target.value)}
                      className="h-7 w-7 cursor-pointer rounded border border-zinc-300 bg-transparent p-0 dark:border-zinc-700"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPickingColor((p) => !p);
                        setBrushMode("off");
                      }}
                      className={cn(
                        "inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors",
                        pickingColor
                          ? "border-orange-500 bg-orange-500/15 text-orange-700 dark:text-orange-300"
                          : "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                      )}
                    >
                      <Pipette className="h-3.5 w-3.5" />
                      <span>
                        {pickingColor
                          ? t.removeBg.eyedropperActive
                          : t.removeBg.eyedropper}
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-zinc-600 dark:text-zinc-400">
                      {t.removeBg.tolerance}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {tolerance}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={120}
                    value={tolerance}
                    onChange={(e) => setTolerance(Number(e.target.value))}
                    className="studio-slider"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-zinc-600 dark:text-zinc-400">
                      {t.removeBg.feather}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {feather}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={feather}
                    onChange={(e) => setFeather(Number(e.target.value))}
                    className="studio-slider"
                  />
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div>
                    <span className="block text-xs font-medium text-zinc-800 dark:text-zinc-200">
                      {t.removeBg.contiguous}
                    </span>
                    <span className="block text-[10.5px] text-zinc-500 dark:text-zinc-400">
                      {t.removeBg.contiguousHint}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={contiguous}
                    onChange={(e) => setContiguous(e.target.checked)}
                    className="h-4 w-4 accent-orange-500"
                  />
                </label>
              </div>
            )}
          </section>

          {/* Backdrop Replacement */}
          <section className="p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.removeBg.backdrop}
            </h2>
            <div className="mb-3 grid grid-cols-4 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
              {(
                [
                  { id: "transparent", label: t.removeBg.backdropTransparent },
                  { id: "solid", label: t.removeBg.backdropSolid },
                  { id: "gradient", label: t.removeBg.backdropGradient },
                  { id: "image", label: t.removeBg.backdropImage },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBackdropType(b.id)}
                  className={cn(
                    "truncate rounded-lg py-1.5 text-[10.5px] font-medium transition-all",
                    backdropType === b.id
                      ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                      : "text-zinc-500 dark:text-zinc-400"
                  )}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {backdropType === "solid" && (
              <div className="flex flex-wrap items-center gap-2">
                {SOLID_BACKDROPS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setSolidColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={cn(
                      "h-7 w-7 rounded-full border transition-transform hover:scale-110",
                      solidColor === hex
                        ? "border-orange-500 ring-2 ring-orange-500/35"
                        : "border-zinc-300 dark:border-zinc-700"
                    )}
                  />
                ))}
                <input
                  type="color"
                  value={solidColor}
                  onChange={(e) => setSolidColor(e.target.value)}
                  className="h-7 w-7 cursor-pointer rounded-full border border-zinc-300 bg-transparent p-0 dark:border-zinc-700"
                />
              </div>
            )}

            {backdropType === "gradient" && (
              <div className="grid grid-cols-3 gap-2">
                {GRADIENT_BACKDROPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGradientId(g.id)}
                    style={{ background: g.css }}
                    className={cn(
                      "h-9 rounded-lg border transition-transform hover:scale-[1.03]",
                      gradientId === g.id
                        ? "border-orange-500 ring-2 ring-orange-500/35"
                        : "border-black/10 dark:border-white/10"
                    )}
                    title={g.label}
                  />
                ))}
              </div>
            )}

            {backdropType === "image" && (
              <button
                type="button"
                onClick={() => bgInputRef.current?.click()}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 text-xs font-medium text-zinc-700 hover:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t.removeBg.uploadBackdrop}</span>
              </button>
            )}

            <label className="mt-3 flex cursor-pointer items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
              <span>{t.removeBg.dropShadow}</span>
              <input
                type="checkbox"
                checked={dropShadow}
                onChange={(e) => setDropShadow(e.target.checked)}
                className="h-4 w-4 accent-orange-500"
              />
            </label>
          </section>

          {/* Refine Brush */}
          <section className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Eraser className="h-3.5 w-3.5 text-zinc-500" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.removeBg.refineBrush}
                </h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!canUndoBrush}
                  onClick={handleUndoBrush}
                  title={t.removeBg.undoBrush}
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-100 disabled:opacity-35 dark:hover:bg-zinc-800"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleResetMask}
                  title={t.removeBg.resetMask}
                  className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
              {(
                [
                  { id: "off", label: t.removeBg.brushOff },
                  { id: "erase", label: t.removeBg.brushErase },
                  { id: "restore", label: t.removeBg.brushRestore },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setBrushMode(b.id);
                    setPickingColor(false);
                  }}
                  className={cn(
                    "rounded-lg py-1.5 text-xs font-medium transition-all",
                    brushMode === b.id
                      ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                      : "text-zinc-600 dark:text-zinc-400"
                  )}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {brushMode !== "off" && (
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-zinc-600 dark:text-zinc-400">
                    {t.removeBg.brushSize}
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    {brushSize}px
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={120}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="studio-slider"
                />
              </div>
            )}
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 space-y-2.5 border-t border-zinc-200/90 bg-zinc-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/80">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-950">
            {(
              [
                { value: "image/png", label: "PNG" },
                { value: "image/webp", label: "WebP" },
                { value: "image/jpeg", label: "JPEG" },
              ] as const
            ).map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setFormat(f.value)}
                className={cn(
                  "rounded-lg py-1.5 text-xs font-semibold transition-colors",
                  format === f.value
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                    : "text-zinc-600 dark:text-zinc-400"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleDownload()}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <Download className="h-4 w-4" />
              <span>{t.common.download}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              title={t.common.copy}
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors",
                copyFeedback === "copied"
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
              )}
            >
              {copyFeedback === "copied" ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={async () => {
              const canvas = buildExportCanvas();
              if (!canvas) return;
              const blob = await canvasToBlob(canvas, "image/png");
              await onUseInStudio(
                blob,
                buildOutputFilename(image.name, canvas.width, canvas.height, "image/png")
              );
            }}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <WandSparkles className="h-3.5 w-3.5" />
            <span>{t.common.useInStudio}</span>
          </button>
        </div>
      </aside>
    </main>
  );
});
