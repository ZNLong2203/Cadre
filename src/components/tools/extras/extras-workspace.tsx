"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Frame,
  Loader2,
  MapPin,
  ShieldCheck,
  Stamp,
  Upload,
  WandSparkles,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import {
  extractImageMetadata,
  type ImageMetadataReport,
} from "@/lib/image-engine/exif";
import {
  DEFAULT_MOCKUP_CONFIG,
  DEFAULT_WATERMARK_CONFIG,
  MOCKUP_BACKDROPS,
  renderMockupCanvas,
  renderWatermarkCanvas,
  stripMetadataToBlob,
  type MockupChrome,
  type MockupConfig,
  type MockupRatio,
  type MockupShadow,
  type WatermarkAnchor,
  type WatermarkConfig,
} from "@/lib/image-engine/extras";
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

type ExtrasTab = "watermark" | "exif" | "mockup";

const ANCHORS: WatermarkAnchor[] = ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"];

interface ExtrasWorkspaceProps {
  image: LoadedImage;
  onUseInStudio: (blob: Blob, filename: string) => Promise<void>;
  onExportingChange?: (exporting: boolean) => void;
  onNotify?: (message: string, tone?: "default" | "success" | "error") => void;
}

export const ExtrasWorkspace = forwardRef<
  WorkspaceExportHandle,
  ExtrasWorkspaceProps
