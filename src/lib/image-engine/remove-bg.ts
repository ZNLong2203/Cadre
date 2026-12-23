export type AiBgModel = "isnet_quint8" | "isnet_fp16";

export type BackdropType = "transparent" | "solid" | "gradient" | "image";

export interface GradientBackdrop {
  id: string;
  label: string;
  css: string;
  stops: [string, string];
  angleDeg: number;
}

export const GRADIENT_BACKDROPS: GradientBackdrop[] = [
  {
    id: "studio-light",
    label: "Studio Light",
    css: "linear-gradient(135deg, #f4f4f5 0%, #d4d4d8 100%)",
    stops: ["#f4f4f5", "#d4d4d8"],
    angleDeg: 135,
  },
  {
    id: "slate-noir",
    label: "Slate Noir",
    css: "linear-gradient(135deg, #18181b 0%, #3f3f46 100%)",
    stops: ["#18181b", "#3f3f46"],
    angleDeg: 135,
  },
  {
    id: "ocean",
    label: "Ocean",
    css: "linear-gradient(135deg, #0284c7 0%, #0f172a 100%)",
    stops: ["#0284c7", "#0f172a"],
    angleDeg: 135,
  },
  {
    id: "sunset",
    label: "Warm Sunset",
    css: "linear-gradient(135deg, #fb923c 0%, #e11d48 100%)",
    stops: ["#fb923c", "#e11d48"],
    angleDeg: 135,
  },
  {
    id: "sage",
    label: "Soft Sage",
    css: "linear-gradient(135deg, #ecfdf5 0%, #6ee7b7 100%)",
    stops: ["#ecfdf5", "#6ee7b7"],
    angleDeg: 135,
  },
  {
    id: "sand",
    label: "Warm Sand",
    css: "linear-gradient(135deg, #fef3c7 0%, #f59e0b 100%)",
    stops: ["#fef3c7", "#f59e0b"],
    angleDeg: 135,
  },
];

export const SOLID_BACKDROPS = [
  "#ffffff",
  "#f4f4f5",
  "#18181b",
  "#000000",
  "#f97316",
  "#0284c7",
  "#10b981",
  "#e11d48",
] as const;

export function rgbToHex(rgb: [number, number, number]): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(rgb[0])}${toHex(rgb[1])}${toHex(rgb[2])}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 255,
    Number.isFinite(g) ? g : 255,
    Number.isFinite(b) ? b : 255,
  ];
}

function colorDistance(
  r: number,
  g: number,
  b: number,
  kr: number,
  kg: number,
  kb: number
): number {
  // Weighted Euclidean distance approximates human perception
  const dr = r - kr;
  const dg = g - kg;
  const db = b - kb;
  return Math.sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114);
}

/**
 * Pure pixel buffer smart color-key removal.
 * Supports contiguous edge-connected BFS flood fill (avoids punching holes in subjects)
 * or global chroma keying, with smooth alpha feathering along edge transitions.
 */
