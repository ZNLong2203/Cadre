"use client";

import type { PdfWatermarkConfig } from "@/lib/doc-engine/types";
import { canvasToBlob } from "@/lib/image-engine/transform";

async function getPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }
  return pdfjs;
}

export interface PdfThumbnail {
  pageIndex: number;
  dataUrl: string;
  width: number;
  height: number;
}

export async function renderPdfThumbnails(
  file: File | ArrayBuffer | Uint8Array,
  maxThumbWidth = 280,
  limitPages?: number,
  signal?: AbortSignal
): Promise<PdfThumbnail[]> {
  const pdfjs = await getPdfJs();
  const data =
    file instanceof File
      ? new Uint8Array(await file.arrayBuffer())
      : file instanceof Uint8Array
        ? file
        : new Uint8Array(file);

  const loadingTask = pdfjs.getDocument({ data });
  const abortHandler = () => {
    void loadingTask.destroy();
  };
  signal?.addEventListener("abort", abortHandler, { once: true });

  try {
    const pdf = await loadingTask.promise;
    const count = limitPages ? Math.min(pdf.numPages, limitPages) : pdf.numPages;
    const thumbs: PdfThumbnail[] = [];

    for (let i = 1; i <= count; i++) {
      if (signal?.aborted) break;
      const page = await pdf.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(1.5, maxThumbWidth / Math.max(1, baseViewport.width));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      }

      thumbs.push({
        pageIndex: i - 1,
        dataUrl: canvas.toDataURL("image/jpeg", 0.82),
        width: Math.round(baseViewport.width),
        height: Math.round(baseViewport.height),
      });
    }

    return thumbs;
  } finally {
    signal?.removeEventListener("abort", abortHandler);
    await loadingTask.destroy().catch(() => {});
  }
}

export async function renderPdfPageToBlob(
  file: File,
  pageIndex: number,
  scale = 2,
  format: "image/png" | "image/jpeg" | "image/webp" = "image/png",
  quality = 0.92
): Promise<{ blob: Blob; width: number; height: number }> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  try {
    const pdf = await loadingTask.promise;
    const page = await pdf.getPage(Math.max(1, Math.min(pdf.numPages, pageIndex + 1)));
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    }

    const blob = await canvasToBlob(canvas, format, format === "image/png" ? undefined : quality);
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

/**
 * Opens the PDF once and renders all pages sequentially with live progress,
 * avoiding repeated full-file parsing during batch ZIP exports.
 */
export async function renderAllPdfPagesToBlobs(
  file: File,
  scale = 2,
  format: "image/png" | "image/jpeg" | "image/webp" = "image/png",
  quality = 0.92,
  onProgress?: (done: number, total: number) => void
): Promise<Array<{ pageNumber: number; blob: Blob; width: number; height: number }>> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  try {
    const pdf = await loadingTask.promise;
    const total = pdf.numPages;
    const out: Array<{ pageNumber: number; blob: Blob; width: number; height: number }> = [];

    for (let i = 1; i <= total; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      }

      const blob = await canvasToBlob(canvas, format, format === "image/png" ? undefined : quality);
      out.push({ pageNumber: i, blob, width: canvas.width, height: canvas.height });
      onProgress?.(i, total);
    }

    return out;
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

export async function extractPdfTextByPage(
  file: File
): Promise<Array<{ pageNumber: number; lines: string[] }>> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });
  try {
    const pdf = await loadingTask.promise;
    const pages: Array<{ pageNumber: number; lines: string[] }> = [];

    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const textContent = await page.getTextContent();
      const rows = new Map<number, Array<{ x: number; text: string }>>();

      for (const item of textContent.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const yBucket = Math.round(item.transform[5] / 4) * 4;
        const list = rows.get(yBucket) ?? [];
        list.push({ x: item.transform[4], text: item.str });
        rows.set(yBucket, list);
      }

      // Sort top-to-bottom (descending PDF Y coordinate)
      const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
      const lines = sortedYs.map((y) => {
        const cells = (rows.get(y) ?? []).sort((a, b) => a.x - b.x);
        return cells.map((c) => c.text).join(" ").replace(/\s+/g, " ").trim();
      });

      pages.push({ pageNumber: p, lines: lines.filter(Boolean) });
    }

    return pages;
  } finally {
    await loadingTask.destroy().catch(() => {});
  }
}

/**
 * Renders the PDF watermark text onto a transparent PNG canvas so Vietnamese
 * diacritics and any Unicode script render crisply without pdf-lib WinAnsi errors.
 */
export async function renderWatermarkOverlayPng(
  widthPx: number,
  heightPx: number,
  config: PdfWatermarkConfig
): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(100, Math.round(widthPx));
  canvas.height = Math.max(100, Math.round(heightPx));
  const ctx = canvas.getContext("2d");
  if (!ctx) return new Uint8Array();

  const text = config.text.trim();
  if (!config.enabled || !text) return new Uint8Array();

  const rad = (config.angle * Math.PI) / 180;
  const fontSize = Math.max(16, Math.round(config.fontSize * (canvas.width / 595)));

  ctx.save();
  ctx.fillStyle = config.color || "#dc2626";
  ctx.font = `700 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.globalAlpha = Math.max(0.05, Math.min(0.95, config.opacity));

  if (config.tiled) {
    const metrics = ctx.measureText(text);
    const stepX = Math.max(metrics.width + fontSize * 1.8, canvas.width * 0.42);
    const stepY = Math.max(fontSize * 3.6, canvas.height * 0.22);
    for (let y = -canvas.height * 0.25; y < canvas.height * 1.25; y += stepY) {
      const offset = Math.round(y / stepY) % 2 === 0 ? 0 : stepX / 2;
      for (let x = -canvas.width * 0.25; x < canvas.width * 1.25; x += stepX) {
        ctx.save();
        ctx.translate(x + offset, y);
        ctx.rotate(rad);
        ctx.fillText(text, 0, 0);
        ctx.restore();
      }
    }
  } else {
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(rad);
    ctx.fillText(text, 0, 0);
  }

  ctx.restore();

  const blob = await canvasToBlob(canvas, "image/png");
  return new Uint8Array(await blob.arrayBuffer());
}
