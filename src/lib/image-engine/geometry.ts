import type { CropHandle, CropRect } from "@/lib/image-engine/types";

const MIN_NORM_SIZE = 0.02;
const DEFAULT_MIN_PX = 24;

export interface Dimensions {
  width: number;
  height: number;
}

export interface PixelRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export function normalizeDegrees(deg: number): number {
  const mod = ((deg % 360) + 360) % 360;
  return mod === 360 ? 0 : mod;
}

export function getRotatedDimensions(
  srcW: number,
  srcH: number,
  totalDeg: number
): Dimensions {
  const safeW = Math.max(1, srcW);
  const safeH = Math.max(1, srcH);
  const rad = (totalDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    width: Math.max(1, Math.round(safeW * cos + safeH * sin)),
    height: Math.max(1, Math.round(safeW * sin + safeH * cos)),
  };
}

export function computeCenteredCropForAspect(
  boundsW: number,
  boundsH: number,
  aspectRatio: number
): CropRect {
  if (boundsW <= 0 || boundsH <= 0 || aspectRatio <= 0) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }

  const boundsAspect = boundsW / boundsH;
  if (boundsAspect > aspectRatio) {
    // Container is wider than target aspect: use full height
    const cropW = Math.min(1, (boundsH * aspectRatio) / boundsW);
    return {
      x: (1 - cropW) / 2,
      y: 0,
      width: cropW,
      height: 1,
    };
  }

  // Container is taller than target aspect: use full width
  const cropH = Math.min(1, boundsW / aspectRatio / boundsH);
  return {
    x: 0,
    y: (1 - cropH) / 2,
    width: 1,
    height: cropH,
  };
}

export function clampCropRect(crop: CropRect): CropRect {
  const width = Math.min(1, Math.max(MIN_NORM_SIZE, crop.width));
  const height = Math.min(1, Math.max(MIN_NORM_SIZE, crop.height));
  const x = Math.min(1 - width, Math.max(0, crop.x));
  const y = Math.min(1 - height, Math.max(0, crop.y));
  return { x, y, width, height };
}

export function moveCropRect(
  startCrop: CropRect,
  deltaNormX: number,
  deltaNormY: number
): CropRect {
  const clampedStart = clampCropRect(startCrop);
  const nextX = Math.min(1 - clampedStart.width, Math.max(0, clampedStart.x + deltaNormX));
  const nextY = Math.min(1 - clampedStart.height, Math.max(0, clampedStart.y + deltaNormY));
  return {
    x: nextX,
    y: nextY,
    width: clampedStart.width,
    height: clampedStart.height,
  };
}

/**
 * Resizes a normalized crop rect from any of the 8 handles in true pixel space
 * so locked aspect ratios never distort on non-square images.
 */
