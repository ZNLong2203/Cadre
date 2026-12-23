import { describe, expect, it } from "vitest";
import {
  DEFAULT_ENHANCE_SETTINGS,
  applyPixelEnhancements,
  computeAutoEnhanceFromHistogram,
  computeUpscaleDimensions,
} from "@/lib/image-engine/enhance";

describe("computeUpscaleDimensions", () => {
  it("multiplies dimensions normally under maxEdge", () => {
    expect(computeUpscaleDimensions(800, 600, 2)).toEqual({
      width: 1600,
      height: 1200,
      capped: false,
    });
  });

  it("caps output safely at 4096px max edge", () => {
    const res = computeUpscaleDimensions(2000, 1000, 4, 4096);
    expect(res.capped).toBe(true);
    expect(res.width).toBe(4096);
    expect(res.height).toBe(2048);
  });
});

describe("computeAutoEnhanceFromHistogram", () => {
  it("lifts brightness for dark underexposed images", () => {
    const dark = new Uint8ClampedArray(16 * 4);
    for (let i = 0; i < 16; i++) {
      dark[i * 4] = 40;
      dark[i * 4 + 1] = 40;
      dark[i * 4 + 2] = 40;
      dark[i * 4 + 3] = 255;
    }
    const auto = computeAutoEnhanceFromHistogram(dark);
    expect(auto.brightness).toBeGreaterThan(0);
    expect(auto.contrast).toBeGreaterThan(0);
  });

  it("lowers brightness for overexposed images", () => {
    const bright = new Uint8ClampedArray(16 * 4);
    for (let i = 0; i < 16; i++) {
      bright[i * 4] = 235;
      bright[i * 4 + 1] = 235;
      bright[i * 4 + 2] = 235;
      bright[i * 4 + 3] = 255;
    }
    const auto = computeAutoEnhanceFromHistogram(bright);
    expect(auto.brightness).toBeLessThan(0);
  });
});

describe("applyPixelEnhancements", () => {
  it("converts image to grayscale when saturation is -100", () => {
    const src = new Uint8ClampedArray([200, 50, 100, 255]);
    const out = applyPixelEnhancements(src, 1, 1, {
      ...DEFAULT_ENHANCE_SETTINGS,
      saturation: -100,
    });
    expect(out[0]).toBe(out[1]);
    expect(out[1]).toBe(out[2]);
    expect(out[3]).toBe(255);
  });

  it("clamps bright output values safely within [0, 255]", () => {
    const src = new Uint8ClampedArray([250, 250, 250, 255, 5, 5, 5, 255]);
    const out = applyPixelEnhancements(src, 2, 1, {
      ...DEFAULT_ENHANCE_SETTINGS,
      brightness: 100,
      contrast: 50,
    });
    expect(out[0]).toBe(255);
    expect(out[1]).toBe(255);
    expect(out[2]).toBe(255);
  });

  it("applies luminance-only Gaussian sharpening with zero chroma shift on gray edges", () => {
    // 3×3 neutral gray image with bright center pixel
    const src = new Uint8ClampedArray(9 * 4);
    for (let i = 0; i < 9; i++) {
      const v = i === 4 ? 180 : 100;
      src[i * 4] = v;
      src[i * 4 + 1] = v;
      src[i * 4 + 2] = v;
      src[i * 4 + 3] = 255;
    }
    const out = applyPixelEnhancements(src, 3, 3, {
      ...DEFAULT_ENHANCE_SETTINGS,
      sharpness: 60,
    });
    const center = 4 * 4;
    expect(out[center]).toBeGreaterThan(180);
    expect(out[center]).toBe(out[center + 1]);
    expect(out[center + 1]).toBe(out[center + 2]);
  });
});
