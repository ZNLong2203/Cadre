"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useState,
} from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Printer,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import {
  buildDocxFromMarkdown,
  buildDocxFromPdfPages,
  convertDocxArrayBuffer,
  htmlToMarkdown,
  htmlToPlainText,
  markdownToHtml,
  objectsToCsv,
  parseCsvToObjects,
  renderDocumentTextToPdfBytes,
} from "@/lib/doc-engine/doc-convert";
import { extractPdfTextByPage } from "@/lib/doc-engine/pdf-render";
import type { DocFormat } from "@/lib/doc-engine/types";
import type { WorkspaceExportHandle } from "@/lib/image-engine/types";
import { getFileExtension } from "@/lib/tool-routes";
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
  const { t } = useLocale();
  const sourceFormat = detectFormat(file);
  const availableTargets = TARGET_MAP[sourceFormat];

  const [target, setTarget] = useState<DocFormat>(availableTargets[0]);
  const [loading, setLoading] = useState(true);
  const [sourceText, setSourceText] = useState("");
  const [pdfPages, setPdfPages] = useState<Array<{ pageNumber: number; lines: string[] }>>([]);
  const [previewText, setPreviewText] = useState("");
  const [previewHtml, setPreviewHtml] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setTarget(TARGET_MAP[detectFormat(file)][0]);
  }, [file]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const load = async () => {
      const fmt = detectFormat(file);
      if (fmt === "docx") {
        const res = await convertDocxArrayBuffer(await file.arrayBuffer());
        if (cancelled) return;
        setSourceText(res.markdown);
        setPreviewHtml(res.html);
        setPdfPages([]);
      } else if (fmt === "pdf") {
        const pages = await extractPdfTextByPage(file);
        if (cancelled) return;
        setPdfPages(pages);
        const joined = pages.map((p) => p.lines.join("\n")).join("\n\n---\n\n");
        setSourceText(joined);
        setPreviewHtml("");
      } else {
        const txt = await file.text();
        if (cancelled) return;
        setSourceText(txt);
        setPreviewHtml(fmt === "html" ? txt : "");
        setPdfPages([]);
      }
    };

    void load().finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [file]);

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
      const html = sourceFormat === "docx" ? previewHtml : markdownToHtml(sourceText);
      setPreviewText(html);
    } else if (target === "md") {
      setPreviewText(
        sourceFormat === "html" ? htmlToMarkdown(sourceText) : sourceText
      );
    } else if (target === "txt") {
      setPreviewText(
        sourceFormat === "html"
          ? htmlToPlainText(sourceText)
          : sourceFormat === "docx"
            ? htmlToPlainText(previewHtml || markdownToHtml(sourceText))
            : sourceText
      );
    } else {
      setPreviewText(sourceText);
    }
  }, [loading, sourceFormat, target, sourceText, previewHtml]);

  const baseName = file.name.replace(/\.[^.]+$/, "") || "document";

  const handleConvertDownload = useCallback(async () => {
    setIsExporting(true);
    onExportingChange?.(true);
    try {
      if (target === "pdf") {
        const bytes = await renderDocumentTextToPdfBytes(baseName, sourceText);
        downloadBlob(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), `${baseName}.pdf`);
      } else if (target === "docx") {
        const bytes =
          sourceFormat === "pdf" && pdfPages.length > 0
            ? await buildDocxFromPdfPages(pdfPages, baseName)
            : await buildDocxFromMarkdown(sourceText, baseName);
        downloadBlob(
          new Blob([new Uint8Array(bytes)], {
            type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          }),
          `${baseName}.docx`
        );
      } else if (target === "html") {
        const body = sourceFormat === "docx" ? previewHtml : markdownToHtml(sourceText);
        const docHtml = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8" />\n<title>${baseName}</title>\n</head>\n<body>\n${body}\n</body>\n</html>`;
        downloadBlob(new Blob([docHtml], { type: "text/html;charset=utf-8" }), `${baseName}.html`);
      } else if (target === "json") {
        downloadBlob(new Blob([previewText], { type: "application/json;charset=utf-8" }), `${baseName}.json`);
      } else if (target === "csv") {
        downloadBlob(new Blob([previewText], { type: "text/csv;charset=utf-8" }), `${baseName}.csv`);
      } else if (target === "md") {
        downloadBlob(new Blob([previewText], { type: "text/markdown;charset=utf-8" }), `${baseName}.md`);
      } else {
        downloadBlob(new Blob([previewText], { type: "text/plain;charset=utf-8" }), `${baseName}.txt`);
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

  const handlePrintVectorPdf = () => {
    const bodyHtml =
      sourceFormat === "docx" ? previewHtml : markdownToHtml(sourceText);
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
  @page { margin: 18mm; }
  body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #18181b; line-height: 1.6; font-size: 11pt; }
  h1 { font-size: 20pt; margin: 0 0 12px; }
  h2 { font-size: 15pt; margin: 18px 0 8px; }
  h3 { font-size: 12.5pt; margin: 14px 0 6px; }
  p { margin: 0 0 10px; }
  ul, ol { margin: 0 0 12px; padding-left: 20px; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; }
  th, td { border: 1px solid #d4d4d8; padding: 6px 8px; text-align: left; }
  code { font-family: ui-monospace, Menlo, monospace; background: #f4f4f5; padding: 1px 4px; border-radius: 3px; font-size: 10pt; }
  pre { background: #f4f4f5; padding: 10px; border-radius: 6px; overflow-x: auto; }
  img { max-width: 100%; height: auto; }
</style>
</head>
<body>${bodyHtml}</body>
</html>`);
    doc.close();
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => iframe.remove(), 1500);
  };

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <section className="studio-dot-grid flex-1 overflow-y-auto p-4 sm:p-6">
        {loading ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-zinc-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>{t.common.processing}</span>
          </div>
        ) : (
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Source card */}
            <div className="flex flex-col overflow-hidden rounded-xl border border-zinc-200/85 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between border-b border-zinc-200/80 px-4 py-2.5 text-xs dark:border-zinc-800">
                <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                  {t.docs.sourceLabel}: {FORMAT_LABELS[sourceFormat]}
                </span>
                <span className="truncate font-mono text-[11px] text-zinc-400">
                  {file.name}
                </span>
              </div>
              <textarea
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                spellCheck={false}
                className="min-h-[380px] flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-zinc-800 outline-none dark:text-zinc-200"
              />
            </div>

            {/* Converted preview */}
            <div className="flex flex-col overflow-hidden rounded-xl border border-zinc-200/85 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-center justify-between border-b border-zinc-200/80 px-4 py-2.5 text-xs dark:border-zinc-800">
                <span className="font-semibold text-orange-600 dark:text-orange-400">
                  → {FORMAT_LABELS[target]}
                </span>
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
              {target === "html" ? (
                <div
                  className="prose prose-sm dark:prose-invert max-h-[420px] flex-1 overflow-y-auto p-4 text-xs leading-relaxed"
                  dangerouslySetInnerHTML={{
                    __html: sourceFormat === "docx" ? previewHtml : markdownToHtml(sourceText),
                  }}
                />
              ) : (
                <pre className="min-h-[380px] max-h-[480px] flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
                  {previewText}
                </pre>
              )}
            </div>
          </div>
        )}
      </section>

      <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[320px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
        <div className="flex-1 space-y-4 p-4">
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
