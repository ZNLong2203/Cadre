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
  Download,
  FileArchive,
  Image as ImageIcon,
  Loader2,
  Plus,
  Trash2,
  WandSparkles,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import { imagesToPdfBytes } from "@/lib/doc-engine/pdf-core";
import {
  renderAllPdfPagesToBlobs,
  renderPdfPageToBlob,
  renderPdfThumbnails,
  type PdfThumbnail,
} from "@/lib/doc-engine/pdf-render";
import type { PdfOrientation, PdfPageSize } from "@/lib/doc-engine/types";
import { createBatchZipBlob } from "@/lib/image-engine/compress";
import { canvasToBlob, loadImageElement } from "@/lib/image-engine/transform";
import type { WorkspaceExportHandle } from "@/lib/image-engine/types";
import { cn } from "@/lib/utils/cn";

interface PdfImageWorkspaceProps {
  pdfFile: File | null;
  imageFiles: File[];
  onEditBlobInImageStudio: (blob: Blob, filename: string) => Promise<void>;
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

export const PdfImageWorkspace = forwardRef<
  WorkspaceExportHandle,
  PdfImageWorkspaceProps
>(function PdfImageWorkspace(
  { pdfFile, imageFiles, onEditBlobInImageStudio, onExportingChange, onNotify },
  ref
) {
  const { t } = useLocale();
  const { registerExport } = useStudioSession();
  const [tab, setTab] = useState<"pdf-to-img" | "img-to-pdf">(
    pdfFile ? "pdf-to-img" : "img-to-pdf"
  );

  // PDF -> Images state
  const [thumbs, setThumbs] = useState<PdfThumbnail[]>([]);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [imgFormat, setImgFormat] = useState<"image/png" | "image/jpeg" | "image/webp">("image/png");
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [isExporting, setIsExporting] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ done: number; total: number } | null>(null);

  // Images -> PDF state
  const [packImages, setPackImages] = useState<Array<{ id: string; file: File; url: string }>>([]);
  const [pageSize, setPageSize] = useState<PdfPageSize>("a4");
  const [orientation, setOrientation] = useState<PdfOrientation>("portrait");
  const [marginPt, setMarginPt] = useState(24);
  const imgInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pdfFile && tab === "pdf-to-img") {
      const controller = new AbortController();
      setLoadingPdf(true);
      renderPdfThumbnails(pdfFile, 280, undefined, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) setThumbs(res);
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setLoadingPdf(false);
        });
      return () => {
        controller.abort();
      };
    }
  }, [pdfFile, tab]);

  useEffect(() => {
    if (imageFiles.length === 0) return;
    const mapped = imageFiles.map((file, idx) => ({
      id: `${file.name}-${idx}-${Date.now()}`,
      file,
      url: URL.createObjectURL(file),
    }));
    setPackImages(mapped);
    if (!pdfFile) setTab("img-to-pdf");
    return () => {
      for (const m of mapped) URL.revokeObjectURL(m.url);
    };
  }, [imageFiles, pdfFile]);

  const ext = imgFormat === "image/jpeg" ? "jpg" : imgFormat === "image/webp" ? "webp" : "png";
  const baseName = pdfFile?.name.replace(/\.pdf$/i, "") || "document";

  const handleDownloadSinglePage = async (pageIndex: number) => {
    if (!pdfFile) return;
    setIsExporting(true);
    try {
      const { blob } = await renderPdfPageToBlob(pdfFile, pageIndex, scale, imgFormat, 0.92);
      downloadBlob(blob, `${baseName}-page-${pageIndex + 1}.${ext}`);
      onNotify?.(t.toast.downloaded, "success");
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadAllZip = useCallback(async () => {
    if (!pdfFile || thumbs.length === 0) return;
    setIsExporting(true);
    setZipProgress({ done: 0, total: thumbs.length });
    onExportingChange?.(true);
    try {
      const rendered = await renderAllPdfPagesToBlobs(
        pdfFile,
        scale,
        imgFormat,
        0.92,
        (done, total) => setZipProgress({ done, total })
      );
      const items = rendered.map((r) => ({
        filename: `${baseName}-page-${String(r.pageNumber).padStart(2, "0")}.${ext}`,
        blob: r.blob,
      }));
      const zip = await createBatchZipBlob(items);
      downloadBlob(zip, `${baseName}-images.zip`);
      onNotify?.(t.toast.zipDownloaded, "success");
    } finally {
      setIsExporting(false);
      setZipProgress(null);
      onExportingChange?.(false);
    }
  }, [pdfFile, thumbs.length, scale, imgFormat, baseName, ext, onExportingChange, onNotify, t.toast.zipDownloaded]);

  const handleCreatePdfFromImages = useCallback(async () => {
    if (packImages.length === 0) return;
    setIsExporting(true);
    onExportingChange?.(true);
    try {
      const prepared: Array<{ bytes: Uint8Array; mimeType: "image/png" | "image/jpeg" }> = [];
      for (const item of packImages) {
        const isNativeJpg = item.file.type === "image/jpeg";
        const isNativePng = item.file.type === "image/png";
        if (isNativeJpg || isNativePng) {
          prepared.push({
            bytes: new Uint8Array(await item.file.arrayBuffer()),
            mimeType: isNativeJpg ? "image/jpeg" : "image/png",
          });
        } else {
          // Transcode WebP/AVIF/SVG to PNG via Canvas for universal pdf-lib embedding
          const img = await loadImageElement(item.url);
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          canvas.getContext("2d")?.drawImage(img, 0, 0);
          const pngBlob = await canvasToBlob(canvas, "image/png");
          prepared.push({
            bytes: new Uint8Array(await pngBlob.arrayBuffer()),
            mimeType: "image/png",
          });
        }
      }
      const pdfBytes = await imagesToPdfBytes(prepared, { pageSize, orientation, marginPt });
      downloadBlob(new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }), "cadre-images.pdf");
      onNotify?.(t.toast.downloaded, "success");
    } catch {
      onNotify?.(t.common.exportFailed, "error");
    } finally {
      setIsExporting(false);
      onExportingChange?.(false);
    }
  }, [packImages, pageSize, orientation, marginPt, onExportingChange, onNotify, t.toast.downloaded, t.common.exportFailed]);

  const handleAddMoreImages = (e: ChangeEvent<HTMLInputElement>) => {
    const added = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    if (added.length > 0) {
      setPackImages((prev) => [
        ...prev,
        ...added.map((file, i) => ({
          id: `${file.name}-${Date.now()}-${i}`,
          file,
          url: URL.createObjectURL(file),
        })),
      ]);
      setTab("img-to-pdf");
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      triggerExport: () => {
        if (tab === "pdf-to-img") void handleDownloadAllZip();
        else void handleCreatePdfFromImages();
      },
    }),
    [tab, handleDownloadAllZip, handleCreatePdfFromImages]
  );

  useEffect(() => {
    registerExport(() => {
      if (tab === "pdf-to-img") void handleDownloadAllZip();
      else void handleCreatePdfFromImages();
    });
    return () => registerExport(null);
  }, [tab, handleDownloadAllZip, handleCreatePdfFromImages, registerExport]);

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <input
        ref={imgInputRef}
        type="file"
        multiple
        accept="image/*"
        onChange={handleAddMoreImages}
        className="hidden"
      />

      <section className="studio-dot-grid flex-1 overflow-y-auto p-4 sm:p-6">
        {tab === "pdf-to-img" ? (
          !pdfFile ? (
            <div className="flex h-full items-center justify-center text-sm text-zinc-500">
              {t.docs.noPdfLoaded}
            </div>
          ) : loadingPdf ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-zinc-500">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>{t.common.processing}</span>
            </div>
          ) : (
            <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {thumbs.map((th) => (
                <div
                  key={th.pageIndex}
                  className="flex flex-col rounded-xl border border-zinc-200/85 bg-white p-2.5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="mb-2 flex items-center justify-between px-0.5">
                    <span className="text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">
                      {t.docs.pageLabel} {th.pageIndex + 1}
                    </span>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                      {imgFormat.replace("image/", "").toUpperCase()}
                    </span>
                  </div>
                  <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border border-zinc-200/75 bg-zinc-100 p-1.5 dark:border-zinc-800 dark:bg-zinc-950">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={th.dataUrl}
                      alt={`${t.docs.pageLabel} ${th.pageIndex + 1}`}
                      className="max-h-full max-w-full rounded-xs object-contain"
                    />
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleDownloadSinglePage(th.pageIndex)}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-zinc-900 text-xs font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t.docs.exportPage}</span>
                    </button>
                    <button
                      type="button"
                      title={t.docs.editInImageStudio}
                      onClick={async () => {
                        const { blob } = await renderPdfPageToBlob(
                          pdfFile,
                          th.pageIndex,
                          scale,
                          "image/png"
                        );
                        await onEditBlobInImageStudio(
                          blob,
                          `${baseName}-page-${th.pageIndex + 1}.png`
                        );
                      }}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200"
                    >
                      <WandSparkles className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="mx-auto max-w-4xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {packImages.length} image{packImages.length === 1 ? "" : "s"}
              </span>
              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t.docs.addImages}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {packImages.map((item, idx) => (
                <div
                  key={item.id}
                  className="group relative overflow-hidden rounded-xl border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.url}
                    alt={item.file.name}
                    className="aspect-square w-full rounded-lg object-cover"
                  />
                  <p className="mt-1.5 truncate text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                    {idx + 1}. {item.file.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(item.url);
                      setPackImages((prev) => prev.filter((p) => p.id !== item.id));
                    }}
                    className="absolute top-3 right-3 hidden h-6 w-6 items-center justify-center rounded-full bg-zinc-950/80 text-white group-hover:flex"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-zinc-300 text-xs font-medium text-zinc-500 hover:border-orange-500 hover:text-orange-600 dark:border-zinc-700"
              >
                <ImageIcon className="h-6 w-6" />
                <span>{t.docs.addImages}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[340px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
        <div className="shrink-0 border-b border-zinc-200/80 p-3 dark:border-zinc-800/80">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setTab("pdf-to-img")}
              className={cn(
                "rounded-lg py-1.5 text-xs font-semibold",
                tab === "pdf-to-img"
                  ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-500"
              )}
            >
              {t.docs.pdfToImgTab}
            </button>
            <button
              type="button"
              onClick={() => setTab("img-to-pdf")}
              className={cn(
                "rounded-lg py-1.5 text-xs font-semibold",
                tab === "img-to-pdf"
                  ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-500"
              )}
            >
              {t.docs.imgToPdfTab}
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 p-4">
          {tab === "pdf-to-img" ? (
            <>
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {t.common.format}
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                  {(
                    [
                      { v: "image/png", l: "PNG" },
                      { v: "image/jpeg", l: "JPEG" },
                      { v: "image/webp", l: "WebP" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.v}
                      type="button"
                      onClick={() => setImgFormat(f.v)}
                      className={cn(
                        "rounded-lg py-1.5 text-xs font-semibold",
                        imgFormat === f.v
                          ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-500"
                      )}
                    >
                      {f.l}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {t.docs.scaleLabel}
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                  {([1, 2, 3] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScale(s)}
                      className={cn(
                        "rounded-lg py-1.5 font-mono text-xs font-semibold",
                        scale === s
                          ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-500"
                      )}
                    >
                      {s}×
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {t.docs.pageSize}
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                  {(["a4", "letter", "fit"] as PdfPageSize[]).map((ps) => (
                    <button
                      key={ps}
                      type="button"
                      onClick={() => setPageSize(ps)}
                      className={cn(
                        "rounded-lg py-1.5 text-xs font-semibold uppercase",
                        pageSize === ps
                          ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-500"
                      )}
                    >
                      {ps}
                    </button>
                  ))}
                </div>
              </div>
              {pageSize !== "fit" && (
                <div>
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                    {t.docs.orientation}
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                    {(["portrait", "landscape"] as PdfOrientation[]).map((o) => (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setOrientation(o)}
                        className={cn(
                          "rounded-lg py-1.5 text-xs font-medium",
                          orientation === o
                            ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                            : "text-zinc-500"
                        )}
                      >
                        {o === "portrait" ? t.docs.portrait : t.docs.landscape}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-zinc-500">{t.docs.marginLabel}</span>
                  <span className="font-mono font-semibold">{marginPt}pt</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={72}
                  value={marginPt}
                  onChange={(e) => setMarginPt(Number(e.target.value))}
                  className="studio-slider"
                />
              </div>
            </>
          )}
        </div>

        <div className="shrink-0 border-t border-zinc-200/90 bg-zinc-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/80">
          {tab === "pdf-to-img" ? (
            <button
              type="button"
              disabled={isExporting || !pdfFile || thumbs.length === 0}
              onClick={() => void handleDownloadAllZip()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              <FileArchive className="h-4 w-4" />
              <span>
                {zipProgress
                  ? `${zipProgress.done} / ${zipProgress.total}`
                  : t.docs.downloadAllZip}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isExporting || packImages.length === 0}
              onClick={() => void handleCreatePdfFromImages()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950"
            >
              <Download className="h-4 w-4" />
              <span>{t.docs.createPdf}</span>
            </button>
          )}
        </div>
      </aside>
    </main>
  );
});