>(function ExtrasWorkspace(
  { image, onUseInStudio, onExportingChange, onNotify },
  ref
) {
  const { t } = useLocale();
  const { registerExport } = useStudioSession();
  const [subTab, setSubTab] = useState<ExtrasTab>("watermark");
  const [htmlImage, setHtmlImage] = useState<HTMLImageElement | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);

  const [wmConfig, setWmConfig] = useState<WatermarkConfig>({
    ...DEFAULT_WATERMARK_CONFIG,
  });
  const [mockupConfig, setMockupConfig] = useState<MockupConfig>({
    ...DEFAULT_MOCKUP_CONFIG,
    windowTitle: image.name,
  });

  const [metadataReport, setMetadataReport] = useState<ImageMetadataReport | null>(null);
  const [scanningExif, setScanningExif] = useState(false);
  const [strippedVerified, setStrippedVerified] = useState(false);

  const [format, setFormat] = useState<OutputFormat>("image/png");
  const [isExporting, setIsExporting] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<"idle" | "copied" | "error">("idle");

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    setHtmlImage(null);
    setMockupConfig((prev) => ({ ...prev, windowTitle: image.name }));
    setStrippedVerified(false);

    loadImageElement(image.objectUrl).then((el) => {
      if (!cancelled) setHtmlImage(el);
    });

    setScanningExif(true);
    image.file
      .arrayBuffer()
      .then((buf) => {
        if (cancelled) return;
        const report = extractImageMetadata(buf, {
          name: image.name,
          type: image.mimeType,
          size: image.size,
          width: image.width,
          height: image.height,
        });
        setMetadataReport(report);
      })
      .finally(() => {
        if (!cancelled) setScanningExif(false);
      });

    return () => {
      cancelled = true;
    };
  }, [image]);

  // Debounced preview redraw for Watermark or Mockup tabs
  useEffect(() => {
    if (!htmlImage || subTab === "exif") return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const timer = window.setTimeout(() => {
      const rendered =
        subTab === "watermark"
          ? renderWatermarkCanvas(htmlImage, wmConfig, logoImg)
          : renderMockupCanvas(htmlImage, mockupConfig);

      canvas.width = rendered.width;
      canvas.height = rendered.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, rendered.width, rendered.height);
        ctx.drawImage(rendered, 0, 0);
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [htmlImage, subTab, wmConfig, mockupConfig, logoImg]);

  const handleUploadLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    try {
      const loaded = await loadImageElement(url);
      setLogoImg(loaded);
      setWmConfig((p) => ({ ...p, type: "logo" }));
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleDownloadCurrent = useCallback(async () => {
    if (!htmlImage) return;
    setIsExporting(true);
    onExportingChange?.(true);
    try {
      let blob: Blob;
      let width = image.width;
      let height = image.height;
      let targetFormat: OutputFormat = format;

      if (subTab === "exif") {
        const nativeFormat: OutputFormat =
          image.mimeType === "image/jpeg" ||
          image.mimeType === "image/webp" ||
          image.mimeType === "image/png"
            ? image.mimeType
            : format;
        targetFormat = nativeFormat;
        blob = await stripMetadataToBlob(htmlImage, targetFormat, 0.94);
        const buf = await blob.arrayBuffer();
        const verify = extractImageMetadata(buf, {
          name: image.name,
          type: targetFormat,
          size: blob.size,
          width,
          height,
        });
        setMetadataReport(verify);
        setStrippedVerified(verify.embeddedTagCount === 0);
      } else {
        const rendered =
          subTab === "watermark"
            ? renderWatermarkCanvas(htmlImage, wmConfig, logoImg)
            : renderMockupCanvas(htmlImage, mockupConfig);
        width = rendered.width;
        height = rendered.height;
        blob = await canvasToBlob(
          rendered,
          targetFormat,
          targetFormat === "image/png" ? undefined : 0.92
        );
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = buildOutputFilename(image.name, width, height, targetFormat);
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify?.(
        subTab === "exif" ? t.toast.metadataStripped : t.toast.downloaded,
        "success"
      );
    } finally {
      setIsExporting(false);
      onExportingChange?.(false);
    }
  }, [
    htmlImage,
    subTab,
    format,
    image,
    wmConfig,
    logoImg,
    mockupConfig,
    onExportingChange,
    onNotify,
    t.toast.downloaded,
    t.toast.metadataStripped,
  ]);

  const handleCopy = async () => {
    if (!htmlImage || subTab === "exif") return;
    try {
      const rendered =
        subTab === "watermark"
          ? renderWatermarkCanvas(htmlImage, wmConfig, logoImg)
          : renderMockupCanvas(htmlImage, mockupConfig);
      await copyCanvasAsPngToClipboard(rendered);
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
      triggerExport: () => void handleDownloadCurrent(),
    }),
    [handleDownloadCurrent]
  );

  useEffect(() => {
    registerExport(() => void handleDownloadCurrent());
    return () => registerExport(null);
  }, [handleDownloadCurrent, registerExport]);

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleUploadLogo(e)}
        className="hidden"
      />

      {/* Stage */}
      <section className="studio-dot-grid relative flex min-h-[420px] flex-1 flex-col items-center justify-center overflow-auto p-4 sm:p-8 lg:min-h-0">
        {subTab === "exif" ? (
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-200/85 bg-white p-6 shadow-xl shadow-black/5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">
                  {t.extras.exif.title}
                </h2>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {t.extras.exif.subtitle}
                </p>
              </div>
              {metadataReport && (
                <span
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
                    metadataReport.hasGps
                      ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                      : metadataReport.hasSensitiveMetadata
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  )}
                >
                  {metadataReport.hasGps ? (
                    <MapPin className="h-3.5 w-3.5" />
                  ) : metadataReport.hasSensitiveMetadata ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  {metadataReport.embeddedTagCount} tags
                </span>
              )}
            </div>

            {strippedVerified && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{t.extras.exif.strippedSuccess}</span>
              </div>
            )}

            {scanningExif ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-zinc-500">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>{t.extras.exif.scanning}</span>
              </div>
            ) : metadataReport ? (
              <>
                <div
                  className={cn(
                    "mb-4 rounded-xl border px-3.5 py-2.5 text-xs",
                    metadataReport.hasSensitiveMetadata
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                  )}
                >
                  <p className="font-semibold">
                    {metadataReport.hasSensitiveMetadata
                      ? t.extras.exif.warningTitle
                      : t.extras.exif.cleanTitle}
                  </p>
                  <p className="mt-0.5 opacity-90">
                    {metadataReport.hasGps
                      ? t.extras.exif.warningGps
                      : metadataReport.hasSensitiveMetadata
                        ? t.extras.exif.warningMeta
                        : t.extras.exif.cleanDesc}
                  </p>
                </div>

                <div className="max-h-72 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-zinc-50 text-[10.5px] uppercase tracking-wider text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
                      <tr>
                        <th className="px-3.5 py-2 font-semibold">{t.extras.exif.tagColumn}</th>
                        <th className="px-3.5 py-2 font-semibold">{t.extras.exif.valueColumn}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                      {metadataReport.entries.map((entry) => (
                        <tr key={entry.key} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                          <td className="px-3.5 py-2 font-medium text-zinc-700 dark:text-zinc-300">
                            <span className="inline-flex items-center gap-1.5">
                              {entry.sensitive && (
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                              )}
                              {entry.label}
                            </span>
                          </td>
                          <td className="break-all px-3.5 py-2 font-mono text-[11.5px] text-zinc-600 dark:text-zinc-400">
                            {entry.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : null}
          </div>
        ) : (
          <canvas
            ref={previewCanvasRef}
            className="max-h-[calc(100vh-12rem)] max-w-full rounded-lg shadow-2xl shadow-black/25 ring-1 ring-black/10 dark:ring-white/10"
          />
        )}
      </section>

      {/* Right Inspector */}
      <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[356px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
        {/* Sub-tab bar */}
        <div className="shrink-0 border-b border-zinc-200/80 p-3 dark:border-zinc-800/80">
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
            {(
              [
                { id: "watermark", icon: Stamp, label: t.extras.tabs.watermark },
                { id: "exif", icon: ShieldCheck, label: t.extras.tabs.exif },
                { id: "mockup", icon: Frame, label: t.extras.tabs.mockup },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={cn(
                  "flex items-center justify-center gap-1 rounded-lg py-2 text-[11.5px] font-semibold transition-all",
                  subTab === id
                    ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                    : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Sub-tab controls */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {subTab === "watermark" && (
            <>
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.extras.watermark.typeLabel}
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                  {(["text", "logo"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setWmConfig((p) => ({ ...p, type }))}
                      className={cn(
                        "rounded-lg py-1.5 text-xs font-medium",
                        wmConfig.type === type
                          ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-600 dark:text-zinc-400"
                      )}
                    >
                      {type === "text"
                        ? t.extras.watermark.typeText
                        : t.extras.watermark.typeLogo}
                    </button>
                  ))}
                </div>
              </div>

              {wmConfig.type === "text" ? (
                <div className="space-y-3">
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      {t.extras.watermark.textLabel}
                    </span>
                    <input
                      type="text"
                      value={wmConfig.text}
                      placeholder={t.extras.watermark.textPlaceholder}
                      onChange={(e) => setWmConfig((p) => ({ ...p, text: e.target.value }))}
                      className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-zinc-600 dark:text-zinc-400">
                      {t.extras.watermark.color}
                    </span>
                    <input
                      type="color"
                      value={wmConfig.color}
                      onChange={(e) => setWmConfig((p) => ({ ...p, color: e.target.value }))}
                      className="h-7 w-10 cursor-pointer rounded border border-zinc-300 bg-transparent p-0 dark:border-zinc-700"
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 text-xs font-medium text-zinc-700 hover:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                >
                  <Upload className="h-4 w-4" />
                  <span>
                    {logoImg ? t.extras.watermark.changeLogo : t.extras.watermark.uploadLogo}
                  </span>
                </button>
              )}

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.extras.watermark.layoutLabel}
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                  {(["single", "tile"] as const).map((layout) => (
                    <button
                      key={layout}
                      type="button"
                      onClick={() => setWmConfig((p) => ({ ...p, layout }))}
                      className={cn(
                        "rounded-lg py-1.5 text-xs font-medium",
                        wmConfig.layout === layout
                          ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-600 dark:text-zinc-400"
                      )}
                    >
                      {layout === "single"
                        ? t.extras.watermark.layoutSingle
                        : t.extras.watermark.layoutTile}
                    </button>
                  ))}
                </div>
              </div>

              {wmConfig.layout === "single" ? (
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {t.extras.watermark.positionLabel}
                  </span>
                  <div className="grid w-36 grid-cols-3 gap-1.5">
                    {ANCHORS.map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => setWmConfig((p) => ({ ...p, anchor: a }))}
                        className={cn(
                          "flex h-9 items-center justify-center rounded-lg border transition-colors",
                          wmConfig.anchor === a
                            ? "border-orange-500 bg-orange-500/15"
                            : "border-zinc-200 bg-zinc-50 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900"
                        )}
                      >
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full",
                            wmConfig.anchor === a ? "bg-orange-500" : "bg-zinc-400"
                          )}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <MiniSlider
                  label={t.extras.watermark.tileGap}
                  value={wmConfig.tileGapPct}
                  min={10}
                  max={60}
                  unit="%"
                  onChange={(v) => setWmConfig((p) => ({ ...p, tileGapPct: v }))}
                />
              )}

              <MiniSlider
                label={t.extras.watermark.fontSize}
                value={wmConfig.fontSizePct}
                min={2}
                max={18}
                unit="%"
                onChange={(v) => setWmConfig((p) => ({ ...p, fontSizePct: v }))}
              />
              <MiniSlider
                label={t.extras.watermark.opacity}
                value={Math.round(wmConfig.opacity * 100)}
                min={5}
                max={100}
                unit="%"
                onChange={(v) => setWmConfig((p) => ({ ...p, opacity: v / 100 }))}
              />
              <MiniSlider
                label={t.extras.watermark.rotation}
                value={wmConfig.rotationDeg}
                min={-90}
                max={90}
                unit="°"
                onChange={(v) => setWmConfig((p) => ({ ...p, rotationDeg: v }))}
              />
              <MiniSlider
                label={t.extras.watermark.padding}
                value={wmConfig.paddingPct}
                min={0}
                max={15}
                unit="%"
                onChange={(v) => setWmConfig((p) => ({ ...p, paddingPct: v }))}
              />
            </>
          )}

          {subTab === "exif" && (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {t.extras.exif.subtitle}
              </p>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleDownloadCurrent()}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{t.extras.exif.stripAndDownload}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!htmlImage) return;
                  const cleanBlob = await stripMetadataToBlob(htmlImage, "image/png");
                  await onUseInStudio(
                    cleanBlob,
                    buildOutputFilename(image.name, image.width, image.height, "image/png")
                  );
                }}
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <WandSparkles className="h-3.5 w-3.5" />
                <span>{t.extras.exif.stripAndUse}</span>
              </button>
            </div>
          )}

          {subTab === "mockup" && (
            <>
              <div>
                <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.extras.mockup.backdrop}
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {MOCKUP_BACKDROPS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      title={b.label}
                      onClick={() => setMockupConfig((p) => ({ ...p, backdropId: b.id }))}
                      style={{ background: b.css }}
                      className={cn(
                        "h-9 rounded-lg border transition-transform hover:scale-105",
                        mockupConfig.backdropId === b.id
                          ? "border-orange-500 ring-2 ring-orange-500/35"
                          : "border-black/10 dark:border-white/10"
                      )}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.extras.mockup.aspectRatio}
                </span>
                <div className="grid grid-cols-5 gap-1">
                  {(["auto", "16:9", "4:3", "1:1", "4:5"] as MockupRatio[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setMockupConfig((p) => ({ ...p, ratio: r }))}
                      className={cn(
                        "rounded-lg border py-1.5 text-[11px] font-medium",
                        mockupConfig.ratio === r
                          ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                          : "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                      )}
                    >
                      {r === "auto" ? t.extras.mockup.ratioAuto : r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {t.extras.mockup.frameChrome}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: "none", label: t.extras.mockup.chromeNone },
                      { id: "macos-dark", label: t.extras.mockup.chromeDark },
                      { id: "macos-light", label: t.extras.mockup.chromeLight },
                      { id: "glass", label: t.extras.mockup.chromeGlass },
                    ] as Array<{ id: MockupChrome; label: string }>
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setMockupConfig((p) => ({ ...p, chrome: c.id }))}
                      className={cn(
                        "rounded-lg border py-1.5 text-xs font-medium",
                        mockupConfig.chrome === c.id
                          ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                          : "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                      )}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {(mockupConfig.chrome === "macos-dark" || mockupConfig.chrome === "macos-light") && (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {t.extras.mockup.windowTitle}
                  </span>
                  <input
                    type="text"
                    value={mockupConfig.windowTitle}
                    onChange={(e) =>
                      setMockupConfig((p) => ({ ...p, windowTitle: e.target.value }))
                    }
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </label>
              )}

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {t.extras.mockup.shadow}
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                  {(
                    [
                      { id: "none", label: t.extras.mockup.shadowNone },
                      { id: "soft", label: t.extras.mockup.shadowSoft },
                      { id: "strong", label: t.extras.mockup.shadowStrong },
                    ] as Array<{ id: MockupShadow; label: string }>
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setMockupConfig((p) => ({ ...p, shadow: s.id }))}
                      className={cn(
                        "rounded-lg py-1.5 text-xs font-medium",
                        mockupConfig.shadow === s.id
                          ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-600 dark:text-zinc-400"
                      )}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <MiniSlider
                label={t.extras.mockup.padding}
                value={mockupConfig.paddingPx}
                min={0}
                max={200}
                unit="px"
                onChange={(v) => setMockupConfig((p) => ({ ...p, paddingPx: v }))}
              />
              <MiniSlider
                label={t.extras.mockup.radius}
                value={mockupConfig.radiusPx}
                min={0}
                max={48}
                unit="px"
                onChange={(v) => setMockupConfig((p) => ({ ...p, radiusPx: v }))}
              />
            </>
          )}
        </div>

        {/* Sticky Export Footer */}
        {subTab !== "exif" && (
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
                    "rounded-lg py-1.5 text-xs font-semibold",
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
                onClick={() => void handleDownloadCurrent()}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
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
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-600"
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
                const rendered =
                  subTab === "watermark"
                    ? renderWatermarkCanvas(htmlImage, wmConfig, logoImg)
                    : renderMockupCanvas(htmlImage, mockupConfig);
                const blob = await canvasToBlob(rendered, "image/png");
                await onUseInStudio(
                  blob,
                  buildOutputFilename(image.name, rendered.width, rendered.height, "image/png")
                );
              }}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <WandSparkles className="h-3.5 w-3.5" />
              <span>{t.common.useInStudio}</span>
            </button>
          </div>
        )}
      </aside>
    </main>
  );
});

function MiniSlider({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[11px]">
        <span className="font-medium text-zinc-600 dark:text-zinc-400">{label}</span>
        <span className="font-mono font-semibold tabular-nums">
          {value}
          {unit}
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
