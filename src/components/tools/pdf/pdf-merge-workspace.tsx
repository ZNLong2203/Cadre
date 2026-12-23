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
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  FileStack,
  Layers,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import {
  EncryptedPdfError,
  getPdfPageCount,
  mergePdfBuffers,
} from "@/lib/doc-engine/pdf-core";
import { renderPdfThumbnails } from "@/lib/doc-engine/pdf-render";
import type { WorkspaceExportHandle } from "@/lib/image-engine/types";
import { formatBytes } from "@/lib/utils/format";

interface PdfEntry {
  id: string;
  file: File;
  pageCount: number | null;
  thumbUrl: string | null;
}

interface PdfMergeWorkspaceProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  onOpenInOrganize: (file: File) => void;
  onExportingChange?: (exporting: boolean) => void;
  onNotify?: (message: string, tone?: "default" | "success" | "error") => void;
}

function downloadBytes(bytes: Uint8Array, filename: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const PdfMergeWorkspace = forwardRef<
  WorkspaceExportHandle,
  PdfMergeWorkspaceProps
>(function PdfMergeWorkspace(
  { files, onFilesChange, onOpenInOrganize, onExportingChange, onNotify },
  ref
) {
  const { t } = useLocale();
  const { registerExport } = useStudioSession();
  const [entries, setEntries] = useState<PdfEntry[]>([]);
  const [isMerging, setIsMerging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const metaCacheRef = useRef<Map<File, { pageCount: number; thumbUrl: string | null }>>(
    new Map()
  );

  useEffect(() => {
    let cancelled = false;
    const initial: PdfEntry[] = files.map((file, idx) => {
      const cached = metaCacheRef.current.get(file);
      return {
        id: `${file.name}-${file.size}-${idx}`,
        file,
        pageCount: cached?.pageCount ?? null,
        thumbUrl: cached?.thumbUrl ?? null,
      };
    });
    setEntries(initial);

    const hydrate = async () => {
      for (const file of files) {
        if (metaCacheRef.current.has(file)) continue;
        try {
          const [pageCount, thumbs] = await Promise.all([
            getPdfPageCount(await file.arrayBuffer()),
            renderPdfThumbnails(file, 200, 1).catch(() => []),
          ]);
          if (cancelled) return;
          const thumbUrl = thumbs[0]?.dataUrl ?? null;
          metaCacheRef.current.set(file, { pageCount, thumbUrl });
          setEntries((prev) =>
            prev.map((e) => (e.file === file ? { ...e, pageCount, thumbUrl } : e))
          );
        } catch {
          // Leave entry usable even if thumbnail rendering fails
        }
      }
    };
    void hydrate();

    return () => {
      cancelled = true;
    };
  }, [files]);

  const move = (index: number, delta: -1 | 1) => {
    const next = [...files];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onFilesChange(next);
  };

  const remove = (index: number) => {
    onFilesChange(files.filter((_, i) => i !== index));
  };

  const handleAddFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const added = Array.from(e.target.files ?? []).filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    e.target.value = "";
    if (added.length > 0) {
      onFilesChange([...files, ...added]);
    }
  };

  const buildMerged = useCallback(async (): Promise<Uint8Array> => {
    const buffers = await Promise.all(files.map((f) => f.arrayBuffer()));
    return mergePdfBuffers(buffers);
  }, [files]);

  const handleMergeDownload = useCallback(async () => {
    if (files.length === 0) return;
    setIsMerging(true);
    onExportingChange?.(true);
    try {
      const merged = await buildMerged();
      downloadBytes(merged, "cadre-merged.pdf");
      onNotify?.(t.toast.downloaded, "success");
    } catch (err) {
      onNotify?.(
        err instanceof EncryptedPdfError ? t.docs.encryptedPdfError : t.common.exportFailed,
        "error"
      );
    } finally {
      setIsMerging(false);
      onExportingChange?.(false);
    }
  }, [
    files.length,
    buildMerged,
    onExportingChange,
    onNotify,
    t.toast.downloaded,
    t.docs.encryptedPdfError,
    t.common.exportFailed,
  ]);

  const handleOpenInOrganize = async () => {
    if (files.length === 0) return;
    setIsMerging(true);
    try {
      const merged = await buildMerged();
      const file = new File([new Uint8Array(merged)], "cadre-merged.pdf", {
        type: "application/pdf",
      });
      onOpenInOrganize(file);
    } catch (err) {
      onNotify?.(
        err instanceof EncryptedPdfError ? t.docs.encryptedPdfError : t.common.exportFailed,
        "error"
      );
    } finally {
      setIsMerging(false);
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      triggerExport: () => void handleMergeDownload(),
    }),
    [handleMergeDownload]
  );

  useEffect(() => {
    registerExport(() => void handleMergeDownload());
    return () => registerExport(null);
  }, [handleMergeDownload, registerExport]);

  const totalPages = entries.reduce((sum, e) => sum + (e.pageCount ?? 0), 0);
  const totalBytes = entries.reduce((sum, e) => sum + e.file.size, 0);

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,application/pdf"
        onChange={handleAddFiles}
        className="hidden"
      />

      <section className="studio-dot-grid flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-4xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
              <FileStack className="h-4 w-4 text-orange-500" />
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {entries.length} PDF{entries.length === 1 ? "" : "s"}
              </span>
              {totalPages > 0 && (
                <>
                  <span>·</span>
                  <span className="font-mono tabular-nums">
                    {totalPages} {t.docs.pages}
                  </span>
                </>
              )}
              <span>·</span>
              <span className="font-mono tabular-nums">{formatBytes(totalBytes)}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={files.length < 2}
                onClick={() => onFilesChange([...files].reverse())}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                <span>{t.docs.reverseOrder}</span>
              </button>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.docs.addPdfs}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {entries.map((entry, idx) => (
              <div
                key={entry.id}
                className="flex items-center gap-3 rounded-xl border border-zinc-200/85 bg-white p-3 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 font-mono text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {idx + 1}
                </span>

                <div className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950">
                  {entry.thumbUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={entry.thumbUrl}
                      alt={entry.file.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <FileStack className="h-5 w-5 text-zinc-400" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {entry.file.name}
                  </p>
                  <p className="mt-0.5 font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                    {entry.pageCount !== null ? `${entry.pageCount} ${t.docs.pages}` : "…"} ·{" "}
                    {formatBytes(entry.file.size)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => move(idx, -1)}
                    title={t.docs.moveUp}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === entries.length - 1}
                    onClick={() => move(idx, 1)}
                    title={t.docs.moveDown}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(idx)}
                    title={t.compress.removeItem}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-rose-600 hover:bg-rose-500/10 dark:border-zinc-800 dark:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[340px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
        <div className="flex-1 p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.docs.mergeTitle}
          </h2>
          <div className="space-y-2 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Files</span>
              <span className="font-mono font-semibold">{entries.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Total Pages</span>
              <span className="font-mono font-semibold">{totalPages || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Total Size</span>
              <span className="font-mono font-semibold">{formatBytes(totalBytes)}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 text-xs font-medium text-zinc-700 hover:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{t.docs.addPdfs}</span>
          </button>
        </div>

        <div className="shrink-0 space-y-2 border-t border-zinc-200/90 bg-zinc-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/80">
          <button
            type="button"
            disabled={isMerging || files.length === 0}
            onClick={() => void handleMergeDownload()}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            {isMerging ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{isMerging ? t.docs.merging : t.docs.mergeBtn}</span>
          </button>
          <button
            type="button"
            disabled={isMerging || files.length === 0}
            onClick={() => void handleOpenInOrganize()}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{t.docs.openInOrganize}</span>
          </button>
        </div>
      </aside>
    </main>
  );
});