export function resizeCropByHandle(
  startCrop: CropRect,
  handle: CropHandle,
  deltaNormX: number,
  deltaNormY: number,
  boundsW: number,
  boundsH: number,
  aspectRatio: number | null
): CropRect {
  const safeW = Math.max(1, boundsW);
  const safeH = Math.max(1, boundsH);
  const minW = Math.min(DEFAULT_MIN_PX, safeW);
  const minH = Math.min(DEFAULT_MIN_PX, safeH);

  let left = startCrop.x * safeW;
  let top = startCrop.y * safeH;
  let right = (startCrop.x + startCrop.width) * safeW;
  let bottom = (startCrop.y + startCrop.height) * safeH;

  const dx = deltaNormX * safeW;
  const dy = deltaNormY * safeH;

  const hasW = handle.includes("w");
  const hasE = handle.includes("e");
  const hasN = handle.includes("n");
  const hasS = handle.includes("s");

  if (!aspectRatio || aspectRatio <= 0) {
    if (hasW) {
      left = Math.max(0, Math.min(right - minW, left + dx));
    }
    if (hasE) {
      right = Math.min(safeW, Math.max(left + minW, right + dx));
    }
    if (hasN) {
      top = Math.max(0, Math.min(bottom - minH, top + dy));
    }
    if (hasS) {
      bottom = Math.min(safeH, Math.max(top + minH, bottom + dy));
    }
    return clampCropRect({
      x: left / safeW,
      y: top / safeH,
      width: (right - left) / safeW,
      height: (bottom - top) / safeH,
    });
  }

  // Locked aspect ratio resizing in pixel space
  const isCorner = (hasN || hasS) && (hasW || hasE);
  const startW = Math.max(minW, right - left);
  const startH = Math.max(minH, bottom - top);
  const minEffectiveW = Math.max(minW, minH * aspectRatio);

  if (isCorner) {
    const anchorX = hasW ? right : left;
    const anchorY = hasN ? bottom : top;

    const maxW = hasW ? anchorX : safeW - anchorX;
    const maxH = hasN ? anchorY : safeH - anchorY;
    const limitW = Math.min(maxW, maxH * aspectRatio);

    const proposedW = hasW ? right - (left + dx) : right + dx - left;
    const proposedH = hasN ? bottom - (top + dy) : bottom + dy - top;

    // Pick whichever axis moved more relative to its starting dimension
    const deltaRatioW = Math.abs(proposedW - startW) / startW;
    const deltaRatioH = Math.abs(proposedH - startH) / startH;
    let nextW = deltaRatioW >= deltaRatioH ? proposedW : proposedH * aspectRatio;

    nextW = Math.max(Math.min(minEffectiveW, limitW), Math.min(limitW, nextW));
    const nextH = nextW / aspectRatio;

    left = hasW ? anchorX - nextW : anchorX;
    right = hasW ? anchorX : anchorX + nextW;
    top = hasN ? anchorY - nextH : anchorY;
    bottom = hasN ? anchorY : anchorY + nextH;
  } else if (hasW || hasE) {
    // Horizontal edge handle: anchor opposite edge vertically centered
    const centerY = (top + bottom) / 2;
    const anchorX = hasW ? right : left;
    const maxWByX = hasW ? anchorX : safeW - anchorX;
    const maxHByCenter = Math.min(centerY, safeH - centerY) * 2;
    const limitW = Math.min(maxWByX, maxHByCenter * aspectRatio);

    const proposedW = hasW ? right - (left + dx) : right + dx - left;
    const nextW = Math.max(Math.min(minEffectiveW, limitW), Math.min(limitW, proposedW));
    const nextH = nextW / aspectRatio;

    left = hasW ? anchorX - nextW : anchorX;
    right = hasW ? anchorX : anchorX + nextW;
    top = centerY - nextH / 2;
    bottom = centerY + nextH / 2;
  } else if (hasN || hasS) {
    // Vertical edge handle: anchor opposite edge horizontally centered
    const centerX = (left + right) / 2;
    const anchorY = hasN ? bottom : top;
    const maxHByY = hasN ? anchorY : safeH - anchorY;
    const maxWByCenter = Math.min(centerX, safeW - centerX) * 2;
    const limitH = Math.min(maxHByY, maxWByCenter / aspectRatio);
    const minEffectiveH = minEffectiveW / aspectRatio;

    const proposedH = hasN ? bottom - (top + dy) : bottom + dy - top;
    const nextH = Math.max(Math.min(minEffectiveH, limitH), Math.min(limitH, proposedH));
    const nextW = nextH * aspectRatio;

    top = hasN ? anchorY - nextH : anchorY;
    bottom = hasN ? anchorY : anchorY + nextH;
    left = centerX - nextW / 2;
    right = centerX + nextW / 2;
  }

  return clampCropRect({
    x: left / safeW,
    y: top / safeH,
    width: (right - left) / safeW,
    height: (bottom - top) / safeH,
  });
}

export function getEffectiveCropPixels(
  boundsW: number,
  boundsH: number,
  crop: CropRect,
  cropEnabled: boolean
): PixelRect {
  const safeW = Math.max(1, Math.round(boundsW));
  const safeH = Math.max(1, Math.round(boundsH));

  if (!cropEnabled) {
    return { sx: 0, sy: 0, sw: safeW, sh: safeH };
  }

  const clamped = clampCropRect(crop);
  const sx = Math.max(0, Math.min(safeW - 1, Math.round(clamped.x * safeW)));
  const sy = Math.max(0, Math.min(safeH - 1, Math.round(clamped.y * safeH)));
  const sw = Math.max(1, Math.min(safeW - sx, Math.round(clamped.width * safeW)));
  const sh = Math.max(1, Math.min(safeH - sy, Math.round(clamped.height * safeH)));

  return { sx, sy, sw, sh };
}
