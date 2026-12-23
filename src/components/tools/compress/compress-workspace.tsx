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
  ArrowRight,
  Download,
  FileArchive,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  WandSparkles,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import { BeforeAfterSlider } from "@/components/studio/before-after-slider";
import {
  buildCompressedFilename,
  compressImageFile,
  computeBatchSummary,
  createBatchZipBlob,
  type CompressOptions,
} from "@/lib/image-engine/compress";
import { detectAvifSupport } from "@/lib/image-engine/transform";
import type {
  LoadedImage,
  OutputFormat,
  WorkspaceExportHandle,
} from "@/lib/image-engine/types";
import { cn } from "@/lib/utils/cn";
import { formatBytes, formatDeltaPercent } from "@/lib/utils/format";

interface QueueItem {
  id: string;
  file: File;
  name: string;
  originalUrl: string;
  originalSize: number;
  originalWidth: number;
  originalHeight: number;
  status: "pending" | "processing" | "done" | "error";
  compressedUrl: string | null;
  compressedBlob: Blob | null;
  compressedSize: number | null;
  compressedWidth: number | null;
  compressedHeight: number | null;
  usedQuality: number | null;
}

interface CompressWorkspaceProps {
  image: LoadedImage;
  initialBatchFiles?: File[];
  onUseInStudio: (blob: Blob, filename: string) => Promise<void>;
  onExportingChange?: (exporting: boolean) => void;
  onNotify?: (message: string, tone?: "default" | "success" | "error") => void;
}

const MAX_EDGE_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: null, label: "Original" },
  { value: 2560, label: "2560px" },
  { value: 1920, label: "1920px" },
  { value: 1280, label: "1280px" },
  { value: 800, label: "800px" },
];

const TARGET_KB_PRESETS = [100, 200, 500, 1024] as const;

export const CompressWorkspace = forwardRef<
  WorkspaceExportHandle,
  CompressWorkspaceProps
