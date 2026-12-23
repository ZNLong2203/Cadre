import { describe, expect, it } from "vitest";
import {
  buildCompressedFilename,
  computeBatchSummary,
  computeConstrainedDimensions,
  findQualityForTargetBytes,
} from "@/lib/image-engine/compress";
import {
  DEFAULT_ENHANCE_SETTINGS,
  applyPixelEnhancements,
  computeAutoEnhanceFromHistogram,
  computeUpscaleDimensions,
} from "@/lib/image-engine/enhance";
import { extractImageMetadata } from "@/lib/image-engine/exif";
import {
  computeAnchorPosition,
  computeMockupLayout,
} from "@/lib/image-engine/extras";
import {
  computeCenteredCropForAspect,
  getEffectiveCropPixels,
  getRotatedDimensions,
  resizeCropByHandle,
} from "@/lib/image-engine/geometry";
import { RESIZE_PRESETS } from "@/lib/image-engine/presets";
import { applySmartColorKeyToPixels } from "@/lib/image-engine/remove-bg";
import { createInitialTransformState } from "@/lib/image-engine/types";
import { buildOutputFilename, formatDeltaPercent } from "@/lib/utils/format";

describe("Cadre cross-tool workflow integration", () => {
  it("chains Transform preset → Compress → Enhance → Remove BG → Extras cleanly", async () => {
    // 1. Start with a 2400×1600 photo in Transform
    const init = createInitialTransformState(2400, 1600);
    expect(init.resizeWidth).toBe(2400);
    expect(init.resizeHeight).toBe(1600);

    // Rotate 90° and apply Instagram Square preset (1080×1080)
    const rotated = getRotatedDimensions(2400, 1600, 90);
    expect(rotated).toEqual({ width: 1600, height: 2400 });

    const igSquare = RESIZE_PRESETS.find((p) => p.id === "ig-square");
    expect(igSquare).toBeDefined();
    const crop = computeCenteredCropForAspect(
      rotated.width,
      rotated.height,
      (igSquare?.width ?? 1080) / (igSquare?.height ?? 1080)
    );
    const resizedCrop = resizeCropByHandle(
      crop,
      "se",
      -0.08,
      -0.05,
      rotated.width,
      rotated.height,
      1
    );
    const cropPx = getEffectiveCropPixels(rotated.width, rotated.height, resizedCrop, true);
    expect(cropPx.sw).toBeCloseTo(cropPx.sh, -1); // 1:1 maintained within pixel rounding

    // Also confirm 45° straighten bounding box expands cleanly
    const tilted = getRotatedDimensions(1000, 1000, 45);
    expect(tilted.width).toBe(1414);

    // 2. Compress with max edge cap + target KB binary search
    const capped = computeConstrainedDimensions(3000, 2000, 1920);
    expect(capped).toEqual({ width: 1920, height: 1280 });
    const qResult = await findQualityForTargetBytes(
      async (q) => Math.round(q * 500_000),
      200_000
    );
    expect(qResult.sizeBytes).toBeLessThanOrEqual(200_000);
    expect(formatDeltaPercent(500_000, qResult.sizeBytes)).toMatch(/^-\d+%$/);

    const summary = computeBatchSummary([
      { originalSize: 500_000, compressedSize: qResult.sizeBytes },
      { originalSize: 300_000, compressedSize: 120_000 },
    ]);
    expect(summary.completedCount).toBe(2);
    expect(summary.savedPercent).toBeGreaterThan(50);

    // 3. Enhance: histogram auto-fix + 2× upscale cap
    const darkBuf = new Uint8ClampedArray(64 * 4);
    for (let i = 0; i < 64; i++) {
      darkBuf[i * 4] = 55;
      darkBuf[i * 4 + 1] = 60;
      darkBuf[i * 4 + 2] = 65;
      darkBuf[i * 4 + 3] = 255;
    }
    const auto = computeAutoEnhanceFromHistogram(darkBuf);
    expect(auto.brightness).toBeGreaterThan(0);
    const enhanced = applyPixelEnhancements(darkBuf, 8, 8, {
      ...DEFAULT_ENHANCE_SETTINGS,
      ...auto,
    });
    expect(enhanced[0]).toBeGreaterThan(darkBuf[0]);

    const up = computeUpscaleDimensions(2400, 1600, 2, 4096);
    expect(up.capped).toBe(true);
    expect(up.width).toBe(4096);

    // 4. Remove BG: contiguous smart color key keeps center subject intact
    const grid = new Uint8ClampedArray(3 * 3 * 4);
    for (let i = 0; i < 9; i++) {
      const isCenter = i === 4;
      grid[i * 4] = isCenter ? 249 : 255;
      grid[i * 4 + 1] = isCenter ? 115 : 255;
      grid[i * 4 + 2] = isCenter ? 22 : 255;
      grid[i * 4 + 3] = 255;
    }
    const keyed = applySmartColorKeyToPixels(grid, 3, 3, [255, 255, 255], 12, 0, true);
    expect(keyed[3]).toBe(0);
    expect(keyed[4 * 4 + 3]).toBe(255);

    // 5. Extras: watermark anchor, macOS mockup layout, clean EXIF check & filenames
    const pos = computeAnchorPosition(1080, 1080, 180, 40, "br", 32);
    expect(pos).toEqual({ x: 868, y: 1008 });
    const mockup = computeMockupLayout(1080, 1080, {
      ratio: "16:9",
      paddingPx: 80,
      chrome: "macos-dark",
    });
    expect(mockup.canvasW / mockup.canvasH).toBeCloseTo(16 / 9, 2);

    const cleanReport = extractImageMetadata(new ArrayBuffer(8), {
      name: "cadre-export.webp",
      type: "image/webp",
      size: 8,
      width: 1080,
      height: 1080,
    });
    expect(cleanReport.embeddedTagCount).toBe(0);
    expect(cleanReport.hasSensitiveMetadata).toBe(false);

    expect(buildOutputFilename("Hero Banner.JPG", 1080, 1080, "image/webp")).toBe(
      "hero-banner-1080x1080.webp"
    );
    expect(buildCompressedFilename("Hero Banner.JPG", "image/webp")).toBe(
      "hero-banner-compressed.webp"
    );
  });
});
