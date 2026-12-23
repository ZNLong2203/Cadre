import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import type {
  PdfOrientation,
  PdfPageNumberFormat,
  PdfPageNumberPosition,
  PdfPageSize,
} from "@/lib/doc-engine/types";

/**
 * Parses 1-indexed page ranges like "1-3, 5, 8-10" into sorted, unique 0-indexed numbers.
 */
export function parsePageRange(input: string, totalPages: number): number[] {
  if (totalPages <= 0 || !input.trim()) return [];
  const result = new Set<number>();
  const parts = input.split(/[,;\s]+/);

  for (const raw of parts) {
    const token = raw.trim();
    if (!token) continue;
    const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const a = Number.parseInt(rangeMatch[1], 10);
      const b = Number.parseInt(rangeMatch[2], 10);
      const start = Math.max(1, Math.min(a, b));
      const end = Math.min(totalPages, Math.max(a, b));
      for (let p = start; p <= end; p++) {
        result.add(p - 1);
      }
      continue;
    }
    const single = Number.parseInt(token, 10);
    if (Number.isFinite(single) && single >= 1 && single <= totalPages) {
      result.add(single - 1);
    }
  }

  return Array.from(result).sort((a, b) => a - b);
}

export class EncryptedPdfError extends Error {
  constructor() {
    super("PDF_ENCRYPTED");
    this.name = "EncryptedPdfError";
  }
}

async function loadEditablePdf(
  bytes: ArrayBuffer | Uint8Array
): Promise<PDFDocument> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  if (doc.isEncrypted) {
    throw new EncryptedPdfError();
  }
  return doc;
}

export async function getPdfPageCount(
  bytes: ArrayBuffer | Uint8Array
): Promise<number> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
}

export async function mergePdfBuffers(
  buffers: Array<ArrayBuffer | Uint8Array>
): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  for (const buf of buffers) {
    const src = await loadEditablePdf(buf);
    const copied = await merged.copyPages(src, src.getPageIndices());
    for (const page of copied) {
      merged.addPage(page);
    }
  }
  return merged.save();
}

export async function organizePdfBuffer(
  buffer: ArrayBuffer | Uint8Array,
  pages: Array<{ sourceIndex: number; rotation: 0 | 90 | 180 | 270 }>
): Promise<Uint8Array> {
  const src = await loadEditablePdf(buffer);
  const total = src.getPageCount();
  const out = await PDFDocument.create();

  for (const item of pages) {
    if (item.sourceIndex < 0 || item.sourceIndex >= total) continue;
    const [copied] = await out.copyPages(src, [item.sourceIndex]);
    const currentRot = copied.getRotation().angle;
    const nextRot = ((currentRot + item.rotation) % 360 + 360) % 360;
    copied.setRotation(degrees(nextRot));
    out.addPage(copied);
  }

  return out.save();
}

export async function splitPdfToSinglePages(
  buffer: ArrayBuffer | Uint8Array
): Promise<Array<{ pageNumber: number; bytes: Uint8Array }>> {
  const src = await loadEditablePdf(buffer);
  const count = src.getPageCount();
  const results: Array<{ pageNumber: number; bytes: Uint8Array }> = [];

  for (let i = 0; i < count; i++) {
    const out = await PDFDocument.create();
    const [page] = await out.copyPages(src, [i]);
    out.addPage(page);
    results.push({ pageNumber: i + 1, bytes: await out.save() });
  }

  return results;
}

const PAGE_DIMS_PT: Record<Exclude<PdfPageSize, "fit">, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