>(function CompressWorkspace(
  { image, initialBatchFiles, onUseInStudio, onExportingChange, onNotify },
  ref
) {
  const { t } = useLocale();
  const { registerExport } = useStudioSession();
  const [avifSupported, setAvifSupported] = useState(false);
  const [options, setOptions] = useState<CompressOptions>({
    format: "image/webp",
    mode: "quality",
    quality: 0.8,
    targetKb: 200,
    maxEdge: null,
  });
  const [targetKbDraft, setTargetKbDraft] = useState("200");
  const [targetFocused, setTargetFocused] = useState(false);

  useEffect(() => {
    if (!targetFocused) {
      setTargetKbDraft(String(options.targetKb));
    }
  }, [options.targetKb, targetFocused]);

  const [queue, setQueue] = useState<QueueItem[]>([
    {
      id: image.id,
      file: image.file,
      name: image.name,
      originalUrl: image.objectUrl,
      originalSize: image.size,
      originalWidth: image.width,
      originalHeight: image.height,
      status: "pending",
      compressedUrl: null,
      compressedBlob: null,
      compressedSize: null,
      compressedWidth: null,
      compressedHeight: null,
      usedQuality: null,
    },
  ]);
  const [activeId, setActiveId] = useState<string>(image.id);
  const [isZipping, setIsZipping] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const runCounterRef = useRef(0);
  const queueRef = useRef(queue);
  queueRef.current = queue;

  useEffect(() => {
    setAvifSupported(detectAvifSupport());
  }, []);

  // Revoke any generated blob URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of queueRef.current) {
        if (item.compressedUrl) URL.revokeObjectURL(item.compressedUrl);
        if (item.id !== image.id && item.originalUrl !== image.objectUrl) {
          URL.revokeObjectURL(item.originalUrl);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync when the main Studio image changes or multi-file batch arrives from landing
  useEffect(() => {
    let cancelled = false;

    const seedExtraBatch = async () => {
      if (!initialBatchFiles || initialBatchFiles.length <= 1) return;
      const extras = initialBatchFiles.slice(1).filter((f) => f.type.startsWith("image/"));
      if (extras.length === 0) return;

      const added: QueueItem[] = [];
      for (const file of extras) {
        const url = URL.createObjectURL(file);
        try {
          const img = new Image();
          await new Promise<void>((res, rej) => {
            img.onload = () => res();
            img.onerror = () => rej();
            img.src = url;
          });
          added.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            file,
            name: file.name,
            originalUrl: url,
            originalSize: file.size,
            originalWidth: img.naturalWidth || 1,
            originalHeight: img.naturalHeight || 1,
            status: "pending",
            compressedUrl: null,
            compressedBlob: null,
            compressedSize: null,
            compressedWidth: null,
            compressedHeight: null,
            usedQuality: null,
          });
        } catch {
          URL.revokeObjectURL(url);
        }
      }

      if (cancelled) {
        for (const item of added) URL.revokeObjectURL(item.originalUrl);
        return;
      }

      if (added.length > 0) {
        setQueue((prev) => [...prev, ...added]);
      }
    };

    setQueue((prev) => {
      if (prev.some((p) => p.id === image.id)) return prev;
      for (const item of prev) {
        if (item.compressedUrl) URL.revokeObjectURL(item.compressedUrl);
        if (item.originalUrl !== image.objectUrl) URL.revokeObjectURL(item.originalUrl);
      }
      return [
        {
          id: image.id,
          file: image.file,
          name: image.name,
          originalUrl: image.objectUrl,
          originalSize: image.size,
          originalWidth: image.width,
          originalHeight: image.height,
          status: "pending",
          compressedUrl: null,
          compressedBlob: null,
          compressedSize: null,
          compressedWidth: null,
          compressedHeight: null,
          usedQuality: null,
        },
      ];
    });
    setActiveId(image.id);
    void seedExtraBatch();

    return () => {
      cancelled = true;
    };
  }, [image, initialBatchFiles]);

  const runCompressionForItems = useCallback(
    async (items: QueueItem[], opts: CompressOptions) => {
      const runId = ++runCounterRef.current;

      setQueue((prev) =>
        prev.map((q) =>
          items.some((i) => i.id === q.id) ? { ...q, status: "processing" } : q
        )
      );

      for (const item of items) {
        if (runId !== runCounterRef.current) return;
        try {
          const result = await compressImageFile(item.file, opts);
          if (runId !== runCounterRef.current) {
            URL.revokeObjectURL(result.objectUrl);
            return;
          }
          setQueue((prev) =>
            prev.map((q) => {
              if (q.id !== item.id) return q;
              if (q.compressedUrl) URL.revokeObjectURL(q.compressedUrl);
              return {
                ...q,
                status: "done",
                compressedUrl: result.objectUrl,
                compressedBlob: result.blob,
                compressedSize: result.blob.size,
                compressedWidth: result.width,
                compressedHeight: result.height,
                usedQuality: result.usedQuality,
              };
            })
          );
        } catch {
          if (runId !== runCounterRef.current) return;
          setQueue((prev) =>
            prev.map((q) => (q.id === item.id ? { ...q, status: "error" } : q))
          );
        }
      }
    },
    []
  );

  // Debounced auto-recompression whenever options or queue length change
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runCompressionForItems(queueRef.current, options);
    }, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options, queue.length]);

  const handleAddFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) =>
      f.type.startsWith("image/")
    );
    e.target.value = "";
    if (files.length === 0) return;

    const newItems: QueueItem[] = [];
    for (const file of files) {
      const url = URL.createObjectURL(file);
      let w = 1;
      let h = 1;
      try {
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej();
          img.src = url;
        });
        w = img.naturalWidth || 1;
        h = img.naturalHeight || 1;
      } catch {
        URL.revokeObjectURL(url);
        continue;
      }
      newItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        name: file.name,
        originalUrl: url,
        originalSize: file.size,
        originalWidth: w,
        originalHeight: h,
        status: "pending",
        compressedUrl: null,
        compressedBlob: null,
        compressedSize: null,
        compressedWidth: null,
        compressedHeight: null,
        usedQuality: null,
      });
    }

    if (newItems.length > 0) {
      setQueue((prev) => [...prev, ...newItems]);
      setActiveId(newItems[0].id);
    }
  };

  const handleRemoveItem = (id: string) => {
    setQueue((prev) => {
      if (prev.length <= 1) return prev;
      const target = prev.find((p) => p.id === id);
      if (target) {
        if (target.compressedUrl) URL.revokeObjectURL(target.compressedUrl);
        if (target.id !== image.id) URL.revokeObjectURL(target.originalUrl);
      }
      const next = prev.filter((p) => p.id !== id);
      if (activeId === id && next[0]) setActiveId(next[0].id);
      return next;
    });
  };

  const activeItem = queue.find((q) => q.id === activeId) ?? queue[0];
  const summary = computeBatchSummary(
    queue.map((q) => ({
      originalSize: q.originalSize,
      compressedSize: q.compressedSize,
    }))
  );

  const downloadSingle = useCallback(
    (item: QueueItem) => {
      if (!item.compressedBlob) return;
      const filename = buildCompressedFilename(item.name, options.format);
      const url = URL.createObjectURL(item.compressedBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify?.(t.toast.downloaded, "success");
    },
    [options.format, onNotify, t.toast.downloaded]
  );

  const handleDownloadZip = useCallback(async () => {
    const ready = queue.filter((q) => q.compressedBlob);
    if (ready.length === 0) return;
    setIsZipping(true);
    onExportingChange?.(true);
    try {
      const zipBlob = await createBatchZipBlob(
        ready.map((q) => ({
          filename: buildCompressedFilename(q.name, options.format),
          blob: q.compressedBlob as Blob,
        }))
      );
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "cadre-compressed.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify?.(t.toast.zipDownloaded, "success");
    } finally {
      setIsZipping(false);
      onExportingChange?.(false);
    }
  }, [queue, options.format, onExportingChange, onNotify, t.toast.zipDownloaded]);

  useImperativeHandle(
    ref,
    () => ({
      triggerExport: () => {
        if (queue.length > 1) {
          void handleDownloadZip();
        } else if (activeItem?.compressedBlob) {
          downloadSingle(activeItem);
        }
      },
    }),
    [queue.length, handleDownloadZip, activeItem, downloadSingle]
  );

  useEffect(() => {
    registerExport(() => {
      if (queue.length > 1) {
        void handleDownloadZip();
      } else if (activeItem?.compressedBlob) {
        downloadSingle(activeItem);
      }
    });
    return () => registerExport(null);
  }, [queue.length, handleDownloadZip, activeItem, downloadSingle, registerExport]);

  const formatButtons: Array<{ value: OutputFormat; label: string }> = [
    { value: "image/webp", label: "WebP" },
    { value: "image/jpeg", label: "JPEG" },
    { value: "image/png", label: "PNG" },
    ...(avifSupported ? [{ value: "image/avif" as OutputFormat, label: "AVIF" }] : []),
  ];

  const isSmaller =
    activeItem.compressedSize !== null &&
    activeItem.compressedSize < activeItem.originalSize;

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        onChange={(e) => void handleAddFiles(e)}
        className="hidden"
      />

      {/* Left/Center stage + batch queue strip */}
      <section className="studio-dot-grid relative flex min-h-[420px] flex-1 flex-col overflow-hidden lg:min-h-0">
        {/* Top floating metrics bar */}
        <div className="pointer-events-none flex justify-center px-3 pt-3">
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-full border border-zinc-200/85 bg-white/92 px-3.5 py-1.5 text-xs shadow-md shadow-black/5 backdrop-blur-md dark:border-zinc-700/80 dark:bg-zinc-900/92">
            <span className="font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
              {formatBytes(activeItem.originalSize)}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />
            {activeItem.status === "processing" ? (
              <span className="inline-flex items-center gap-1.5 text-zinc-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t.common.processing}
              </span>
            ) : activeItem.compressedSize !== null ? (
              <span className="flex items-center gap-1.5">
                <span className="font-mono font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                  {formatBytes(activeItem.compressedSize)}
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums",
                    isSmaller
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  )}
                >
                  {formatDeltaPercent(activeItem.originalSize, activeItem.compressedSize)}
                </span>
                {activeItem.usedQuality !== null && options.format !== "image/png" && (
                  <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    Q{Math.round(activeItem.usedQuality * 100)}
                  </span>
                )}
              </span>
            ) : null}
          </div>
        </div>

        {/* Comparison preview */}
        <div className="flex flex-1 items-center justify-center overflow-auto p-4 sm:p-6">
          {activeItem.compressedUrl ? (
            <BeforeAfterSlider
              beforeSrc={activeItem.originalUrl}
              afterSrc={activeItem.compressedUrl}
              beforeLabel={`${t.common.original} (${formatBytes(activeItem.originalSize)})`}
              afterLabel={`${t.common.result} (${formatBytes(activeItem.compressedSize ?? 0)})`}
              aspectWidth={activeItem.originalWidth}
              aspectHeight={activeItem.originalHeight}
              checkerboardAfter={options.format === "image/png" || options.format === "image/webp"}
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-zinc-500">
              <Loader2 className="h-7 w-7 animate-spin" />
              <span className="text-xs">{t.common.processing}</span>
            </div>
          )}
        </div>

        {/* Batch queue strip */}
        <div className="shrink-0 border-t border-zinc-200/80 bg-white/92 px-3 py-2.5 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/92">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                {t.compress.batchQueue} ({queue.length})
              </span>
              {summary.completedCount > 0 && (
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  {t.compress.totalSaved}:{" "}
                  {summary.savedBytes >= 0 ? "-" : "+"}
                  {formatBytes(Math.abs(summary.savedBytes))} ({summary.savedPercent}%)
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.compress.addImages}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {queue.map((item) => {
              const selected = item.id === activeItem.id;
              const delta =
                item.compressedSize !== null
                  ? formatDeltaPercent(item.originalSize, item.compressedSize)
                  : null;
              return (
                <div
                  key={item.id}
                  onClick={() => setActiveId(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setActiveId(item.id);
                  }}
                  className={cn(
                    "group relative flex w-44 shrink-0 cursor-pointer items-center gap-2 rounded-xl border p-1.5 transition-all",
                    selected
                      ? "border-zinc-900 bg-zinc-100 dark:border-zinc-100 dark:bg-zinc-900"
                      : "border-zinc-200/80 bg-zinc-50/70 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-zinc-700"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.originalUrl}
                    alt={item.name}
                    className="h-10 w-10 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-medium text-zinc-900 dark:text-zinc-100">
                      {item.name}
                    </p>
                    <p className="font-mono text-[10px] tabular-nums text-zinc-500 dark:text-zinc-400">
                      {item.status === "processing"
                        ? t.common.processing
                        : delta
                          ? `${formatBytes(item.compressedSize ?? 0)} (${delta})`
                          : formatBytes(item.originalSize)}
                    </p>
                  </div>
                  {queue.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveItem(item.id);
                      }}
                      title={t.compress.removeItem}
                      aria-label={t.compress.removeItem}
                      className="absolute -top-1.5 -right-1.5 hidden h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-white shadow group-hover:flex dark:bg-zinc-200 dark:text-zinc-900"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right Inspector */}
      <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[356px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
        <div className="flex-1 divide-y divide-zinc-200/75 overflow-y-auto dark:divide-zinc-800/80">
          {/* Format */}
          <section className="p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.common.format}
            </h2>
            <div
              className={cn(
                "grid gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900",
                formatButtons.length === 4 ? "grid-cols-4" : "grid-cols-3"
              )}
            >
              {formatButtons.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setOptions((prev) => ({ ...prev, format: value }))}
                  className={cn(
                    "rounded-lg py-2 text-xs font-semibold transition-all",
                    options.format === value
                      ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                      : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            {options.format === "image/jpeg" && (
              <p className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                {t.compress.jpegNote}
              </p>
            )}
            {options.format === "image/png" && (
              <p className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                {t.compress.pngNote}
              </p>
            )}
          </section>

          {/* Compression Mode */}
          {options.format !== "image/png" && (
            <section className="p-4">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t.compress.modeLabel}
              </h2>
              <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                {(["quality", "target"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setOptions((prev) => ({ ...prev, mode }))}
                    className={cn(
                      "rounded-lg py-1.5 text-xs font-medium transition-all",
                      options.mode === mode
                        ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                        : "text-zinc-600 dark:text-zinc-400"
                    )}
                  >
                    {mode === "quality" ? t.compress.modeQuality : t.compress.modeTarget}
                  </button>
                ))}
              </div>

              {options.mode === "quality" ? (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-600 dark:text-zinc-400">
                      {t.common.quality}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {Math.round(options.quality * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.01}
                    value={options.quality}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        quality: Number.parseFloat(e.target.value),
                      }))
                    }
                    className="studio-slider"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-2 block">
                    <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      {t.compress.targetSize}
                    </span>
                    <input
                      type="number"
                      min={10}
                      max={20000}
                      value={targetKbDraft}
                      onFocus={() => setTargetFocused(true)}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setTargetKbDraft(raw);
                        const val = Number.parseInt(raw, 10);
                        if (Number.isFinite(val) && val >= 10 && val <= 20000) {
                          setOptions((prev) => ({ ...prev, targetKb: val }));
                        }
                      }}
                      onBlur={() => {
                        setTargetFocused(false);
                        const val = Number.parseInt(targetKbDraft, 10);
                        if (!Number.isFinite(val) || val < 10) {
                          setTargetKbDraft(String(options.targetKb));
                        } else {
                          const clamped = Math.min(20000, val);
                          setOptions((prev) => ({ ...prev, targetKb: clamped }));
                          setTargetKbDraft(String(clamped));
                        }
                      }}
                      className="no-spinner h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 font-mono text-sm tabular-nums text-zinc-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {TARGET_KB_PRESETS.map((kb) => (
                      <button
                        key={kb}
                        type="button"
                        onClick={() => setOptions((prev) => ({ ...prev, targetKb: kb }))}
                        className={cn(
                          "rounded-lg border py-1 font-mono text-[11px] font-medium transition-colors",
                          options.targetKb === kb
                            ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                            : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                        )}
                      >
                        {kb >= 1024 ? "1 MB" : `${kb} KB`}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {t.compress.targetHint}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Max Dimension Cap */}
          <section className="p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.compress.maxDimension}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {MAX_EDGE_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setOptions((prev) => ({ ...prev, maxEdge: opt.value }))}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                    options.maxEdge === opt.value
                      ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                  )}
                >
                  {opt.value === null ? t.compress.keepOriginal : opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void runCompressionForItems(queueRef.current, options)}
              className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t.compress.recompressAll}</span>
            </button>
          </section>
        </div>

        {/* Sticky Footer */}
        <div className="shrink-0 space-y-2 border-t border-zinc-200/90 bg-zinc-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/80">
          {queue.length > 1 && (
            <button
              type="button"
              disabled={isZipping || summary.completedCount === 0}
              onClick={() => void handleDownloadZip()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-500 disabled:opacity-60"
            >
              {isZipping ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.compress.buildingZip}</span>
                </>
              ) : (
                <>
                  <FileArchive className="h-4 w-4" />
                  <span>{t.compress.downloadZip}</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            disabled={!activeItem.compressedBlob}
            onClick={() => downloadSingle(activeItem)}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            <Download className="h-4 w-4" />
            <span>{t.common.download}</span>
          </button>
          <button
            type="button"
            disabled={!activeItem.compressedBlob || isApplying}
            onClick={async () => {
              if (!activeItem.compressedBlob) return;
              setIsApplying(true);
              try {
                await onUseInStudio(
                  activeItem.compressedBlob,
                  buildCompressedFilename(activeItem.name, options.format)
                );
              } finally {
                setIsApplying(false);
              }
            }}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <WandSparkles className="h-3.5 w-3.5" />
            <span>{t.common.useInStudio}</span>
          </button>
        </div>
      </aside>
    </main>
  );
});
