import { canvasToBlob } from "@/lib/image-engine/transform";
import type { OutputFormat } from "@/lib/image-engine/types";

export type WatermarkAnchor =
  | "tl"
  | "tc"
  | "tr"
  | "ml"
  | "mc"
  | "mr"
  | "bl"
  | "bc"
  | "br";

export interface WatermarkConfig {
  type: "text" | "logo";
  text: string;
  color: string;
  fontSizePct: number; // relative to min(width, height) * 0.01 * fontSizePct
  opacity: number; // 0.05..1
  rotationDeg: number; // -90..90
  paddingPct: number; // 0..15
  layout: "single" | "tile";
  anchor: WatermarkAnchor;
  tileGapPct: number; // 10..60
}

export const DEFAULT_WATERMARK_CONFIG: WatermarkConfig = {
  type: "text",
  text: "© Cadre",
  color: "#ffffff",
  fontSizePct: 5,
  opacity: 0.72,
  rotationDeg: 0,
  paddingPct: 4,
  layout: "single",
  anchor: "br",
  tileGapPct: 28,
};

export function computeAnchorPosition(
  canvasW: number,
  canvasH: number,
  itemW: number,
  itemH: number,
  anchor: WatermarkAnchor,
  padding: number
): { x: number; y: number } {
  const safePad = Math.max(0, padding);
  let x = safePad;
  let y = safePad;

  if (anchor.endsWith("c")) {
    x = (canvasW - itemW) / 2;
  } else if (anchor.endsWith("r")) {
    x = canvasW - itemW - safePad;
  }

  if (anchor.startsWith("m")) {
    y = (canvasH - itemH) / 2;
  } else if (anchor.startsWith("b")) {
    y = canvasH - itemH - safePad;
  }

  return { x, y };
}

