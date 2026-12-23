"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  KeyRound,
  Loader2,
  Printer,
  ScanText,
  Sparkles,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import {
  buildDocxFromMarkdown,
  buildDocxFromPdfPages,
  convertDocxArrayBuffer,
  htmlToMarkdown,
  htmlToPlainText,
  markdownToHtml,
  markdownToPlainText,
  objectsToCsv,
  parseCsvToObjects,
  renderDocumentTextToPdfBytes,
  sanitizePreviewHtml,
} from "@/lib/doc-engine/doc-convert";
import {
  runOfflineImageOcr,
  runOfflinePdfOcr,
  type OcrProgress,
} from "@/lib/doc-engine/pdf-ocr";
import {
  extractPdfTextByPage,
  renderPdfThumbnails,
  type PdfThumbnail,
} from "@/lib/doc-engine/pdf-render";
import type { DocFormat } from "@/lib/doc-engine/types";
import type { WorkspaceExportHandle } from "@/lib/image-engine/types";
import { getFileExtension, isImageFile } from "@/lib/tool-routes";
import { cn } from "@/lib/utils/cn";

interface DocConvertWorkspaceProps {
  file: File;
  onExportingChange?: (exporting: boolean) => void;
  onNotify?: (message: string, tone?: "default" | "success" | "error") => void;
}

const TARGET_MAP: Record<DocFormat, DocFormat[]> = {
  docx: ["pdf", "html", "md", "txt"],
  pdf: ["docx", "md", "txt"],
  md: ["pdf", "docx", "html", "txt"],
  html: ["md", "pdf", "txt"],
  txt: ["pdf", "docx", "md"],
  csv: ["json"],
  json: ["csv"],
};

const FORMAT_LABELS: Record<DocFormat, string> = {
  docx: "Word (.docx)",
  pdf: "PDF",
  md: "Markdown",
  html: "HTML",
  txt: "TXT",
  csv: "CSV",
  json: "JSON",
};

function detectFormat(file: File): DocFormat {
  const ext = getFileExtension(file.name);
  if (ext === ".docx") return "docx";
  if (ext === ".pdf" || file.type === "application/pdf") return "pdf";
  if (ext === ".md" || ext === ".markdown") return "md";
  if (ext === ".html" || ext === ".htm") return "html";
  if (ext === ".csv") return "csv";
  if (ext === ".json") return "json";
  return "txt";
}

