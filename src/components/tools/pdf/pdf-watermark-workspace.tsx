"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useState,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import { EncryptedPdfError, stampPdfBuffer } from "@/lib/doc-engine/pdf-core";
import {
  renderPdfThumbnails,
  renderWatermarkOverlayPng,
  type PdfThumbnail,
} from "@/lib/doc-engine/pdf-render";
import {
  DEFAULT_PDF_WATERMARK_CONFIG,
  type PdfPageNumberFormat,
  type PdfPageNumberPosition,
  type PdfWatermarkConfig,
} from "@/lib/doc-engine/types";
import type { WorkspaceExportHandle } from "@/lib/image-engine/types";
import { cn } from "@/lib/utils/cn";

interface PdfWatermarkWorkspaceProps {
  file: File;
  onExportingChange?: (exporting: boolean) => void;
  onNotify?: (message: string, tone?: "default" | "success" | "error") => void;
}

export const PdfWatermarkWorkspace = forwardRef<
  WorkspaceExportHandle,
  PdfWatermarkWorkspaceProps
>(function PdfWatermarkWorkspace({ file, onExportingChange, onNotify }, ref) {
  const { t } = useLocale();
  const { registerExport } = useStudioSession();
  const [config, setConfig] = useState<PdfWatermarkConfig>({
    ...DEFAULT_PDF_WATERMARK_CONFIG,
  });
  const [thumbs, setThumbs] = useState<PdfThumbnail[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setCurrentPage(0);
    renderPdfThumbnails(file, 520, undefined, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setThumbs(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [file]);

  const handleApply = useCallback(async () => {
    setIsExporting(true);
    onExportingChange?.(true);
    try {
      const bytes = await stampPdfBuffer(await file.arrayBuffer(), {
        getWatermarkPngBytes: config.enabled
          ? (w, h) => renderWatermarkOverlayPng(w * 2, h * 2, config)
          : undefined,
        watermarkOpacity: 1, // opacity already baked into canvas PNG
        pageNumbers: config.pageNumbers,
        pageNumberPosition: config.pageNumberPosition,
        pageNumberFormat: config.pageNumberFormat,
      });

      const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${file.name.replace(/\.pdf$/i, "")}-stamped.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify?.(t.toast.downloaded, "success");
    } catch (err) {
      onNotify?.(
        err instanceof EncryptedPdfError ? t.docs.encryptedPdfError : t.common.exportFailed,
        "error"
      );
    } finally {
      setIsExporting(false);
      onExportingChange?.(false);
    }
  }, [config, file, onExportingChange, onNotify, t.toast.downloaded, t.docs.encryptedPdfError, t.common.exportFailed]);

  useImperativeHandle(
    ref,
    () => ({
      triggerExport: () => void handleApply(),
    }),
    [handleApply]
  );

  useEffect(() => {
    registerExport(() => void handleApply());
    return () => registerExport(null);
  }, [handleApply, registerExport]);

  const activeThumb = thumbs[currentPage];
  const sampleLabel =
    config.pageNumberFormat === "of"
      ? `Page ${currentPage + 1} of ${thumbs.length || 1}`
      : config.pageNumberFormat === "plain"
        ? String(currentPage + 1)
        : `${currentPage + 1} / ${thumbs.length || 1}`;

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section className="studio-dot-grid flex flex-1 flex-col items-center justify-center overflow-auto p-4 sm:p-6">
        {loading ? (
          <Loader2 className="h-6 w-6 animate-spin text-zinc-500" />
        ) : activeThumb ? (
          <>
            <div className="relative overflow-hidden rounded-lg bg-white shadow-2xl ring-1 ring-black/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeThumb.dataUrl}
                alt={`Preview page ${currentPage + 1}`}
                className="block max-h-[calc(100vh-14rem)] w-auto max-w-full"
              />

              {/* Live watermark overlay preview */}
              {config.enabled && config.text.trim() && (
                <div className="pointer-events-none absolute inset-0 overflow-hidden">
                  {config.tiled ? (
                    <div className="grid h-[140%] w-[140%] -translate-x-[15%] -translate-y-[15%] grid-cols-3 place-items-center">
                      {Array.from({ length: 12 }).map((_, idx) => (
                        <span
                          key={idx}
                          style={{
                            color: config.color,
                            opacity: config.opacity,
                            transform: `rotate(${config.angle}deg)`,
                            fontSize: `${Math.max(12, Math.round(config.fontSize * 0.45))}px`,
                          }}
                          className="font-bold whitespace-nowrap select-none"
                        >
                          {config.text}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <span
                        style={{
                          color: config.color,
                          opacity: config.opacity,
                          transform: `rotate(${config.angle}deg)`,
                          fontSize: `${Math.max(14, Math.round(config.fontSize * 0.6))}px`,
                        }}
                        className="font-bold whitespace-nowrap select-none"
                      >
                        {config.text}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Live page number preview */}
              {config.pageNumbers && (
                <span
                  className={cn(
                    "pointer-events-none absolute font-mono text-[11px] font-medium text-zinc-700",
                    config.pageNumberPosition === "bottom-center" &&
                      "bottom-3 left-1/2 -translate-x-1/2",
                    config.pageNumberPosition === "bottom-left" && "bottom-3 left-4",
                    config.pageNumberPosition === "bottom-right" && "right-4 bottom-3",
                    config.pageNumberPosition === "top-right" && "top-3 right-4"
                  )}
                >
                  {sampleLabel}
                </span>
              )}
            </div>

            {thumbs.length > 1 && (
              <div className="mt-4 flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <button
                  type="button"
                  disabled={currentPage === 0}
                  onClick={() => setCurrentPage((p) => p - 1)}
                  className="disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="font-mono tabular-nums">
                  {currentPage + 1} / {thumbs.length}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= thumbs.length - 1}
                  onClick={() => setCurrentPage((p) => p + 1)}
                  className="disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        ) : null}
      </section>

      <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[340px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <section className="space-y-3">
            <label className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t.docs.watermarkTitle}
              </span>
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig((p) => ({ ...p, enabled: e.target.checked }))}
                className="h-4 w-4 accent-orange-500"
              />
            </label>

            {config.enabled && (
              <>
                <input
                  type="text"
                  value={config.text}
                  onChange={(e) => setConfig((p) => ({ ...p, text: e.target.value }))}
                  placeholder={t.docs.watermarkText}
                  className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-sm outline-none focus:border-orange-500 dark:border-zinc-800 dark:bg-zinc-900"
                />
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500">{t.docs.watermarkColor}</span>
                  <input
                    type="color"
                    value={config.color}
                    onChange={(e) => setConfig((p) => ({ ...p, color: e.target.value }))}
                    className="h-7 w-10 cursor-pointer rounded border border-zinc-300 bg-transparent p-0 dark:border-zinc-700"
                  />
                </div>
                <SliderRow
                  label={t.docs.watermarkSize}
                  value={config.fontSize}
                  min={16}
                  max={96}
                  unit="pt"
                  onChange={(v) => setConfig((p) => ({ ...p, fontSize: v }))}
                />
                <SliderRow
                  label={t.docs.watermarkOpacity}
                  value={Math.round(config.opacity * 100)}
                  min={5}
                  max={90}
                  unit="%"
                  onChange={(v) => setConfig((p) => ({ ...p, opacity: v / 100 }))}
                />
                <SliderRow
                  label={t.docs.watermarkAngle}
                  value={config.angle}
                  min={-60}
                  max={60}
                  unit="°"
                  onChange={(v) => setConfig((p) => ({ ...p, angle: v }))}
                />
                <label className="flex items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                  <span>{t.docs.watermarkTiled}</span>
                  <input
                    type="checkbox"
                    checked={config.tiled}
                    onChange={(e) => setConfig((p) => ({ ...p, tiled: e.target.checked }))}
                    className="h-4 w-4 accent-orange-500"
                  />
                </label>
              </>
            )}
          </section>

          <section className="space-y-3 border-t border-zinc-200/80 pt-4 dark:border-zinc-800/80">
            <label className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {t.docs.pageNumbersTitle}
              </span>
              <input
                type="checkbox"
                checked={config.pageNumbers}
                onChange={(e) => setConfig((p) => ({ ...p, pageNumbers: e.target.checked }))}
                className="h-4 w-4 accent-orange-500"
              />
            </label>

            {config.pageNumbers && (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: "bottom-center", label: "Bottom Center" },
                      { id: "bottom-right", label: "Bottom Right" },
                      { id: "bottom-left", label: "Bottom Left" },
                      { id: "top-right", label: "Top Right" },
                    ] as Array<{ id: PdfPageNumberPosition; label: string }>
                  ).map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() =>
                        setConfig((p) => ({ ...p, pageNumberPosition: pos.id }))
                      }
                      className={cn(
                        "rounded-lg border py-1.5 text-[11px] font-medium",
                        config.pageNumberPosition === pos.id
                          ? "border-orange-500 bg-orange-500/15 text-orange-700 dark:text-orange-300"
                          : "border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                      )}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                  {(
                    [
                      { id: "slash", label: "1 / 5" },
                      { id: "of", label: "Page 1" },
                      { id: "plain", label: "1" },
                    ] as Array<{ id: PdfPageNumberFormat; label: string }>
                  ).map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setConfig((p) => ({ ...p, pageNumberFormat: fmt.id }))}
                      className={cn(
                        "rounded-lg py-1 text-[11px] font-semibold",
                        config.pageNumberFormat === fmt.id
                          ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-500"
                      )}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>

        <div className="shrink-0 border-t border-zinc-200/90 bg-zinc-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/80">
          <button
            type="button"
            disabled={isExporting || (!config.enabled && !config.pageNumbers)}
            onClick={() => void handleApply()}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{t.docs.applyStampBtn}</span>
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
        <span className="text-zinc-500">{label}</span>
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
