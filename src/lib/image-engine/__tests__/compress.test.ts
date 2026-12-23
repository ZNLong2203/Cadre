import { describe, expect, it } from "vitest";
import {
  buildCompressedFilename,
  computeBatchSummary,
  computeConstrainedDimensions,
  findQualityForTargetBytes,
} from "@/lib/image-engine/compress";

describe("computeConstrainedDimensions", () => {
  it("keeps original dimensions when maxEdge is null or larger", () => {
    expect(computeConstrainedDimensions(1600, 1000, null)).toEqual({
      width: 1600,
      height: 1000,
    });
    expect(computeConstrainedDimensions(1600, 1000, 2000)).toEqual({
      width: 1600,
      height: 1000,
    });
  });

  it("scales down landscape images proportionally by longest edge", () => {
    expect(computeConstrainedDimensions(4000, 2000, 1000)).toEqual({
      width: 1000,
      height: 500,
    });
  });

  it("scales down portrait images proportionally by longest edge", () => {
    expect(computeConstrainedDimensions(1500, 3000, 1200)).toEqual({
      width: 600,
      height: 1200,
    });
  });
});

describe("findQualityForTargetBytes", () => {
  it("returns max quality immediately if already under target", async () => {
    const res = await findQualityForTargetBytes(async (q) => Math.round(q * 1000), 1500);
    expect(res.quality).toBe(0.98);
  });

  it("binary-searches highest quality fitting under targetBytes", async () => {
    // Monotonic mock: size = quality * 1000
    const res = await findQualityForTargetBytes(async (q) => Math.round(q * 1000), 520);
    expect(res.sizeBytes).toBeLessThanOrEqual(520);
    expect(res.quality).toBeGreaterThanOrEqual(0.49);
    expect(res.quality).toBeLessThanOrEqual(0.53);
  });

  it("returns minimum quality 0.06 when even lowest quality exceeds target", async () => {
    const res = await findQualityForTargetBytes(async () => 999999, 100);
    expect(res.quality).toBe(0.06);
  });
});

describe("computeBatchSummary & filename", () => {
  it("computes total savings across completed items", () => {
    const s = computeBatchSummary([
      { originalSize: 1000, compressedSize: 400 },
      { originalSize: 2000, compressedSize: 600 },
      { originalSize: 500, compressedSize: null },
    ]);
    expect(s.count).toBe(3);
    expect(s.completedCount).toBe(2);
    expect(s.totalOriginalBytes).toBe(3000);
    expect(s.totalCompressedBytes).toBe(1000);
    expect(s.savedBytes).toBe(2000);
    expect(s.savedPercent).toBe(67);
  });

  it("builds sanitized compressed filenames", () => {
    expect(buildCompressedFilename("Vacation Shot 01.PNG", "image/webp")).toBe(
      "vacation-shot-01-compressed.webp"
    );
  });
});