function defaultSourceView(fmt: DocFormat, isImg: boolean): "visual" | "edit" {
  return fmt === "docx" || fmt === "pdf" || fmt === "html" || isImg ? "visual" : "edit";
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

export const DocConvertWorkspace = forwardRef<
  WorkspaceExportHandle,
  DocConvertWorkspaceProps
>(function DocConvertWorkspace({ file, onExportingChange, onNotify }, ref) {
  const { locale, t } = useLocale();
  const { registerExport } = useStudioSession();
  const isImageSource = isImageFile(file);
  const sourceFormat: DocFormat = isImageSource ? "txt" : detectFormat(file);
  const availableTargets: DocFormat[] = isImageSource
    ? ["docx", "md", "pdf", "txt"]
    : TARGET_MAP[sourceFormat];

  const [target, setTarget] = useState<DocFormat>(availableTargets[0]);
  const [sourceViewMode, setSourceViewMode] = useState<"visual" | "edit">(() =>
    defaultSourceView(sourceFormat, isImageSource)
  );
  const [htmlTargetView, setHtmlTargetView] = useState<"rendered" | "code">(() =>
    sourceFormat === "docx" ? "code" : "rendered"
  );
  const [loading, setLoading] = useState(true);
  const [sourceText, setSourceText] = useState("");
  const [sourceEdited, setSourceEdited] = useState(false);
  const [aiEnhanced, setAiEnhanced] = useState(false);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [docxBuffer, setDocxBuffer] = useState<ArrayBuffer | null>(null);
  const [docxRenderFailed, setDocxRenderFailed] = useState(false);
  const [pdfPages, setPdfPages] = useState<Array<{ pageNumber: number; lines: string[] }>>([]);
  const [pdfThumbs, setPdfThumbs] = useState<PdfThumbnail[]>([]);
  const [previewText, setPreviewText] = useState("");
  const [previewHtml, setPreviewHtml] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  // AI Smart Convert state
  const [serverAiReady, setServerAiReady] = useState<boolean | null>(null);
  const [sessionApiKey, setSessionApiKey] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [aiRunning, setAiRunning] = useState(false);

  // Offline OCR state
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrProgress | null>(null);

  const docxHostRef = useRef<HTMLDivElement>(null);
  const docxStyleRef = useRef<HTMLDivElement>(null);

  // Check if server has GEMINI_API_KEY configured
  useEffect(() => {
    let cancelled = false;
    fetch("/api/ai/status")
      .then((res) => (res.ok ? res.json() : { enabled: false }))
      .then((data: { enabled?: boolean }) => {
        if (!cancelled) setServerAiReady(Boolean(data.enabled));
      })
      .catch(() => {
        if (!cancelled) setServerAiReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const imgSrc = isImageFile(file);
    const fmt = imgSrc ? "txt" : detectFormat(file);
    const nextTargets: DocFormat[] = imgSrc
      ? ["docx", "md", "pdf", "txt"]
      : TARGET_MAP[fmt];
    setTarget(nextTargets[0]);
    setSourceViewMode(defaultSourceView(fmt, imgSrc));
    setHtmlTargetView(fmt === "docx" ? "code" : "rendered");
    setSourceEdited(false);
    setAiEnhanced(false);
    setDocxRenderFailed(false);
  }, [file]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    let createdUrl: string | null = null;
    setLoading(true);

    const load = async () => {
      if (isImageFile(file)) {
        createdUrl = URL.createObjectURL(file);
        setImagePreviewUrl(createdUrl);
        setSourceText("");
        setPreviewHtml("");
        setDocxBuffer(null);
        setPdfPages([]);
        setPdfThumbs([]);
        return;
      }
      setImagePreviewUrl(null);
      const fmt = detectFormat(file);
      if (fmt === "docx") {
        const buf = await file.arrayBuffer();
        const res = await convertDocxArrayBuffer(buf.slice(0));
        if (cancelled) return;
        setDocxBuffer(buf);
        setSourceText(res.markdown);
        setPreviewHtml(res.html);
        setPdfPages([]);
        setPdfThumbs([]);
      } else if (fmt === "pdf") {
        const [pages, thumbs] = await Promise.all([
          extractPdfTextByPage(file),
          renderPdfThumbnails(file, 420, undefined, controller.signal).catch(() => []),
        ]);
        if (cancelled) return;
        setDocxBuffer(null);
        setPdfPages(pages);
        setPdfThumbs(thumbs);
        const joined = pages.map((p) => p.lines.join("\n")).join("\n\n---\n\n");
        setSourceText(joined);
        setPreviewHtml("");
      } else {
        const txt = await file.text();
        if (cancelled) return;
        setDocxBuffer(null);
        setSourceText(txt);
        setPreviewHtml(fmt === "html" ? txt : "");
        setPdfPages([]);
        setPdfThumbs([]);
      }
    };

    void load().finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
      controller.abort();
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [file]);

  // Lazily render true Word layout via docx-preview when viewing an unedited .docx file
  useEffect(() => {
    if (
      loading ||
      sourceFormat !== "docx" ||
      sourceViewMode !== "visual" ||
      sourceEdited ||
      !docxBuffer
    ) {
      return;
    }
    const host = docxHostRef.current;
    const styleHost = docxStyleRef.current;
    if (!host || !styleHost) return;

    let cancelled = false;
    host.innerHTML = "";
    styleHost.innerHTML = "";

    import("docx-preview")
      .then(async ({ renderAsync }) => {
        if (cancelled) return;
        await renderAsync(docxBuffer.slice(0), host, styleHost, {
          className: "cadre-docx",
          inWrapper: false,
          ignoreWidth: true,
          ignoreHeight: true,
          breakPages: false,
          renderHeaders: true,
          renderFooters: true,
        });
        if (!cancelled) setDocxRenderFailed(false);
      })
      .catch(() => {
        if (!cancelled) setDocxRenderFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [loading, sourceFormat, sourceViewMode, sourceEdited, docxBuffer]);

  const effectiveHtml = useMemo(() => {
    if (sourceFormat === "docx" && !sourceEdited && !aiEnhanced && previewHtml) {
      return sanitizePreviewHtml(previewHtml);
    }
    if (sourceFormat === "html" && !aiEnhanced) {
      return sanitizePreviewHtml(sourceText);
    }
    return sanitizePreviewHtml(markdownToHtml(sourceText));
  }, [sourceFormat, sourceEdited, aiEnhanced, previewHtml, sourceText]);

  useEffect(() => {
    if (loading) return;
    if (sourceFormat === "csv" && target === "json") {
      try {
        const rows = parseCsvToObjects(sourceText);
        setPreviewText(JSON.stringify(rows, null, 2));
      } catch {
        setPreviewText("Invalid CSV input");
      }
      return;
    }

    if (sourceFormat === "json" && target === "csv") {
      try {
        const parsed = JSON.parse(sourceText);
        const rows = Array.isArray(parsed) ? parsed : [parsed];
        setPreviewText(objectsToCsv(rows as Record<string, unknown>[]));
      } catch {
        setPreviewText("Invalid JSON input");
      }
      return;
    }

    if (target === "html") {
      const html =
        sourceFormat === "docx" && !sourceEdited && !aiEnhanced && previewHtml
          ? sanitizePreviewHtml(previewHtml)
          : markdownToHtml(sourceText);
      setPreviewText(html);
    } else if (target === "md") {
      setPreviewText(
        sourceFormat === "html" && !aiEnhanced ? htmlToMarkdown(sourceText) : sourceText
      );
    } else if (target === "txt") {
      setPreviewText(
        sourceFormat === "html" && !aiEnhanced
          ? htmlToPlainText(sourceText)
          : sourceFormat === "docx" && !aiEnhanced
            ? htmlToPlainText(effectiveHtml)
            : markdownToPlainText(sourceText)
      );
    } else {
      setPreviewText(sourceText);
    }
  }, [loading, sourceFormat, sourceEdited, aiEnhanced, target, sourceText, previewHtml, effectiveHtml]);

  const baseName = file.name.replace(/\.[^.]+$/, "") || "document";
  const isScannedPdf =
    sourceFormat === "pdf" && !loading && !aiEnhanced && sourceText.trim().length < 30;
  const canUseAi =
    isImageSource ||
    sourceFormat === "pdf" ||
    sourceFormat === "docx" ||
    sourceFormat === "html" ||
    sourceFormat === "md" ||
    sourceFormat === "txt";

  const handleRunAiConvert = async () => {
    const key = sessionApiKey.trim();
    if (!serverAiReady && !key) {
      setShowKeyInput(true);
      onNotify?.(t.docs.aiMissingKey, "error");
      return;
    }

    setAiRunning(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const headers: HeadersInit = {};
      if (!serverAiReady && key) {
        headers["x-gemini-api-key"] = key;
      }

      const res = await fetch("/api/ai/convert-doc", {
        method: "POST",
        headers,
        body: fd,
      });

      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        onNotify?.(
          payload.error === "MISSING_API_KEY" ? t.docs.aiMissingKey : t.docs.aiFailed,
          "error"
        );
        return;
      }

      const data = (await res.json()) as {
        markdown: string;
        html: string;
        plainText: string;
      };
      setSourceText(data.markdown);
      setPreviewHtml(data.html);
      setSourceEdited(true);
      setAiEnhanced(true);
      onNotify?.(t.docs.aiSuccess, "success");
    } catch {
      onNotify?.(t.docs.aiFailed, "error");
    } finally {
      setAiRunning(false);
    }
  };

  const handleRunOfflineOcr = async () => {
    setOcrRunning(true);
    setOcrProgress({ page: 1, totalPages: Math.max(1, pdfThumbs.length), status: "loading", pageProgress: 0 });
    try {
      const ocrLang = locale === "zh" ? "chi_sim+eng" : "eng+vie";
      const text = isImageSource
        ? await runOfflineImageOcr(file, setOcrProgress, ocrLang)
        : await runOfflinePdfOcr(file, setOcrProgress, ocrLang);
      if (text) {
        setSourceText(text);
        setSourceEdited(true);
        setAiEnhanced(true);
        onNotify?.(t.docs.ocrDone, "success");
      } else {
        onNotify?.(t.common.exportFailed, "error");
      }
    } catch {
      onNotify?.(t.common.exportFailed, "error");
    } finally {
      setOcrRunning(false);
      setOcrProgress(null);
    }
  };

  const handleConvertDownload = useCallback(async () => {
    setIsExporting(true);
    onExportingChange?.(true);
    try {
      if (target === "pdf") {
        const bytes = await renderDocumentTextToPdfBytes(baseName, sourceText);
        downloadBlob(
          new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
          `${baseName}.pdf`
        );
      } else if (target === "docx") {
        const bytes =
          sourceFormat === "pdf" && !sourceEdited && !aiEnhanced && pdfPages.length > 0
            ? await buildDocxFromPdfPages(pdfPages, baseName)
            : await buildDocxFromMarkdown(sourceText, baseName);
        downloadBlob(
          new Blob([new Uint8Array(bytes)], {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          }),
          `${baseName}.docx`
        );
      } else if (target === "html") {
        const body =
          sourceFormat === "docx" && !sourceEdited && !aiEnhanced && previewHtml
            ? sanitizePreviewHtml(previewHtml)
            : markdownToHtml(sourceText);
        const docHtml = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8" />\n<title>${baseName}</title>\n</head>\n<body>\n${body}\n</body>\n</html>`;
        downloadBlob(
          new Blob([docHtml], { type: "text/html;charset=utf-8" }),
          `${baseName}.html`
        );
      } else if (target === "json") {
        downloadBlob(
          new Blob([previewText], { type: "application/json;charset=utf-8" }),
          `${baseName}.json`
        );
      } else if (target === "csv") {
        downloadBlob(
          new Blob([previewText], { type: "text/csv;charset=utf-8" }),
          `${baseName}.csv`
        );
      } else if (target === "md") {
        downloadBlob(
          new Blob([previewText], { type: "text/markdown;charset=utf-8" }),
          `${baseName}.md`
        );
      } else {
        downloadBlob(
          new Blob([previewText], { type: "text/plain;charset=utf-8" }),
          `${baseName}.txt`
        );
      }
      onNotify?.(t.toast.downloaded, "success");
    } catch {
      onNotify?.(t.common.exportFailed, "error");
    } finally {
      setIsExporting(false);
      onExportingChange?.(false);
    }
  }, [
    target,
    baseName,
    sourceText,
    sourceFormat,
    sourceEdited,
    aiEnhanced,
    pdfPages,
    previewHtml,
    previewText,
    onExportingChange,
    onNotify,
    t.toast.downloaded,
    t.common.exportFailed,
  ]);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(previewText);
      setCopied(true);
      onNotify?.(t.toast.copied, "success");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify?.(t.toast.copyFailed, "error");
    }
  };

  useImperativeHandle(
    ref,
    () => ({
      triggerExport: () => void handleConvertDownload(),
    }),
    [handleConvertDownload]
  );

  useEffect(() => {
    registerExport(() => void handleConvertDownload());
    return () => registerExport(null);
  }, [handleConvertDownload, registerExport]);

  const handlePrintVectorPdf = () => {
    const useTrueDocx =
      sourceFormat === "docx" &&
      !sourceEdited &&
      !aiEnhanced &&
      !docxRenderFailed &&
      docxHostRef.current &&
      docxHostRef.current.innerHTML.trim().length > 0;

    const injectedStyles = useTrueDocx ? docxStyleRef.current?.innerHTML ?? "" : "";
    const bodyHtml = useTrueDocx ? docxHostRef.current?.innerHTML ?? effectiveHtml : effectiveHtml;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      iframe.remove();
      return;
    }

    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${baseName}</title>
<style>
  @page { margin: 16mm; }
  body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #18181b; line-height: 1.6; font-size: 11pt; }
  h1 { font-size: 20pt; margin: 0 0 12px; color: #09090b; }
  h2 { font-size: 15pt; margin: 18px 0 8px; color: #09090b; }
  h3 { font-size: 12.5pt; margin: 14px 0 6px; color: #09090b; }
  p { margin: 0 0 10px; }
  ul, ol { margin: 0 0 12px; padding-left: 20px; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; }
  th, td { border: 1px solid #d4d4d8; padding: 6px 8px; text-align: left; }
  th { background: #f4f4f5; }
  code { font-family: ui-monospace, Menlo, monospace; background: #f4f4f5; padding: 1px 4px; border-radius: 3px; font-size: 10pt; }
  pre { background: #f4f4f5; padding: 10px; border-radius: 6px; overflow-x: auto; }
  img { max-width: 100%; height: auto; }
  ${injectedStyles}
</style>
</head>
<body>${bodyHtml}</body>
</html>`);
    doc.close();
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => iframe.remove(), 1500);
  };

  const hasSourceToggle =
    isImageSource || sourceFormat === "docx" || sourceFormat === "pdf" || sourceFormat === "html";

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section className="studio-dot-grid flex-1 overflow-y-auto p-4 sm:p-6">
        {loading ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-zinc-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>{t.common.processing}</span>
          </div>
        ) : (
          <div className="mx-auto max-w-5xl space-y-3">
            {/* Automatic Scanned PDF / Image OCR helper banner */}
            {(isScannedPdf || isImageSource) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                <span className="flex items-center gap-2 font-medium">
                  <ScanText className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  {t.docs.scannedPdfDetected}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={ocrRunning || aiRunning}
                    onClick={() => void handleRunOfflineOcr()}
                    className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-amber-600/40 bg-white px-2.5 text-[11px] font-semibold text-zinc-900 hover:bg-amber-50 disabled:opacity-60 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {ocrRunning ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <ScanText className="h-3 w-3" />
                    )}
                    <span>
                      {ocrRunning && ocrProgress
                        ? `${t.docs.ocrRunning} ${ocrProgress.page}/${ocrProgress.totalPages}`
                        : t.docs.ocrRunBtn}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={aiRunning || ocrRunning}
                    onClick={() => void handleRunAiConvert()}
                    className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950"
                  >
                    {aiRunning ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3 text-orange-400" />
                    )}
                    <span>{t.docs.aiRunBtn}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Source card */}
              <div className="flex min-h-[500px] flex-col overflow-hidden rounded-xl border border-zinc-200/85 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex min-h-[42px] items-center justify-between gap-2 border-b border-zinc-200/80 px-4 py-2 text-xs dark:border-zinc-800">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 font-semibold text-zinc-700 dark:text-zinc-200">
                      {t.docs.sourceLabel}: {isImageSource ? "Image OCR" : FORMAT_LABELS[sourceFormat]}
                    </span>
                    <span className="hidden truncate font-mono text-[11px] text-zinc-400 sm:inline">
                      {file.name}
                    </span>
                  </div>

                  {hasSourceToggle && (
                    <div className="flex shrink-0 rounded-md border border-zinc-200 bg-zinc-100/80 p-0.5 text-[11px] font-medium dark:border-zinc-700 dark:bg-zinc-950">
                      <button
                        type="button"
                        onClick={() => setSourceViewMode("visual")}
                        className={cn(
                          "rounded px-2 py-0.5 transition-colors",
                          sourceViewMode === "visual"
                            ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                            : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                        )}
                      >
                        {sourceFormat === "pdf" ? t.docs.viewPages : t.docs.viewPreview}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSourceViewMode("edit")}
                        className={cn(
                          "rounded px-2 py-0.5 transition-colors",
                          sourceViewMode === "edit"
                            ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                            : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                        )}
                      >
                        {sourceFormat === "pdf" ? t.docs.viewText : t.docs.viewEdit}
                      </button>
                    </div>
                  )}
                </div>

                {sourceViewMode === "visual" && isImageSource && imagePreviewUrl ? (
                  <div className="flex flex-1 items-center justify-center overflow-auto bg-zinc-200/75 p-5 dark:bg-zinc-950/90">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePreviewUrl}
                      alt={file.name}
                      className="max-h-[440px] max-w-full rounded border border-zinc-300/80 bg-white shadow-md dark:border-zinc-700/60"
                    />
                  </div>
                ) : sourceViewMode === "visual" && sourceFormat === "docx" ? (
                  <div className="flex-1 overflow-y-auto bg-zinc-200/75 p-5 dark:bg-zinc-950/90">
                    <div className="mx-auto min-h-[440px] w-full max-w-[440px] overflow-x-auto rounded-[3px] border border-zinc-300/80 bg-white px-7 py-8 shadow-md dark:border-zinc-700/60">
                      <div ref={docxStyleRef} className="hidden" />
                      {!sourceEdited && !aiEnhanced && !docxRenderFailed ? (
                        <div ref={docxHostRef} className="cadre-docx-host" />
                      ) : (
                        <div
                          className="doc-sheet"
                          dangerouslySetInnerHTML={{ __html: effectiveHtml }}
                        />
                      )}
                    </div>
                  </div>
                ) : sourceViewMode === "visual" && sourceFormat === "pdf" ? (
                  <div className="flex-1 space-y-4 overflow-y-auto bg-zinc-200/70 p-4 dark:bg-zinc-950/85">
                    {pdfThumbs.length > 0 ? (
                      pdfThumbs.map((th) => (
                        <div key={th.pageIndex} className="mx-auto max-w-[380px]">
                          <div className="mb-1.5 flex items-center justify-between px-0.5 text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                            <span>
                              {t.docs.pageLabel} {th.pageIndex + 1}
                            </span>
                            <span className="font-mono">PDF</span>
                          </div>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={th.dataUrl}
                            alt={`${t.docs.pageLabel} ${th.pageIndex + 1}`}
                            className="w-full rounded-[3px] border border-zinc-300/80 bg-white shadow-sm dark:border-zinc-700/70"
                          />
                        </div>
                      ))
                    ) : (
                      <pre className="whitespace-pre-wrap rounded-lg bg-white p-4 font-mono text-xs leading-relaxed text-zinc-700">
                        {sourceText}
                      </pre>
                    )}
                  </div>
                ) : sourceViewMode === "visual" && sourceFormat === "html" ? (
                  <div className="flex-1 overflow-y-auto bg-zinc-200/75 p-5 dark:bg-zinc-950/90">
                    <div className="mx-auto min-h-[440px] w-full max-w-[440px] rounded-[3px] border border-zinc-300/80 bg-white px-7 py-8 shadow-md dark:border-zinc-700/60">
                      <div
                        className="doc-sheet"
                        dangerouslySetInnerHTML={{ __html: effectiveHtml }}
                      />
                    </div>
                  </div>
                ) : (
                  <textarea
                    value={sourceText}
                    onChange={(e) => {
                      setSourceText(e.target.value);
                      setSourceEdited(true);
                    }}
                    spellCheck={false}
                    className="min-h-[440px] flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-zinc-800 outline-none dark:text-zinc-200"
                  />
                )}
              </div>

              {/* Converted preview */}
              <div className="flex min-h-[500px] flex-col overflow-hidden rounded-xl border border-zinc-200/85 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex min-h-[42px] items-center justify-between gap-2 border-b border-zinc-200/80 px-4 py-2 text-xs dark:border-zinc-800">
                  <span className="flex items-center gap-1.5 font-semibold text-orange-600 dark:text-orange-400">
                    <span>→ {FORMAT_LABELS[target]}</span>
                    {aiEnhanced && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-orange-600 dark:text-orange-300">
                        <Sparkles className="h-2.5 w-2.5" />
                        AI
                      </span>
                    )}
                  </span>

                  <div className="flex items-center gap-2">
                    {target === "pdf" && (
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        A4 · 210×297 mm
                      </span>
                    )}
                    {target === "docx" && (
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        DOCX · Rich Text
                      </span>
                    )}
                    {target === "html" && (
                      <div className="flex rounded-md border border-zinc-200 bg-zinc-100/80 p-0.5 text-[11px] font-medium dark:border-zinc-700 dark:bg-zinc-950">
                        <button
                          type="button"
                          onClick={() => setHtmlTargetView("rendered")}
                          className={cn(
                            "rounded px-2 py-0.5 transition-colors",
                            htmlTargetView === "rendered"
                              ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                          )}
                        >
                          {t.docs.viewPreview}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHtmlTargetView("code")}
                          className={cn(
                            "rounded px-2 py-0.5 transition-colors",
                            htmlTargetView === "code"
                              ? "bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50"
                              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                          )}
                        >
                          {t.docs.viewCode}
                        </button>
                      </div>
                    )}
                    {target !== "pdf" && target !== "docx" && (
                      <button
                        type="button"
                        onClick={() => void handleCopyText()}
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2 py-0.5 text-[11px] font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      >
                        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        <span>{t.docs.copyOutput}</span>
                      </button>
                    )}
                  </div>
                </div>

                {target === "pdf" ? (
                  <div className="flex-1 overflow-y-auto bg-zinc-200/75 p-5 dark:bg-zinc-950/90">
                    <div className="mx-auto flex min-h-[440px] w-full max-w-[440px] flex-col justify-between rounded-[3px] border border-zinc-300/80 bg-white px-7 py-8 shadow-md dark:border-zinc-700/60">
                      <div
                        className="doc-sheet"
                        dangerouslySetInnerHTML={{ __html: effectiveHtml }}
                      />
                      <div className="mt-8 border-t border-zinc-100 pt-3 text-center font-mono text-[10px] text-zinc-400">
                        1
                      </div>
                    </div>
                  </div>
                ) : target === "docx" ? (
                  <div className="flex-1 overflow-y-auto bg-zinc-200/75 p-5 dark:bg-zinc-950/90">
                    <div className="mx-auto min-h-[440px] w-full max-w-[440px] rounded-[3px] border border-zinc-300/80 bg-white px-7 py-8 shadow-md dark:border-zinc-700/60">
                      <div
                        className="doc-sheet"
                        dangerouslySetInnerHTML={{ __html: effectiveHtml }}
                      />
                    </div>
                  </div>
                ) : target === "html" && htmlTargetView === "rendered" ? (
                  <div className="flex-1 overflow-y-auto bg-zinc-200/75 p-5 dark:bg-zinc-950/90">
                    <div className="mx-auto min-h-[440px] w-full max-w-[440px] rounded-[3px] border border-zinc-300/80 bg-white px-7 py-8 shadow-md dark:border-zinc-700/60">
                      <div
                        className="doc-sheet"
                        dangerouslySetInnerHTML={{ __html: effectiveHtml }}
                      />
                    </div>
                  </div>
                ) : target === "txt" ? (
                  <div className="min-h-[440px] flex-1 overflow-auto p-5 text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-700 dark:text-zinc-200">
                    {previewText}
                  </div>
                ) : (
                  <pre className="min-h-[440px] flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
                    {previewText}
                  </pre>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[330px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
              <FileText className="h-3.5 w-3.5 text-orange-500" />
              <span>{t.docs.convertTitle}</span>
            </div>
            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {file.name}
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {t.docs.openDocxHint}
            </p>
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-500">
              {t.docs.targetFormat}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {availableTargets.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setTarget(fmt)}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all",
                    target === fmt
                      ? "border-orange-500 bg-orange-500/10 text-orange-700 ring-1 ring-orange-500/30 dark:border-orange-400 dark:text-orange-300"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                  )}
                >
                  {FORMAT_LABELS[fmt]}
                </button>
              ))}
            </div>
          </div>

          {/* Smart AI Convert (Gemini 2.5 Flash) */}
          {canUseAi && (
            <div className="space-y-2.5 rounded-xl border border-zinc-200/90 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/70">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                  <Sparkles className="h-3.5 w-3.5 text-orange-500" />
                  <span>{t.docs.aiCardTitle}</span>
                </span>
                {serverAiReady && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Ready
                  </span>
                )}
              </div>

              {serverAiReady ? (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {t.docs.aiReady}
                </p>
              ) : showKeyInput ? (
                <div className="space-y-1.5">
                  <input
                    type="password"
                    value={sessionApiKey}
                    onChange={(e) => setSessionApiKey(e.target.value)}
                    placeholder={t.docs.aiKeyPlaceholder}
                    autoComplete="off"
                    className="h-8 w-full rounded-lg border border-zinc-200 bg-white px-2.5 font-mono text-[11px] outline-none focus:border-orange-500 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  <p className="text-[10.5px] leading-snug text-zinc-500">
                    {t.docs.aiKeyHint}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowKeyInput(true)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 hover:text-orange-600 dark:text-zinc-400 dark:hover:text-orange-400"
                >
                  <KeyRound className="h-3 w-3" />
                  <span>{t.docs.aiKeyPlaceholder}</span>
                </button>
              )}

              <button
                type="button"
                disabled={aiRunning || ocrRunning || loading}
                onClick={() => void handleRunAiConvert()}
                className="inline-flex h-8.5 w-full items-center justify-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 px-3 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 disabled:opacity-60 dark:border-orange-400/40 dark:text-orange-300"
              >
                {aiRunning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>{aiRunning ? t.docs.aiRunning : t.docs.aiRunBtn}</span>
              </button>

              {(sourceFormat === "pdf" || isImageSource) && (
                <button
                  type="button"
                  disabled={ocrRunning || aiRunning || loading}
                  onClick={() => void handleRunOfflineOcr()}
                  className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  {ocrRunning ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ScanText className="h-3 w-3" />
                  )}
                  <span>
                    {ocrRunning && ocrProgress
                      ? `${t.docs.ocrRunning} ${ocrProgress.page}/${ocrProgress.totalPages}`
                      : t.docs.ocrRunBtn}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 space-y-2 border-t border-zinc-200/90 bg-zinc-50/90 p-4 dark:border-zinc-800 dark:bg-zinc-900/80">
          <button
            type="button"
            disabled={isExporting || loading}
            onClick={() => void handleConvertDownload()}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950"
          >
            {isExporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>{t.docs.convertDownload}</span>
          </button>
          {(sourceFormat === "docx" || sourceFormat === "md" || sourceFormat === "html") && (
            <button
              type="button"
              disabled={loading}
              onClick={handlePrintVectorPdf}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Vector PDF</span>
            </button>
          )}
        </div>
      </aside>
    </main>
  );
});
