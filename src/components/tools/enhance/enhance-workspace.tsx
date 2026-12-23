"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  ArrowRight,
  Check,
  Columns2,
  Copy,
  Download,
  Loader2,
  RotateCcw,
  Sparkles,
  Square,
  WandSparkles,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import { BeforeAfterSlider } from "@/components/studio/before-after-slider";
import {
  DEFAULT_ENHANCE_SETTINGS,
  ENHANCE_PRESETS,
  computeAutoEnhanceFromHistogram,
  computeUpscaleDimensions,
  renderEnhancedCanvas,
  type EnhanceSettings,
} from "@/lib/image-engine/enhance";
import {
  canvasToBlob,
  copyCanvasAsPngToClipboard,
  detectAvifSupport,
  loadImageElement,
} from "@/lib/image-engine/transform";
import type {
  LoadedImage,
  OutputFormat,
  WorkspaceExportHandle,
} from "@/lib/image-engine/types";
import { cn } from "@/lib/utils/cn";
import { buildOutputFilename, formatBytes } from "@/lib/utils/format";

interface EnhanceWorkspaceProps {
  image: LoadedImage;
  onUseInStudio: (blob: Blob, filename: string) => Promise<void>;
  onExportingChange?: (exporting: boolean) => void;
  onNotify?: (message: string, tone?: "default" | "success" | "error") => void;
}

const UPSCALE_FACTORS: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

export const EnhanceWorkspace = forwardRef<
  WorkspaceExportHandle,
  EnhanceWorkspaceProps