export function applySmartColorKeyToPixels(
  srcData: Uint8ClampedArray,
  width: number,
  height: number,
  keyRgb: [number, number, number],
  tolerance: number,
  feather: number,
  contiguous: boolean
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(srcData);
  const [kr, kg, kb] = keyRgb;
  const tol = Math.max(0, tolerance);
  const fth = Math.max(0, feather);
  const maxDist = tol + fth;
  const pixelCount = width * height;

  if (!contiguous) {
    for (let i = 0; i < pixelCount; i++) {
      const idx = i * 4;
      const dist = colorDistance(out[idx], out[idx + 1], out[idx + 2], kr, kg, kb);
      if (dist <= tol) {
        out[idx + 3] = 0;
      } else if (fth > 0 && dist < maxDist) {
        const ratio = (dist - tol) / fth;
        out[idx + 3] = Math.round(out[idx + 3] * ratio);
      }
    }
    return out;
  }

  // Contiguous edge-connected flood fill using BFS
  const visited = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);
  let head = 0;
  let tail = 0;

  const trySeed = (p: number) => {
    if (visited[p]) return;
    const idx = p * 4;
    const dist = colorDistance(out[idx], out[idx + 1], out[idx + 2], kr, kg, kb);
    if (dist <= tol) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  // Seed all 4 border edges
  for (let x = 0; x < width; x++) {
    trySeed(x);
    trySeed((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(y * width);
    trySeed(y * width + (width - 1));
  }

  while (head < tail) {
    const p = queue[head++];
    const idx = p * 4;
    out[idx + 3] = 0;

    const x = p % width;
    const y = (p - x) / width;

    const neighbors = [
      x > 0 ? p - 1 : -1,
      x < width - 1 ? p + 1 : -1,
      y > 0 ? p - width : -1,
      y < height - 1 ? p + width : -1,
    ];

    for (let n = 0; n < 4; n++) {
      const np = neighbors[n];
      if (np < 0 || visited[np]) continue;
      const nIdx = np * 4;
      const dist = colorDistance(
        out[nIdx],
        out[nIdx + 1],
        out[nIdx + 2],
        kr,
        kg,
        kb
      );
      if (dist <= tol) {
        visited[np] = 1;
        queue[tail++] = np;
      } else if (fth > 0 && dist < maxDist) {
        // Feather boundary pixel next to removed background
        const ratio = (dist - tol) / fth;
        out[nIdx + 3] = Math.round(Math.min(out[nIdx + 3], out[nIdx + 3] * ratio));
      }
    }
  }

  return out;
}

export function sampleCornerColor(img: HTMLImageElement): [number, number, number] {
  const canvas = document.createElement("canvas");
  const w = Math.min(64, img.naturalWidth || img.width);
  const h = Math.min(64, img.naturalHeight || img.height);
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [255, 255, 255];

  ctx.drawImage(img, 0, 0, w, h);
  // Sample a cohesive 3×3 patch near the top-left corner instead of averaging
  // opposing corners that may span sky and foreground.
  const startX = Math.min(Math.max(0, w - 3), 2);
  const startY = Math.min(Math.max(0, h - 3), 2);
  const patchW = Math.min(3, w - startX);
  const patchH = Math.min(3, h - startY);
  const data = ctx.getImageData(startX, startY, patchW, patchH).data;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  const count = patchW * patchH;
  for (let i = 0; i < data.length; i += 4) {
    rSum += data[i];
    gSum += data[i + 1];
    bSum += data[i + 2];
  }

  return [
    Math.round(rSum / count),
    Math.round(gSum / count),
    Math.round(bSum / count),
  ];
}

export function renderSmartKeyCutoutCanvas(
  img: HTMLImageElement,
  keyRgb: [number, number, number],
  tolerance: number,
  feather: number,
  contiguous: boolean
): HTMLCanvasElement {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const next = applySmartColorKeyToPixels(
    imageData.data,
    w,
    h,
    keyRgb,
    tolerance,
    feather,
    contiguous
  );
  ctx.putImageData(new ImageData(new Uint8ClampedArray(next), w, h), 0, 0);
  return canvas;
}

export async function runAiBackgroundRemoval(
  sourceBlob: Blob,
  model: AiBgModel,
  onProgress?: (info: { stage: string; percent: number }) => void
): Promise<Blob> {
  const { removeBackground } = await import("@imgly/background-removal");
  const result = await removeBackground(sourceBlob, {
    model,
    output: {
      format: "image/png",
      quality: 1,
    },
    progress: (key: string, current: number, total: number) => {
      if (!onProgress) return;
      const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;
      const stage = key.includes("fetch")
        ? "Downloading AI model"
        : key.includes("compute")
          ? "Segmenting subject"
          : "Preparing cutout";
      onProgress({ stage, percent: pct });
    },
  });
  return result;
}

export interface ComposeBackdropOptions {
  type: BackdropType;
  solidColor: string;
  gradientId: string;
  backdropImage?: HTMLImageElement | null;
  dropShadow: boolean;
}

export function composeBackdropCanvas(
  cutoutCanvas: HTMLCanvasElement,
  options: ComposeBackdropOptions
): HTMLCanvasElement {
  const w = cutoutCanvas.width;
  const h = cutoutCanvas.height;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) return out;

  if (options.type === "solid") {
    ctx.fillStyle = options.solidColor || "#ffffff";
    ctx.fillRect(0, 0, w, h);
  } else if (options.type === "gradient") {
    const preset =
      GRADIENT_BACKDROPS.find((g) => g.id === options.gradientId) ??
      GRADIENT_BACKDROPS[0];
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, preset.stops[0]);
    grad.addColorStop(1, preset.stops[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else if (options.type === "image" && options.backdropImage) {
    const bg = options.backdropImage;
    const bgW = bg.naturalWidth || bg.width;
    const bgH = bg.naturalHeight || bg.height;
    const scale = Math.max(w / bgW, h / bgH);
    const dw = bgW * scale;
    const dh = bgH * scale;
    ctx.drawImage(bg, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  if (options.dropShadow) {
    ctx.save();
    const blur = Math.max(12, Math.round(Math.min(w, h) * 0.032));
    ctx.shadowColor = "rgba(0, 0, 0, 0.36)";
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(blur * 0.35);
    ctx.drawImage(cutoutCanvas, 0, 0);
    ctx.restore();
  } else {
    ctx.drawImage(cutoutCanvas, 0, 0);
  }

  return out;
}
