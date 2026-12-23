import { describe, expect, it } from "vitest";
import {
  applySmartColorKeyToPixels,
  hexToRgb,
  rgbToHex,
} from "@/lib/image-engine/remove-bg";

function makeGrid(width: number, height: number, fill: [number, number, number]): Uint8ClampedArray {
  const arr = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    arr[i * 4] = fill[0];
    arr[i * 4 + 1] = fill[1];
    arr[i * 4 + 2] = fill[2];
    arr[i * 4 + 3] = 255;
  }
  return arr;
}

function setPx(
  arr: Uint8ClampedArray,
  w: number,
  x: number,
  y: number,
  rgb: [number, number, number]
) {
  const idx = (y * w + x) * 4;
  arr[idx] = rgb[0];
  arr[idx + 1] = rgb[1];
  arr[idx + 2] = rgb[2];
  arr[idx + 3] = 255;
}

describe("color conversion helpers", () => {
  it("converts RGB to hex and back", () => {
    expect(rgbToHex([249, 115, 22])).toBe("#f97316");
    expect(hexToRgb("#f97316")).toEqual([249, 115, 22]);
    expect(hexToRgb("#fff")).toEqual([255, 255, 255]);
  });
});

describe("applySmartColorKeyToPixels", () => {
  it("removes only edge-connected background when contiguous=true, preserving enclosed interior matching color", () => {
    // 5x5 white background, 3x3 black ring subject, center (2,2) white hole inside subject
    const w = 5;
    const h = 5;
    const data = makeGrid(w, h, [255, 255, 255]);
    for (let y = 1; y <= 3; y++) {
      for (let x = 1; x <= 3; x++) {
        if (x === 2 && y === 2) continue; // enclosed white pixel
        setPx(data, w, x, y, [0, 0, 0]);
      }
    }

    const out = applySmartColorKeyToPixels(data, w, h, [255, 255, 255], 15, 0, true);
    // Outer corner removed
    expect(out[3]).toBe(0);
    // Subject ring kept opaque
    expect(out[(1 * w + 1) * 4 + 3]).toBe(255);
    // Enclosed white pixel preserved because not connected to border
    expect(out[(2 * w + 2) * 4 + 3]).toBe(255);
  });

  it("removes enclosed matching color as well when contiguous=false", () => {
    const w = 5;
    const h = 5;
    const data = makeGrid(w, h, [255, 255, 255]);
    for (let y = 1; y <= 3; y++) {
      for (let x = 1; x <= 3; x++) {
        if (x === 2 && y === 2) continue;
        setPx(data, w, x, y, [0, 0, 0]);
      }
    }

    const out = applySmartColorKeyToPixels(data, w, h, [255, 255, 255], 15, 0, false);
    expect(out[3]).toBe(0);
    expect(out[(2 * w + 2) * 4 + 3]).toBe(0);
    expect(out[(1 * w + 1) * 4 + 3]).toBe(255);
  });

  it("applies partial alpha feathering in transition zone", () => {
    const data = new Uint8ClampedArray([
      255, 255, 255, 255, // exact match (border)
      225, 225, 225, 255, // distance ~30 (between tol 10 and tol+feather 50)
    ]);
    const out = applySmartColorKeyToPixels(data, 2, 1, [255, 255, 255], 10, 40, false);
    expect(out[3]).toBe(0);
    expect(out[7]).toBeGreaterThan(0);
    expect(out[7]).toBeLessThan(255);
  });
});
