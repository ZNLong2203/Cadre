import { canvasToBlob, loadImageElement } from "@/lib/image-engine/transform";
import type { OutputFormat } from "@/lib/image-engine/types";
import { getExtensionForFormat } from "@/lib/utils/format";

export interface CompressOptions {
  format: OutputFormat;
  mode: "quality" | "target";
  quality: number; // 0.1..1.0
  targetKb: number; // e.g. 200
  maxEdge: number | null; // null = keep original
}

export interface CompressResult {
  blob: Blob;
  objectUrl: string;
  width: number;
  height: number;
  usedQuality: number;
}

export interface BatchSummary {
  count: number;
  completedCount: number;
  totalOriginalBytes: number;
  totalCompressedBytes: number;
  savedBytes: number;
  savedPercent: number;
}

export function computeConstrainedDimensions(
  srcW: number,
  srcH: number,
  maxEdge: number | null
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(srcW));
  const safeH = Math.max(1, Math.round(srcH));
  if (!maxEdge || maxEdge <= 0) {
    return { width: safeW, height: safeH };
  }
  const longest = Math.max(safeW, safeH);
  if (longest <= maxEdge) {
    return { width: safeW, height: safeH };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

/**
 * Binary-searches quality in [0.06, 0.98] (7 iterations) to find the highest
 * quality whose encoded byte length fits at or under targetBytes.
 */
export async function findQualityForTargetBytes(
  encodeAtQuality: (q: number) => Promise<number>,
  targetBytes: number,
  iterations = 7
): Promise<{ quality: number; sizeBytes: number }> {
  const safeTarget = Math.max(1, targetBytes);
  let low = 0.06;
  let high = 0.98;

  // Quick check at max quality first
  const highSize = await encodeAtQuality(high);
  if (highSize <= safeTarget) {
    return { quality: high, sizeBytes: highSize };
  }

  let bestFitQuality = low;
  let bestFitSize = await encodeAtQuality(low);
  let foundFit = bestFitSize <= safeTarget;

  for (let i = 0; i < iterations; i++) {
    const mid = (low + high) / 2;
    const size = await encodeAtQuality(mid);
    if (size <= safeTarget) {
      foundFit = true;
      bestFitQuality = mid;
      bestFitSize = size;
      low = mid;
    } else {
      high = mid;
    }
  }

  if (!foundFit) {
    return { quality: 0.06, sizeBytes: bestFitSize };
  }

  return {
    quality: Math.round(bestFitQuality * 100) / 100,
    sizeBytes: bestFitSize,
  };
}

export function computeBatchSummary(
  items: Array<{ originalSize: number; compressedSize: number | null }>
): BatchSummary {
  let totalOriginalBytes = 0;
  let totalCompressedBytes = 0;
  let completedCount = 0;

  for (const item of items) {
    if (item.compressedSize !== null && Number.isFinite(item.compressedSize)) {
      completedCount += 1;
      totalOriginalBytes += Math.max(0, item.originalSize);
      totalCompressedBytes += Math.max(0, item.compressedSize);
    }
  }

  const savedBytes = totalOriginalBytes - totalCompressedBytes;
  const savedPercent =
    totalOriginalBytes > 0 ? Math.round((savedBytes / totalOriginalBytes) * 100) : 0;

  return {
    count: items.length,
    completedCount,
    totalOriginalBytes,
    totalCompressedBytes,
    savedBytes,
    savedPercent,
  };
}

function drawProgressiveCanvas(
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  flattenWhite: boolean
): HTMLCanvasElement {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  let cur: HTMLCanvasElement = document.createElement("canvas");
  cur.width = srcW;
  cur.height = srcH;
  const curCtx = cur.getContext("2d");
  if (curCtx) {
    curCtx.imageSmoothingEnabled = true;
    curCtx.imageSmoothingQuality = "high";
    if (flattenWhite) {
      curCtx.fillStyle = "#ffffff";
      curCtx.fillRect(0, 0, srcW, srcH);
    }
    curCtx.drawImage(img, 0, 0, srcW, srcH);
  }

  let curW = srcW;
  let curH = srcH;

  while (curW * 0.5 > targetW && curH * 0.5 > targetH && curW > 2 && curH > 2) {
    const nextW = Math.max(targetW, Math.round(curW * 0.5));
    const nextH = Math.max(targetH, Math.round(curH * 0.5));
    const step = document.createElement("canvas");
    step.width = nextW;
    step.height = nextH;
    const sCtx = step.getContext("2d");
    if (sCtx) {
      sCtx.imageSmoothingEnabled = true;
      sCtx.imageSmoothingQuality = "high";
      sCtx.drawImage(cur, 0, 0, curW, curH, 0, 0, nextW, nextH);
    }
    cur = step;
    curW = nextW;
    curH = nextH;
  }

  if (curW === targetW && curH === targetH) {
    return cur;
  }

  const out = document.createElement("canvas");
  out.width = targetW;
  out.height = targetH;
  const oCtx = out.getContext("2d");
  if (oCtx) {
    oCtx.imageSmoothingEnabled = true;
    oCtx.imageSmoothingQuality = "high";
    if (flattenWhite) {
      oCtx.fillStyle = "#ffffff";
      oCtx.fillRect(0, 0, targetW, targetH);
    }
    oCtx.drawImage(cur, 0, 0, curW, curH, 0, 0, targetW, targetH);
  }
  return out;
}

export async function compressImageFile(
  file: File,
  options: CompressOptions
): Promise<CompressResult> {
  const srcUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(srcUrl);
    const { width, height } = computeConstrainedDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      options.maxEdge
    );

    const flattenWhite = options.format === "image/jpeg";
    const canvas = drawProgressiveCanvas(img, width, height, flattenWhite);

    if (options.format === "image/png") {
      const blob = await canvasToBlob(canvas, "image/png");
      return {
        blob,
        objectUrl: URL.createObjectURL(blob),
        width,
        height,
        usedQuality: 1,
      };
    }

    if (options.mode === "target" && options.targetKb > 0) {
      const targetBytes = Math.round(options.targetKb * 1024);
      const cache = new Map<number, Blob>();
      const encodeAt = async (q: number) => {
        const rounded = Math.round(q * 100) / 100;
        let blob = cache.get(rounded);
        if (!blob) {
          blob = await canvasToBlob(canvas, options.format, rounded);
          cache.set(rounded, blob);
        }
        return blob.size;
      };

      const best = await findQualityForTargetBytes(encodeAt, targetBytes);
      const finalBlob =
        cache.get(best.quality) ??
        (await canvasToBlob(canvas, options.format, best.quality));

      return {
        blob: finalBlob,
        objectUrl: URL.createObjectURL(finalBlob),
        width,
        height,
        usedQuality: best.quality,
      };
    }

    const q = Math.max(0.06, Math.min(1, options.quality));
    const blob = await canvasToBlob(canvas, options.format, q);
    return {
      blob,
      objectUrl: URL.createObjectURL(blob),
      width,
      height,
      usedQuality: q,
    };
  } finally {
    URL.revokeObjectURL(srcUrl);
  }
}

export function buildCompressedFilename(
  originalName: string,
  format: OutputFormat
): string {
  const lastDot = originalName.lastIndexOf(".");
  const base = (lastDot > 0 ? originalName.slice(0, lastDot) : originalName)
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "") || "image";
  const ext = getExtensionForFormat(format);
  return `${base}-compressed.${ext}`;
}

export async function createBatchZipBlob(
  items: Array<{ filename: string; blob: Blob }>
): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const seen = new Map<string, number>();

  for (const item of items) {
    let uniqueName = item.filename;
    const count = seen.get(item.filename) ?? 0;
    if (count > 0) {
      const dot = item.filename.lastIndexOf(".");
      uniqueName =
        dot > 0
          ? `${item.filename.slice(0, dot)}-${count + 1}${item.filename.slice(dot)}`
          : `${item.filename}-${count + 1}`;
    }
    seen.set(item.filename, count + 1);
    zip.file(uniqueName, item.blob);
  }

  return zip.generateAsync({ type: "blob" });
}
