"use client";

import { renderAllPdfPagesToBlobs } from "@/lib/doc-engine/pdf-render";

export interface OcrProgress {
  page: number;
  totalPages: number;
  status: string;
  pageProgress: number;
}

/**
 * Runs offline in-browser OCR (English + Vietnamese) using lazily imported tesseract.js.
 * Zero network uploads after language traineddata is fetched by tesseract.js.
 */
export async function runOfflinePdfOcr(
  file: File,
  onProgress?: (info: OcrProgress) => void,
  lang = "eng+vie"
): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const pages = await renderAllPdfPagesToBlobs(file, 2, "image/png");
  if (pages.length === 0) return "";

  let activePage = 1;
  const worker = await createWorker(lang, 1, {
    logger: (m) => {
      onProgress?.({
        page: activePage,
        totalPages: pages.length,
        status: m.status || "recognizing",
        pageProgress: typeof m.progress === "number" ? m.progress : 0,
      });
    },
  });

  try {
    const sections: string[] = [];
    for (const p of pages) {
      activePage = p.pageNumber;
      onProgress?.({
        page: activePage,
        totalPages: pages.length,
        status: "recognizing",
        pageProgress: 0,
      });
      const result = await worker.recognize(p.blob);
      const text = result.data.text?.trim() ?? "";
      if (text) {
        sections.push(text);
      }
    }
    return sections.join("\n\n---\n\n");
  } finally {
    await worker.terminate().catch(() => {});
  }
}

/**
 * Runs offline OCR on a single image file (PNG/JPEG/WebP).
 */
export async function runOfflineImageOcr(
  file: File,
  onProgress?: (info: OcrProgress) => void,
  lang = "eng+vie"
): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(lang, 1, {
    logger: (m) => {
      onProgress?.({
        page: 1,
        totalPages: 1,
        status: m.status || "recognizing",
        pageProgress: typeof m.progress === "number" ? m.progress : 0,
      });
    },
  });
  try {
    const result = await worker.recognize(file);
    return result.data.text?.trim() ?? "";
  } finally {
    await worker.terminate().catch(() => {});
  }
}
