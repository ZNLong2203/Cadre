"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useState,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  FileArchive,
  Loader2,
  RotateCcw,
  RotateCw,
  Trash2,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import {
  EncryptedPdfError,
  organizePdfBuffer,
  parsePageRange,
  splitPdfToSinglePages,
} from "@/lib/doc-engine/pdf-core";
import { renderPdfThumbnails } from "@/lib/doc-engine/pdf-render";
import type { PdfPageEdit } from "@/lib/doc-engine/types";
import { createBatchZipBlob } from "@/lib/image-engine/compress";
import type { WorkspaceExportHandle } from "@/lib/image-engine/types";
import { cn } from "@/lib/utils/cn";

interface PdfOrganizeWorkspaceProps {
  file: File;
  onExportingChange?: (exporting: boolean) => void;
  onNotify?: (message: string, tone?: "default" | "success" | "error") => void;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const PdfOrganizeWorkspace = forwardRef<
  WorkspaceExportHandle,
  PdfOrganizeWorkspaceProps
>(function PdfOrganizeWorkspace({ file, onExportingChange, onNotify }, ref) {
  const { t } = useLocale();
  const { registerExport } = useStudioSession();
  const [pages, setPages] = useState<PdfPageEdit[]>([]);
  const [thumbMap, setThumbMap] = useState<Map<number, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [rangeInput, setRangeInput] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    renderPdfThumbnails(file, 260, undefined, controller.signal)
      .then((thumbs) => {
        if (controller.signal.aborted) return;
        const nextMap = new Map<number, string>();
        const nextPages: PdfPageEdit[] = thumbs.map((th) => {
          nextMap.set(th.pageIndex, th.dataUrl);
          return {
            id: `p-${th.pageIndex}`,
            sourceIndex: th.pageIndex,
            rotation: 0,
            selected: false,
          };
        });
        setThumbMap(nextMap);
        setPages(nextPages);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [file]);

  const toggleSelect = (id: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, selected: !p.selected } : p))
    );
  };

  const rotatePage = (id: string, delta: -90 | 90) => {
    setPages((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const next = (((p.rotation + delta) % 360) + 360) % 360 as 0 | 90 | 180 | 270;
        return { ...p, rotation: next };
      })
    );
  };

  const movePage = (index: number, delta: -1 | 1) => {
    setPages((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const deletePage = (id: string) => {
    setPages((prev) => (prev.length <= 1 ? prev : prev.filter((p) => p.id !== id)));
  };

  const applyRangeSelection = () => {
    const indices = new Set(parsePageRange(rangeInput, pages.length));
    setPages((prev) => prev.map((p, idx) => ({ ...p, selected: indices.has(idx) })));
  };

  const baseName = file.name.replace(/\.pdf$/i, "") || "document";

  const exportSubset = useCallback(
    async (subset: PdfPageEdit[], suffix: string) => {
      if (subset.length === 0) return;
      setIsExporting(true);
      onExportingChange?.(true);
      try {
        const bytes = await organizePdfBuffer(
          await file.arrayBuffer(),
          subset.map((p) => ({ sourceIndex: p.sourceIndex, rotation: p.rotation }))
        );
        downloadBlob(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), `${baseName}-${suffix}.pdf`);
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
    },
    [
      file,
      baseName,
      onExportingChange,
      onNotify,
      t.toast.downloaded,
      t.docs.encryptedPdfError,
      t.common.exportFailed,
    ]
  );

  const handleSplitAllZip = async () => {
    setIsExporting(true);
    onExportingChange?.(true);
    try {
      const organized = await organizePdfBuffer(
        await file.arrayBuffer(),
        pages.map((p) => ({ sourceIndex: p.sourceIndex, rotation: p.rotation }))
      );
      const singles = await splitPdfToSinglePages(organized);
      const zipBlob = await createBatchZipBlob(
        singles.map((s) => ({
          filename: `${baseName}-page-${String(s.pageNumber).padStart(2, "0")}.pdf`,
          blob: new Blob([new Uint8Array(s.bytes)], { type: "application/pdf" }),
        }))
      );
      downloadBlob(zipBlob, `${baseName}-split.zip`);
      onNotify?.(t.toast.zipDownloaded, "success");
    } catch (err) {
      onNotify?.(
        err instanceof EncryptedPdfError ? t.docs.encryptedPdfError : t.common.exportFailed,
        "error"
      );
    } finally {
      setIsExporting(false);
      onExportingChange?.(false);
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      triggerExport: () => void exportSubset(pages, "organized"),
    }),
    [exportSubset, pages]
  );

  useEffect(() => {
    registerExport(() => void exportSubset(pages, "organized"));
    return () => registerExport(null);
  }, [exportSubset, pages, registerExport]);

  const selectedPages = pages.filter((p) => p.selected);

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section className="studio-dot-grid flex-1 overflow-y-auto p-4 sm:p-6">
        {loading ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-zinc-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>{t.common.processing}</span>
          </div>
        ) : (
          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {pages.map((p, idx) => {
              const thumb = thumbMap.get(p.sourceIndex);
              return (
                <div
                  key={p.id}
                  className={cn(
                    "group relative flex flex-col overflow-hidden rounded-xl border bg-white p-2 shadow-xs transition-all dark:bg-zinc-900",
                    p.selected
                      ? "border-orange-500 ring-2 ring-orange-500/25 dark:border-orange-400"
                      : "border-zinc-200/85 dark:border-zinc-800"
                  )}
                >
                  <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
                    <button
                      type="button"
                      onClick={() => toggleSelect(p.id)}
                      aria-pressed={p.selected}
                      className="flex min-w-0 items-center gap-2 rounded-md text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                    >
                      <span
                        className={cn(
                          "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border transition-colors",
                          p.selected
                            ? "border-orange-500 bg-orange-500 text-white shadow-xs"
                            : "border-zinc-300 bg-white group-hover:border-orange-400 dark:border-zinc-600 dark:bg-zinc-950"
                        )}
                      >
                        {p.selected && <Check className="h-3 w-3" strokeWidth={3} />}
                      </span>
                      <span
                        className={cn(
                          "truncate text-xs font-semibold tabular-nums",
                          p.selected
                            ? "text-orange-600 dark:text-orange-400"
                            : "text-zinc-700 dark:text-zinc-200"
                        )}
                      >
                        {t.docs.pageLabel} {idx + 1}
                      </span>
                    </button>
                    {p.rotation !== 0 && (
                      <span className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        {p.rotation}°
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleSelect(p.id)}
                    aria-pressed={p.selected}
                    aria-label={`${t.docs.pageLabel} ${idx + 1}`}
                    className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg border border-zinc-200/75 bg-zinc-100 p-1.5 transition-colors hover:border-orange-500/50 dark:border-zinc-800 dark:bg-zinc-950"
                  >
                    {thumb && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={thumb}
                        alt={`${t.docs.pageLabel} ${idx + 1}`}
                        style={{ transform: `rotate(${p.rotation}deg)` }}
                        className="max-h-full max-w-full rounded-xs object-contain transition-transform duration-150"
                      />
                    )}
                  </button>

                  <div className="mt-2 flex items-center justify-between gap-1">
                    <div className="flex gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePage(idx, -1)}
                        title={t.docs.moveLeft}
                        aria-label={t.docs.moveLeft}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pages.length - 1}
                        onClick={() => movePage(idx, 1)}
                        title={t.docs.moveRight}
                        aria-label={t.docs.moveRight}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex gap-0.5">
                      <button
                        type="button"
                        onClick={() => rotatePage(p.id, -90)}
                        title={t.docs.rotateLeft}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => rotatePage(p.id, 90)}
                        title={t.docs.rotateRight}
                        className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={pages.length <= 1}
                        onClick={() => deletePage(p.id)}
                        title={t.docs.deletePage}
                        className="rounded p-1 text-rose-500 hover:bg-rose-500/10 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[340px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
        <div className="flex-1 space-y-4 p-4">
          <div>
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.docs.organizeTitle}
            </h2>
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {file.name}
            </p>
            <p className="font-mono text-xs text-zinc-500">
              {pages.length} {t.docs.pages} · {selectedPages.length} {t.docs.selectedCount}
            </p>
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={rangeInput}
              onChange={(e) => setRangeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyRangeSelection();
              }}
              placeholder={t.docs.rangePlaceholder}
              className="h-9 flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 font-mono text-xs outline-none focus:border-orange-500 dark:border-zinc-800 dark:bg-zinc-900"
            />
            <button
              type="button"
              onClick={applyRangeSelection}
              className="h-9 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950"
            >
              {t.docs.applyRange}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setPages((p) => p.map((i) => ({ ...i, selected: true })))}
              className="rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {t.docs.selectAll}
            </button>
            <button
              type="button"
              onClick={() => setPages((p) => p.map((i) => ({ ...i, selected: false })))}
              className="rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {t.docs.clearSelection}
            </button>
            <button
              type="button"
              onClick={() =>
                setPages((p) => p.map((i, idx) => ({ ...i, selected: idx % 2 === 0 })))
              }
              className="rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {t.docs.selectOdd}
            </button>
            <button
              type="button"
              onClick={() =>
                setPages((p) => p.map((i, idx) => ({ ...i, selected: idx % 2 === 1 })))
              }
              className="rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {t.docs.selectEven}
            </button>
          </div>
        </div>

        <div className="shrink-0 space-y-2 border-t border-zinc-200/90 bg-zinc-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/80">
          <button
            type="button"
            disabled={isExporting || pages.length === 0}
            onClick={() => void exportSubset(pages, "organized")}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950"
          >
            <Download className="h-4 w-4" />
            <span>{t.docs.saveOrganized}</span>
          </button>
          <button
            type="button"
            disabled={isExporting || selectedPages.length === 0}
            onClick={() => void exportSubset(selectedPages, "extracted")}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <span>
              {t.docs.extractSelected} ({selectedPages.length})
            </span>
          </button>
          <button
            type="button"
            disabled={isExporting || pages.length === 0}
            onClick={() => void handleSplitAllZip()}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            <FileArchive className="h-3.5 w-3.5" />
            <span>{t.docs.splitAllZip}</span>
          </button>
        </div>
      </aside>
    </main>
  );
});
