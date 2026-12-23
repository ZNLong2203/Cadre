import {
  getEffectiveCropPixels,
  getRotatedDimensions,
} from "@/lib/image-engine/geometry";
import type {
  ExportOptions,
  LoadedImage,
  TransformState,
} from "@/lib/image-engine/types";

export function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = objectUrl;
  });
}

export async function createLoadedImageFromFile(file: File): Promise<LoadedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error("Invalid image dimensions");
    }
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      name: file.name || "pasted-image.png",
      mimeType: file.type || "image/png",
      size: file.size,
      width,
      height,
      objectUrl,
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export function renderOrientedCanvas(
  img: HTMLImageElement,
  state: Pick<TransformState, "baseRotation" | "straightenDeg" | "flipH" | "flipV">
): HTMLCanvasElement {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const totalDeg = state.baseRotation + state.straightenDeg;
  const { width: outW, height: outH } = getRotatedDimensions(srcW, srcH, totalDeg);

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((totalDeg * Math.PI) / 180);
  ctx.scale(state.flipH ? -1 : 1, state.flipV ? -1 : 1);
  ctx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();

  return canvas;
}

/**
 * Progressive 2x halving downscale keeps edges crisp when shrinking sharply.
 */
function progressiveResize(
  source: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dw: number,
  dh: number
): HTMLCanvasElement {
  let curCanvas: HTMLCanvasElement;
  let curW = sw;
  let curH = sh;

  // First extract crop region
  const extract = document.createElement("canvas");
  extract.width = Math.max(1, sw);
  extract.height = Math.max(1, sh);
  const extractCtx = extract.getContext("2d");
  if (extractCtx) {
    extractCtx.imageSmoothingEnabled = true;
    extractCtx.imageSmoothingQuality = "high";
    extractCtx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  curCanvas = extract;

  while (curW * 0.5 > dw && curH * 0.5 > dh && curW > 2 && curH > 2) {
    const nextW = Math.max(dw, Math.round(curW * 0.5));
    const nextH = Math.max(dh, Math.round(curH * 0.5));
    const step = document.createElement("canvas");
    step.width = nextW;
    step.height = nextH;
    const stepCtx = step.getContext("2d");
    if (stepCtx) {
      stepCtx.imageSmoothingEnabled = true;
      stepCtx.imageSmoothingQuality = "high";
      stepCtx.drawImage(curCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);
    }
    curCanvas = step;
    curW = nextW;
    curH = nextH;
  }

  return curCanvas;
}

export function renderTransformedCanvas(
  img: HTMLImageElement,
  state: TransformState
): HTMLCanvasElement {
  const oriented = renderOrientedCanvas(img, state);
  const { sx, sy, sw, sh } = getEffectiveCropPixels(
    oriented.width,
    oriented.height,
    state.crop,
    state.cropEnabled
  );

  const targetW = Math.max(1, Math.min(8192, Math.round(state.resizeWidth)));
  const targetH = Math.max(1, Math.min(8192, Math.round(state.resizeHeight)));

  const output = document.createElement("canvas");
  output.width = targetW;
  output.height = targetH;
  const ctx = output.getContext("2d");
  if (!ctx) return output;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (state.fitMode === "contain" && state.padColor && state.padColor !== "transparent") {
    ctx.fillStyle = state.padColor;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  if (state.fitMode === "stretch") {
    const pre = progressiveResize(oriented, sx, sy, sw, sh, targetW, targetH);
    ctx.drawImage(pre, 0, 0, pre.width, pre.height, 0, 0, targetW, targetH);
    return output;
  }

  if (state.fitMode === "contain") {
    const scale = Math.min(targetW / sw, targetH / sh);
    const drawW = Math.max(1, Math.round(sw * scale));
    const drawH = Math.max(1, Math.round(sh * scale));
    const dx = Math.round((targetW - drawW) / 2);
    const dy = Math.round((targetH - drawH) / 2);
    const pre = progressiveResize(oriented, sx, sy, sw, sh, drawW, drawH);
    ctx.drawImage(pre, 0, 0, pre.width, pre.height, dx, dy, drawW, drawH);
    return output;
  }

  // Cover mode: center-crop inside effective crop region to match target aspect
  const srcAspect = sw / sh;
  const dstAspect = targetW / targetH;
  let csx = sx;
  let csy = sy;
  let csw = sw;
  let csh = sh;

  if (srcAspect > dstAspect) {
    csw = Math.max(1, Math.round(sh * dstAspect));
    csx = sx + Math.round((sw - csw) / 2);
  } else if (srcAspect < dstAspect) {
    csh = Math.max(1, Math.round(sw / dstAspect));
    csy = sy + Math.round((sh - csh) / 2);
  }

  const pre = progressiveResize(oriented, csx, csy, csw, csh, targetW, targetH);
  ctx.drawImage(pre, 0, 0, pre.width, pre.height, 0, 0, targetW, targetH);
  return output;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(`Unable to encode canvas as ${format}`));
        }
      },
      format,
      quality
    );
  });
}

export async function exportTransformedBlob(
  img: HTMLImageElement,
  state: TransformState,
  options: ExportOptions
): Promise<{ blob: Blob; canvas: HTMLCanvasElement }> {
  const rendered = renderTransformedCanvas(img, state);

  let finalCanvas = rendered;
  if (options.format === "image/jpeg") {
    // Composite transparent pixels onto opaque background so JPEG never turns black
    const flattened = document.createElement("canvas");
    flattened.width = rendered.width;
    flattened.height = rendered.height;
    const fCtx = flattened.getContext("2d");
    if (fCtx) {
      fCtx.fillStyle =
        state.padColor && state.padColor !== "transparent" ? state.padColor : "#ffffff";
      fCtx.fillRect(0, 0, flattened.width, flattened.height);
      fCtx.drawImage(rendered, 0, 0);
    }
    finalCanvas = flattened;
  }

  const quality = options.format === "image/png" ? undefined : options.quality;
  const blob = await canvasToBlob(finalCanvas, options.format, quality);
  return { blob, canvas: finalCanvas };
}

export function detectAvifSupport(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const dataUrl = canvas.toDataURL("image/avif");
    return dataUrl.startsWith("data:image/avif");
  } catch {
    return false;
  }
}

export async function copyCanvasAsPngToClipboard(
  canvas: HTMLCanvasElement
): Promise<void> {
  if (
    typeof navigator === "undefined" ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== "function" ||
    typeof ClipboardItem === "undefined"
  ) {
    throw new Error("Clipboard image API not supported");
  }
  const pngBlob = await canvasToBlob(canvas, "image/png");
  await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
}
