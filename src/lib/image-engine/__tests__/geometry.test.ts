import { describe, expect, it } from "vitest";
import {
  clampCropRect,
  computeCenteredCropForAspect,
  getEffectiveCropPixels,
  getRotatedDimensions,
  moveCropRect,
  resizeCropByHandle,
} from "@/lib/image-engine/geometry";
import type { CropHandle } from "@/lib/image-engine/types";
import {
  buildOutputFilename,
  formatBytes,
  formatDeltaPercent,
} from "@/lib/utils/format";

describe("getRotatedDimensions", () => {
  it("preserves dimensions at 0° and 180°", () => {
    expect(getRotatedDimensions(1600, 900, 0)).toEqual({ width: 1600, height: 900 });
    expect(getRotatedDimensions(1600, 900, 180)).toEqual({ width: 1600, height: 900 });
  });

  it("swaps dimensions at 90° and 270°", () => {
    expect(getRotatedDimensions(1600, 900, 90)).toEqual({ width: 900, height: 1600 });
    expect(getRotatedDimensions(1600, 900, 270)).toEqual({ width: 900, height: 1600 });
  });

  it("computes bounding box at 45°", () => {
    const res = getRotatedDimensions(1000, 1000, 45);
    expect(res.width).toBe(1414);
    expect(res.height).toBe(1414);
  });
});

describe("computeCenteredCropForAspect", () => {
  it("centers a 1:1 crop inside a landscape image", () => {
    const crop = computeCenteredCropForAspect(1600, 800, 1);
    expect(crop.height).toBeCloseTo(1, 5);
    expect(crop.width).toBeCloseTo(0.5, 5);
    expect(crop.x).toBeCloseTo(0.25, 5);
    expect(crop.y).toBeCloseTo(0, 5);
  });

  it("centers a 16:9 crop inside a portrait image", () => {
    const crop = computeCenteredCropForAspect(900, 1600, 16 / 9);
    const actualAspect = (crop.width * 900) / (crop.height * 1600);
    expect(crop.width).toBeCloseTo(1, 5);
    expect(crop.x).toBeCloseTo(0, 5);
    expect(actualAspect).toBeCloseTo(16 / 9, 4);
  });

  it("centers a 9:16 crop inside a landscape image", () => {
    const crop = computeCenteredCropForAspect(1920, 1080, 9 / 16);
    const actualAspect = (crop.width * 1920) / (crop.height * 1080);
    expect(crop.height).toBeCloseTo(1, 5);
    expect(actualAspect).toBeCloseTo(9 / 16, 4);
  });
});

describe("moveCropRect", () => {
  it("clamps movement strictly within [0, 1]", () => {
    const start = { x: 0.2, y: 0.2, width: 0.5, height: 0.4 };
    const topLeft = moveCropRect(start, -0.9, -0.9);
    expect(topLeft).toEqual({ x: 0, y: 0, width: 0.5, height: 0.4 });

    const bottomRight = moveCropRect(start, 0.9, 0.9);
    expect(bottomRight.x).toBeCloseTo(0.5, 5);
    expect(bottomRight.y).toBeCloseTo(0.6, 5);
  });
});

describe("resizeCropByHandle", () => {
  const handles: CropHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

  it("keeps all 8 free-resize handles strictly inside bounds", () => {
    const start = { x: 0.2, y: 0.2, width: 0.5, height: 0.5 };
    for (const handle of handles) {
      const next = resizeCropByHandle(start, handle, 0.4, -0.4, 1600, 900, null);
      expect(next.x).toBeGreaterThanOrEqual(0);
      expect(next.y).toBeGreaterThanOrEqual(0);
      expect(next.x + next.width).toBeLessThanOrEqual(1.0001);
      expect(next.y + next.height).toBeLessThanOrEqual(1.0001);
      expect(next.width).toBeGreaterThan(0);
      expect(next.height).toBeGreaterThan(0);
    }
  });

  it("preserves exact pixel aspect ratio on non-square images for all 8 handles", () => {
    const boundsW = 1600;
    const boundsH = 1000;
    const targetAspect = 1; // 1:1 square inside rectangular 1600x1000 image
    const start = computeCenteredCropForAspect(boundsW, boundsH, targetAspect);
    // Shrink inward slightly so every edge can grow/shrink
    const inset = {
      x: start.x + 0.08,
      y: start.y + 0.128,
      width: start.width - 0.16,
      height: start.height - 0.256,
    };

    for (const handle of handles) {
      const dx = handle.includes("w") ? 0.05 : handle.includes("e") ? -0.05 : 0;
      const dy = handle.includes("n") ? 0.05 : handle.includes("s") ? -0.05 : 0;
      const next = resizeCropByHandle(
        inset,
        handle,
        dx,
        dy,
        boundsW,
        boundsH,
        targetAspect
      );
      const pixelAspect = (next.width * boundsW) / (next.height * boundsH);
      expect(pixelAspect).toBeCloseTo(targetAspect, 3);
      expect(next.x).toBeGreaterThanOrEqual(0);
      expect(next.y).toBeGreaterThanOrEqual(0);
      expect(next.x + next.width).toBeLessThanOrEqual(1.0001);
      expect(next.y + next.height).toBeLessThanOrEqual(1.0001);
    }
  });
});

describe("clampCropRect & getEffectiveCropPixels", () => {
  it("clamps invalid values safely", () => {
    const res = clampCropRect({ x: -0.5, y: 0.9, width: 1.5, height: 0.5 });
    expect(res).toEqual({ x: 0, y: 0.5, width: 1, height: 0.5 });
  });

  it("returns full bounds when crop is disabled", () => {
    expect(
      getEffectiveCropPixels(1600, 900, { x: 0.2, y: 0.2, width: 0.4, height: 0.4 }, false)
    ).toEqual({ sx: 0, sy: 0, sw: 1600, sh: 900 });
  });

  it("returns integer pixel crop rectangle when enabled", () => {
    expect(
      getEffectiveCropPixels(1000, 500, { x: 0.1, y: 0.2, width: 0.5, height: 0.6 }, true)
    ).toEqual({ sx: 100, sy: 100, sw: 500, sh: 300 });
  });
});

describe("format utilities", () => {
  it("formats byte sizes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.00 KB");
    expect(formatBytes(1.5 * 1024 * 1024)).toBe("1.50 MB");
  });

  it("formats percentage deltas", () => {
    expect(formatDeltaPercent(1000, 500)).toBe("-50%");
    expect(formatDeltaPercent(1000, 1250)).toBe("+25%");
    expect(formatDeltaPercent(1000, 1000)).toBe("0%");
  });

  it("builds sanitized output filenames", () => {
    expect(buildOutputFilename("My Photo (Final).JPG", 1080, 1080, "image/webp")).toBe(
      "my-photo-final-1080x1080.webp"
    );
    expect(buildOutputFilename("noext", 800, 600, "image/jpeg")).toBe("noext-800x600.jpg");
  });
});