export async function imagesToPdfBytes(
  images: Array<{ bytes: Uint8Array; mimeType: "image/png" | "image/jpeg" }>,
  options: {
    pageSize: PdfPageSize;
    orientation: PdfOrientation;
    marginPt: number;
  }
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const margin = Math.max(0, options.marginPt);

  for (const item of images) {
    const embedded =
      item.mimeType === "image/png"
        ? await pdf.embedPng(item.bytes)
        : await pdf.embedJpg(item.bytes);

    let pageW: number;
    let pageH: number;
    if (options.pageSize === "fit") {
      pageW = embedded.width + margin * 2;
      pageH = embedded.height + margin * 2;
    } else {
      const [baseW, baseH] = PAGE_DIMS_PT[options.pageSize];
      if (options.orientation === "landscape") {
        pageW = baseH;
        pageH = baseW;
      } else {
        pageW = baseW;
        pageH = baseH;
      }
    }

    const page = pdf.addPage([pageW, pageH]);
    const availW = Math.max(1, pageW - margin * 2);
    const availH = Math.max(1, pageH - margin * 2);
    const scale = Math.min(availW / embedded.width, availH / embedded.height);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;

    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  return pdf.save();
}

function formatPageLabel(
  current: number,
  total: number,
  format: PdfPageNumberFormat
): string {
  if (format === "of") return `Page ${current} of ${total}`;
  if (format === "plain") return String(current);
  return `${current} / ${total}`;
}

export async function stampPdfBuffer(
  buffer: ArrayBuffer | Uint8Array,
  options: {
    watermarkPngBytes?: Uint8Array | null;
    getWatermarkPngBytes?: (widthPt: number, heightPt: number) => Promise<Uint8Array | null>;
    watermarkOpacity?: number;
    pageNumbers: boolean;
    pageNumberPosition: PdfPageNumberPosition;
    pageNumberFormat: PdfPageNumberFormat;
  }
): Promise<Uint8Array> {
  const doc = await loadEditablePdf(buffer);
  const pages = doc.getPages();
  const total = pages.length;

  const staticWmImage =
    options.watermarkPngBytes && options.watermarkPngBytes.byteLength > 0
      ? await doc.embedPng(options.watermarkPngBytes)
      : null;

  const dynamicWmCache = new Map<string, Awaited<ReturnType<typeof doc.embedPng>> | null>();

  const font = options.pageNumbers
    ? await doc.embedFont(StandardFonts.Helvetica)
    : null;

  for (let i = 0; i < total; i++) {
    const page = pages[i];
    const { width, height } = page.getSize();

    let wmImage = staticWmImage;
    if (!wmImage && options.getWatermarkPngBytes) {
      const key = `${Math.round(width)}x${Math.round(height)}`;
      if (dynamicWmCache.has(key)) {
        wmImage = dynamicWmCache.get(key) ?? null;
      } else {
        const bytes = await options.getWatermarkPngBytes(width, height);
        const embedded = bytes && bytes.byteLength > 0 ? await doc.embedPng(bytes) : null;
        dynamicWmCache.set(key, embedded);
        wmImage = embedded;
      }
    }

    if (wmImage) {
      page.drawImage(wmImage, {
        x: 0,
        y: 0,
        width,
        height,
        opacity: options.watermarkOpacity ?? 1,
      });
    }

    if (font && options.pageNumbers) {
      const label = formatPageLabel(i + 1, total, options.pageNumberFormat);
      const fontSize = 10;
      const textWidth = font.widthOfTextAtSize(label, fontSize);
      const pad = 24;
      let x = (width - textWidth) / 2;
      let y = pad;

      if (options.pageNumberPosition === "bottom-left") {
        x = pad;
        y = pad;
      } else if (options.pageNumberPosition === "bottom-right") {
        x = width - textWidth - pad;
        y = pad;
      } else if (options.pageNumberPosition === "top-right") {
        x = width - textWidth - pad;
        y = height - pad - fontSize;
      }

      page.drawText(label, {
        x,
        y,
        size: fontSize,
        font,
        color: rgb(0.28, 0.28, 0.32),
      });
    }
  }

  return doc.save();
}

/**
 * Generates a crisp multi-page sample PDF completely offline for 1-click demos and tests.
 */
export async function generateSamplePdfBytes(pageCount = 3): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const titles = [
    "Cadre Document Studio",
    "Batch Workflows & Layout",
    "Privacy-First Architecture",
  ];
  const subtitles = [
    "Sample Page 1 — Overview",
    "Sample Page 2 — Organize & Convert",
    "Sample Page 3 — Watermark & Export",
  ];
  const bullets = [
    [
      "Merge multiple PDF files in any sequence.",
      "Reorder, rotate, delete, or extract selected pages.",
      "Export crisp high-DPI PNG, JPEG, or WebP page renders.",
      "Stamp Unicode watermarks and automatic page numbers.",
    ],
    [
      "Convert Word (.docx), Markdown, HTML, CSV, and JSON.",
      "Turn batches of images into formatted A4 or Letter PDFs.",
      "Send any rendered PDF page straight into the Image Studio.",
      "Download split pages or converted sets in a single ZIP.",
    ],
    [
      "All processing runs natively inside your browser tab.",
      "Zero external uploads, zero accounts, zero watermarks.",
      "Works smoothly across light and dark studio themes.",
      "Open-source under the MIT License.",
    ],
  ];

  const total = Math.max(1, pageCount);
  for (let i = 0; i < total; i++) {
    const page = doc.addPage([595.28, 841.89]);
    const { width, height } = page.getSize();

    // Top monochrome banner
    page.drawRectangle({
      x: 0,
      y: height - 150,
      width,
      height: 150,
      color: rgb(0.09, 0.09, 0.11),
    });

    // Vermilion accent bar
    page.drawRectangle({
      x: 48,
      y: height - 46,
      width: 28,
      height: 4,
      color: rgb(0.98, 0.45, 0.09),
    });

    page.drawText(titles[i % titles.length], {
      x: 48,
      y: height - 92,
      size: 28,
      font: fontBold,
      color: rgb(0.98, 0.98, 0.98),
    });

    page.drawText(subtitles[i % subtitles.length], {
      x: 48,
      y: height - 122,
      size: 13,
      font: fontRegular,
      color: rgb(0.71, 0.71, 0.75),
    });

    // Body bullets
    const pageBullets = bullets[i % bullets.length];
    page.drawText("Key Highlights", {
      x: 48,
      y: height - 210,
      size: 16,
      font: fontBold,
      color: rgb(0.09, 0.09, 0.11),
    });

    pageBullets.forEach((line, idx) => {
      const y = height - 250 - idx * 36;
      page.drawCircle({
        x: 56,
        y: y + 4,
        size: 3.5,
        color: rgb(0.98, 0.45, 0.09),
      });
      page.drawText(line, {
        x: 72,
        y,
        size: 12.5,
        font: fontRegular,
        color: rgb(0.24, 0.24, 0.28),
      });
    });

    // Subtle visual card
    page.drawRectangle({
      x: 48,
      y: 120,
      width: width - 96,
      height: 220,
      color: rgb(0.96, 0.96, 0.97),
      borderColor: rgb(0.89, 0.89, 0.91),
      borderWidth: 1,
    });
    page.drawText(`PAGE ${i + 1} OF ${total}`, {
      x: 72,
      y: 255,
      size: 14,
      font: fontBold,
      color: rgb(0.45, 0.45, 0.5),
    });
    page.drawText(
      "Try reordering, rotating, splitting, watermarking, or converting this sample PDF.",
      {
        x: 72,
        y: 222,
        size: 11.5,
        font: fontRegular,
        color: rgb(0.35, 0.35, 0.4),
      }
    );

    // Footer line
    page.drawText(`Cadre Sample PDF  ·  ${i + 1} / ${total}`, {
      x: 48,
      y: 44,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.55, 0.55, 0.6),
    });
  }

  return doc.save();
}