export function renderWatermarkCanvas(
  img: HTMLImageElement,
  config: WatermarkConfig,
  logoImg?: HTMLImageElement | null
): HTMLCanvasElement {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.drawImage(img, 0, 0, w, h);

  const minEdge = Math.min(w, h);
  const sizePx = Math.max(14, Math.round((minEdge * config.fontSizePct) / 100));
  const padPx = Math.round((minEdge * config.paddingPct) / 100);
  const rad = (config.rotationDeg * Math.PI) / 180;

  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, config.opacity));

  let itemW = sizePx;
  let itemH = sizePx;
  const textContent = config.text.trim() || "© Cadre";

  if (config.type === "logo" && logoImg) {
    const lRatio = (logoImg.naturalWidth || logoImg.width) / Math.max(1, logoImg.naturalHeight || logoImg.height);
    itemH = Math.max(20, sizePx * 2.2);
    itemW = Math.round(itemH * lRatio);
  } else {
    ctx.font = `700 ${sizePx}px Inter, system-ui, sans-serif`;
    const metrics = ctx.measureText(textContent);
    itemW = Math.max(1, Math.ceil(metrics.width));
    itemH = Math.max(1, Math.ceil(sizePx * 1.2));
  }

  const drawItem = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad);
    if (config.type === "logo" && logoImg) {
      ctx.drawImage(logoImg, -itemW / 2, -itemH / 2, itemW, itemH);
    } else {
      ctx.font = `700 ${sizePx}px Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0, 0, 0, 0.38)";
      ctx.shadowBlur = Math.max(2, Math.round(sizePx * 0.14));
      ctx.fillStyle = config.color || "#ffffff";
      ctx.fillText(textContent, 0, 0);
    }
    ctx.restore();
  };

  if (config.layout === "tile") {
    const gapPx = Math.max(sizePx * 1.5, (minEdge * config.tileGapPct) / 100);
    const stepX = Math.max(itemW + gapPx * 0.75, 80);
    const stepY = Math.max(itemH + gapPx, 80);
    for (let y = -h * 0.25; y < h * 1.25; y += stepY) {
      const rowOffset = Math.round((y / stepY) % 2) === 0 ? 0 : stepX / 2;
      for (let x = -w * 0.25; x < w * 1.25; x += stepX) {
        drawItem(x + rowOffset, y);
      }
    }
  } else {
    const pos = computeAnchorPosition(w, h, itemW, itemH, config.anchor, padPx);
    drawItem(pos.x + itemW / 2, pos.y + itemH / 2);
  }

  ctx.restore();
  return canvas;
}

export interface MockupBackdropPreset {
  id: string;
  label: string;
  stops: [string, string];
  css: string;
}

export const MOCKUP_BACKDROPS: MockupBackdropPreset[] = [
  { id: "graphite", label: "Graphite", stops: ["#27272a", "#09090b"], css: "linear-gradient(135deg, #27272a, #09090b)" },
  { id: "paper", label: "Paper", stops: ["#fafafa", "#e4e4e7"], css: "linear-gradient(135deg, #fafafa, #e4e4e7)" },
  { id: "sunset", label: "Sunset", stops: ["#fb923c", "#f43f5e"], css: "linear-gradient(135deg, #fb923c, #f43f5e)" },
  { id: "ocean", label: "Ocean", stops: ["#38bdf8", "#1d4ed8"], css: "linear-gradient(135deg, #38bdf8, #1d4ed8)" },
  { id: "emerald", label: "Emerald", stops: ["#34d399", "#0f766e"], css: "linear-gradient(135deg, #34d399, #0f766e)" },
  { id: "amber", label: "Amber", stops: ["#fde047", "#f97316"], css: "linear-gradient(135deg, #fde047, #f97316)" },
  { id: "mist", label: "Mist", stops: ["#e0f2fe", "#c7d2fe"], css: "linear-gradient(135deg, #e0f2fe, #c7d2fe)" },
  { id: "terracotta", label: "Clay", stops: ["#fca5a5", "#9a3412"], css: "linear-gradient(135deg, #fca5a5, #9a3412)" },
];

export type MockupRatio = "auto" | "16:9" | "4:3" | "1:1" | "4:5";
export type MockupChrome = "none" | "macos-dark" | "macos-light" | "glass";
export type MockupShadow = "none" | "soft" | "strong";

export interface MockupConfig {
  backdropId: string;
  ratio: MockupRatio;
  paddingPx: number;
  radiusPx: number;
  shadow: MockupShadow;
  chrome: MockupChrome;
  windowTitle: string;
}

export const DEFAULT_MOCKUP_CONFIG: MockupConfig = {
  backdropId: "sunset",
  ratio: "auto",
  paddingPx: 88,
  radiusPx: 20,
  shadow: "strong",
  chrome: "macos-dark",
  windowTitle: "preview.png",
};

export interface MockupLayout {
  canvasW: number;
  canvasH: number;
  frameX: number;
  frameY: number;
  frameW: number;
  frameH: number;
  chromeH: number;
  imgX: number;
  imgY: number;
  imgW: number;
  imgH: number;
}

export function computeMockupLayout(
  srcW: number,
  srcH: number,
  config: Pick<MockupConfig, "ratio" | "paddingPx" | "chrome">
): MockupLayout {
  const safeW = Math.max(1, Math.round(srcW));
  const safeH = Math.max(1, Math.round(srcH));
  const pad = Math.max(0, Math.round(config.paddingPx));
  const isMac = config.chrome === "macos-dark" || config.chrome === "macos-light";
  const chromeH = isMac ? Math.max(36, Math.round(Math.min(safeW, safeH) * 0.055)) : 0;

  const naturalFrameW = safeW;
  const naturalFrameH = safeH + chromeH;

  let canvasW = naturalFrameW + pad * 2;
  let canvasH = naturalFrameH + pad * 2;

  if (config.ratio !== "auto") {
    const [rw, rh] = config.ratio.split(":").map(Number);
    const targetAspect = rw / rh;
    const currentAspect = canvasW / canvasH;
    if (currentAspect < targetAspect) {
      canvasW = Math.round(canvasH * targetAspect);
    } else if (currentAspect > targetAspect) {
      canvasH = Math.round(canvasW / targetAspect);
    }
  }

  const maxAvailW = Math.max(1, canvasW - pad * 2);
  const maxAvailH = Math.max(1, canvasH - pad * 2);
  const scale = Math.min(maxAvailW / naturalFrameW, maxAvailH / naturalFrameH, 1);

  const imgW = Math.max(1, Math.round(safeW * scale));
  const imgH = Math.max(1, Math.round(safeH * scale));
  const scaledChromeH = Math.round(chromeH * scale);
  const frameW = imgW;
  const frameH = imgH + scaledChromeH;
  const frameX = Math.round((canvasW - frameW) / 2);
  const frameY = Math.round((canvasH - frameH) / 2);

  return {
    canvasW,
    canvasH,
    frameX,
    frameY,
    frameW,
    frameH,
    chromeH: scaledChromeH,
    imgX: frameX,
    imgY: frameY + scaledChromeH,
    imgW,
    imgH,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function renderMockupCanvas(
  img: HTMLImageElement,
  config: MockupConfig
): HTMLCanvasElement {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const layout = computeMockupLayout(srcW, srcH, config);

  const canvas = document.createElement("canvas");
  canvas.width = layout.canvasW;
  canvas.height = layout.canvasH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Gradient backdrop
  const preset =
    MOCKUP_BACKDROPS.find((b) => b.id === config.backdropId) ?? MOCKUP_BACKDROPS[0];
  const grad = ctx.createLinearGradient(0, 0, layout.canvasW, layout.canvasH);
  grad.addColorStop(0, preset.stops[0]);
  grad.addColorStop(1, preset.stops[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, layout.canvasW, layout.canvasH);

  // Subtle glass outer rim when chrome === "glass"
  const glassBorder =
    config.chrome === "glass" ? Math.max(10, Math.round(config.paddingPx * 0.16)) : 0;

  if (glassBorder > 0) {
    ctx.save();
    drawRoundedRect(
      ctx,
      layout.frameX - glassBorder,
      layout.frameY - glassBorder,
      layout.frameW + glassBorder * 2,
      layout.frameH + glassBorder * 2,
      config.radiusPx + glassBorder
    );
    ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Drop shadow behind window frame
  if (config.shadow !== "none") {
    ctx.save();
    const isStrong = config.shadow === "strong";
    ctx.shadowColor = isStrong ? "rgba(0, 0, 0, 0.42)" : "rgba(0, 0, 0, 0.22)";
    ctx.shadowBlur = isStrong ? 64 : 28;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = isStrong ? 28 : 12;
    drawRoundedRect(
      ctx,
      layout.frameX,
      layout.frameY,
      layout.frameW,
      layout.frameH,
      config.radiusPx
    );
    ctx.fillStyle = "#000000";
    ctx.fill();
    ctx.restore();
  }

  // Clipped frame content
  ctx.save();
  drawRoundedRect(
    ctx,
    layout.frameX,
    layout.frameY,
    layout.frameW,
    layout.frameH,
    config.radiusPx
  );
  ctx.clip();

  if (layout.chromeH > 0) {
    const isDark = config.chrome === "macos-dark";
    ctx.fillStyle = isDark ? "#1c1c1e" : "#f4f4f5";
    ctx.fillRect(layout.frameX, layout.frameY, layout.frameW, layout.chromeH);

    // Subtle divider
    ctx.fillStyle = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
    ctx.fillRect(layout.frameX, layout.frameY + layout.chromeH - 1, layout.frameW, 1);

    // Traffic lights
    const dotR = Math.max(5, Math.round(layout.chromeH * 0.17));
    const dotY = layout.frameY + layout.chromeH / 2;
    const dotStart = layout.frameX + dotR * 2.6;
    const dotGap = dotR * 3.1;
    const colors = ["#ff5f57", "#febc2e", "#28c840"];
    colors.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(dotStart + i * dotGap, dotY, dotR, 0, Math.PI * 2);
      ctx.fill();
    });

    // Centered window title
    if (config.windowTitle.trim()) {
      ctx.fillStyle = isDark ? "rgba(255,255,255,0.58)" : "rgba(24,24,27,0.6)";
      ctx.font = `500 ${Math.max(12, Math.round(layout.chromeH * 0.34))}px Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        config.windowTitle.trim(),
        layout.frameX + layout.frameW / 2,
        dotY
      );
    }
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, layout.imgX, layout.imgY, layout.imgW, layout.imgH);
  ctx.restore();

  return canvas;
}

export async function stripMetadataToBlob(
  img: HTMLImageElement,
  format: OutputFormat,
  quality = 0.92
): Promise<Blob> {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    if (format === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
  }
  return canvasToBlob(canvas, format, format === "image/png" ? undefined : quality);
}