>(function EnhanceWorkspace(
  { image, onUseInStudio, onExportingChange, onNotify },
  ref
) {
  const { t } = useLocale();
  const { registerExport } = useStudioSession();
  const [htmlImage, setHtmlImage] = useState<HTMLImageElement | null>(null);
  const [settings, setSettings] = useState<EnhanceSettings>({
    ...DEFAULT_ENHANCE_SETTINGS,
  });
  const [viewMode, setViewMode] = useState<"compare" | "single">("compare");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [estimatedSize, setEstimatedSize] = useState<number | null>(null);
  const [avifSupported, setAvifSupported] = useState(false);
  const [format, setFormat] = useState<OutputFormat>("image/webp");
  const [quality, setQuality] = useState(0.92);
  const [isExporting, setIsExporting] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<"idle" | "copied" | "error">("idle");

  const prevUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setAvifSupported(detectAvifSupport());
  }, []);

  useEffect(() => {
    return () => {
      if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setHtmlImage(null);
    setSettings({ ...DEFAULT_ENHANCE_SETTINGS });
    loadImageElement(image.objectUrl).then((el) => {
      if (!cancelled) setHtmlImage(el);
    });
    return () => {
      cancelled = true;
    };
  }, [image.id, image.objectUrl]);

  // Debounced preview render (capped at 1200px for smooth real-time dragging)
  useEffect(() => {
    if (!htmlImage) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const canvas = renderEnhancedCanvas(htmlImage, settings, 1200);
      canvas.toBlob(
        (blob) => {
          if (cancelled || !blob) return;
          const url = URL.createObjectURL(blob);
          if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
          prevUrlRef.current = url;
          setPreviewUrl(url);
          const fullDims = computeUpscaleDimensions(
            image.width,
            image.height,
            settings.upscaleFactor
          );
          const areaRatio =
            (fullDims.width * fullDims.height) /
            Math.max(1, canvas.width * canvas.height);
          const scaledEstimate =
            areaRatio > 1.05
              ? Math.round(
                  blob.size * Math.pow(areaRatio, format === "image/png" ? 0.92 : 0.78)
                )
              : blob.size;
          setEstimatedSize(scaledEstimate);
        },
        format,
        format === "image/png" ? undefined : quality
      );
    }, 90);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [htmlImage, image.width, image.height, settings, format, quality]);

  const handleAutoEnhance = () => {
    if (!htmlImage) return;
    const probe = document.createElement("canvas");
    const maxP = 256;
    const scale = Math.min(1, maxP / Math.max(htmlImage.naturalWidth, htmlImage.naturalHeight));
    probe.width = Math.max(1, Math.round(htmlImage.naturalWidth * scale));
    probe.height = Math.max(1, Math.round(htmlImage.naturalHeight * scale));
    const ctx = probe.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(htmlImage, 0, 0, probe.width, probe.height);
    const data = ctx.getImageData(0, 0, probe.width, probe.height).data;
    const auto = computeAutoEnhanceFromHistogram(data);
    setSettings((prev) => ({
      ...prev,
      ...auto,
      presetId: "auto",
    }));
    onNotify?.(t.toast.autoEnhanced, "success");
  };

  const outDims = computeUpscaleDimensions(
    image.width,
    image.height,
    settings.upscaleFactor
  );

  const handleDownload = useCallback(async () => {
    if (!htmlImage) return;
    setIsExporting(true);
    onExportingChange?.(true);
    try {
      const fullCanvas = renderEnhancedCanvas(htmlImage, settings);
      const blob = await canvasToBlob(
        fullCanvas,
        format,
        format === "image/png" ? undefined : quality
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = buildOutputFilename(
        image.name,
        fullCanvas.width,
        fullCanvas.height,
        format
      );
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify?.(t.toast.downloaded, "success");
    } finally {
      setIsExporting(false);
      onExportingChange?.(false);
    }
  }, [htmlImage, settings, format, quality, image.name, onExportingChange, onNotify, t.toast.downloaded]);

  const handleCopy = async () => {
    if (!htmlImage) return;
    try {
      const fullCanvas = renderEnhancedCanvas(htmlImage, settings);
      await copyCanvasAsPngToClipboard(fullCanvas);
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

  const formatButtons: Array<{ value: OutputFormat; label: string }> = [
    { value: "image/webp", label: "WebP" },
    { value: "image/png", label: "PNG" },
    { value: "image/jpeg", label: "JPEG" },
    ...(avifSupported ? [{ value: "image/avif" as OutputFormat, label: "AVIF" }] : []),
  ];

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      {/* Stage */}
      <section className="studio-dot-grid relative flex min-h-[420px] flex-1 flex-col overflow-hidden lg:min-h-0">
        <div className="flex flex-wrap items-center justify-center gap-2 px-3 pt-3">
          <div className="flex items-center gap-2 rounded-full border border-zinc-200/85 bg-white/92 px-3.5 py-1.5 text-xs shadow-md shadow-black/5 backdrop-blur-md dark:border-zinc-700/80 dark:bg-zinc-900/92">
            <span className="font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
              {image.width}×{image.height}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />
            <span className="font-mono font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
              {outDims.width}×{outDims.height}
            </span>
            {settings.upscaleFactor > 1 && (
              <span className="rounded-full bg-orange-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-orange-600 dark:text-orange-300">
                {settings.upscaleFactor}×
              </span>
            )}
            {estimatedSize !== null && (
              <>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span className="font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                  ~{formatBytes(estimatedSize)}
                </span>
              </>
            )}
          </div>

          <div className="flex rounded-full border border-zinc-200/85 bg-white/92 p-0.5 shadow-sm backdrop-blur-md dark:border-zinc-700/80 dark:bg-zinc-900/92">
            <button
              type="button"
              onClick={() => setViewMode("compare")}
              title={t.enhance.viewCompare}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full transition-colors",
                viewMode === "compare"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                  : "text-zinc-500"
              )}
            >
              <Columns2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("single")}
              title={t.enhance.viewSingle}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full transition-colors",
                viewMode === "single"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                  : "text-zinc-500"
              )}
            >
              <Square className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto p-4 sm:p-6">
          {previewUrl ? (
            viewMode === "compare" ? (
              <BeforeAfterSlider
                beforeSrc={image.objectUrl}
                afterSrc={previewUrl}
                beforeLabel={t.common.before}
                afterLabel={t.common.after}
                aspectWidth={image.width}
                aspectHeight={image.height}
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={previewUrl}
                alt="Enhanced preview"
                className="max-h-[calc(100vh-14rem)] max-w-full rounded-lg shadow-2xl ring-1 ring-black/10 dark:ring-white/10"
              />
            )
          ) : (
            <Loader2 className="h-7 w-7 animate-spin text-zinc-500" />
          )}
        </div>
      </section>

      {/* Right Inspector */}
      <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[356px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
        <div className="flex-1 divide-y divide-zinc-200/75 overflow-y-auto dark:divide-zinc-800/80">
          {/* Quick Actions */}
          <section className="flex items-center gap-2 p-4">
            <button
              type="button"
              onClick={handleAutoEnhance}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-orange-600 px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-orange-500"
            >
              <Sparkles className="h-4 w-4" />
              <span>{t.enhance.autoEnhance}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSettings({ ...DEFAULT_ENHANCE_SETTINGS });
                onNotify?.(t.toast.resetDone, "default");
              }}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.common.reset}</span>
            </button>
          </section>

          {/* Upscale */}
          <section className="p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t.enhance.upscaleTitle}
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-300">
                {outDims.width}×{outDims.height}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
              {UPSCALE_FACTORS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setSettings((prev) => ({ ...prev, upscaleFactor: f }))}
                  className={cn(
                    "rounded-lg py-1.5 font-mono text-xs font-semibold transition-all",
                    settings.upscaleFactor === f
                      ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                      : "text-zinc-600 dark:text-zinc-400"
                  )}
                >
                  {f}×
                </button>
              ))}
            </div>
            {outDims.capped && (
              <p className="mt-2 text-[10.5px] text-amber-600 dark:text-amber-400">
                {t.enhance.upscaleCapNote}
              </p>
            )}
          </section>

          {/* Color Presets */}
          <section className="p-4">
            <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.enhance.presetsTitle}
            </h2>
            <div className="grid grid-cols-4 gap-2">
              {ENHANCE_PRESETS.map((p) => {
                const active = settings.presetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        ...p.values,
                        presetId: p.id,
                      }))
                    }
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl border p-1.5 transition-all",
                      active
                        ? "border-orange-500 bg-orange-500/10 dark:border-orange-400"
                        : "border-zinc-200/80 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
                    )}
                  >
                    <span
                      className="h-7 w-full rounded-lg border border-black/10"
                      style={{ background: p.swatch }}
                    />
                    <span className="w-full truncate text-center text-[10px] font-medium text-zinc-700 dark:text-zinc-300">
                      {t.enhance.presets[p.labelKey]}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Light & Color */}
          <section className="space-y-3 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.enhance.lightColorTitle}
            </h2>
            <SliderRow
              label={t.enhance.brightness}
              value={settings.brightness}
              min={-100}
              max={100}
              onChange={(v) => setSettings((p) => ({ ...p, brightness: v, presetId: "custom" }))}
            />
            <SliderRow
              label={t.enhance.contrast}
              value={settings.contrast}
              min={-100}
              max={100}
              onChange={(v) => setSettings((p) => ({ ...p, contrast: v, presetId: "custom" }))}
            />
            <SliderRow
              label={t.enhance.saturation}
              value={settings.saturation}
              min={-100}
              max={100}
              onChange={(v) => setSettings((p) => ({ ...p, saturation: v, presetId: "custom" }))}
            />
            <SliderRow
              label={t.enhance.warmth}
              value={settings.warmth}
              min={-100}
              max={100}
              onChange={(v) => setSettings((p) => ({ ...p, warmth: v, presetId: "custom" }))}
            />
          </section>

          {/* Detail & Finish */}
          <section className="space-y-3 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.enhance.detailTitle}
            </h2>
            <SliderRow
              label={t.enhance.sharpness}
              value={settings.sharpness}
              min={0}
              max={100}
              onChange={(v) => setSettings((p) => ({ ...p, sharpness: v, presetId: "custom" }))}
            />
            <SliderRow
              label={t.enhance.denoise}
              value={settings.denoise}
              min={0}
              max={100}
              onChange={(v) => setSettings((p) => ({ ...p, denoise: v, presetId: "custom" }))}
            />
            <SliderRow
              label={t.enhance.vignette}
              value={settings.vignette}
              min={0}
              max={100}
              onChange={(v) => setSettings((p) => ({ ...p, vignette: v, presetId: "custom" }))}
            />
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 space-y-2.5 border-t border-zinc-200/90 bg-zinc-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/80">
          <div
            className={cn(
              "grid gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-950",
              formatButtons.length === 4 ? "grid-cols-4" : "grid-cols-3"
            )}
          >
            {formatButtons.map((f) => (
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

          {format !== "image/png" && (
            <div>
              <div className="mb-1 flex justify-between text-[11px]">
                <span className="text-zinc-600 dark:text-zinc-400">{t.common.quality}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {Math.round(quality * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.01}
                value={quality}
                onChange={(e) => setQuality(Number.parseFloat(e.target.value))}
                className="studio-slider"
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => void handleDownload()}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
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
              if (!htmlImage) return;
              const full = renderEnhancedCanvas(htmlImage, settings);
              // Always hand off lossless PNG across tools to prevent generational compression loss
              const blob = await canvasToBlob(full, "image/png");
              await onUseInStudio(
                blob,
                buildOutputFilename(image.name, full.width, full.height, "image/png")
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

function SliderRow({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span className="font-medium text-zinc-600 dark:text-zinc-400">{label}</span>
        <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
          {value > 0 && min < 0 ? `+${value}` : value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider"
      />
    </div>
  );
}
