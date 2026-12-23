import { describe, expect, it } from "vitest";
import {
  EncryptedPdfError,
  generateSamplePdfBytes,
  getPdfPageCount,
  imagesToPdfBytes,
  mergePdfBuffers,
  organizePdfBuffer,
  parsePageRange,
  splitPdfToSinglePages,
  stampPdfBuffer,
} from "@/lib/doc-engine/pdf-core";

// Minimal valid 1×1 white PNG
const ONE_BY_ONE_PNG = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2eoAAAAASUVORK5CYII=",
    "base64"
  )
);

describe("parsePageRange", () => {
  it("parses single pages, ranges, reversed ranges, and clamps out-of-bounds", () => {
    expect(parsePageRange("1-3, 5, 99, 2", 6)).toEqual([0, 1, 2, 4]);
    expect(parsePageRange("4-2", 6)).toEqual([1, 2, 3]);
    expect(parsePageRange("", 6)).toEqual([]);
  });
});

describe("pdf-core operations", () => {
  it("generates a 3-page sample PDF and merges two PDFs accurately", async () => {
    const p3 = await generateSamplePdfBytes(3);
    const p2 = await generateSamplePdfBytes(2);
    expect(await getPdfPageCount(p3)).toBe(3);
    expect(await getPdfPageCount(p2)).toBe(2);

    const merged = await mergePdfBuffers([p3, p2]);
    expect(await getPdfPageCount(merged)).toBe(5);
  });

  it("reorders, deletes, and rotates pages with organizePdfBuffer", async () => {
    const src = await generateSamplePdfBytes(3);
    const out = await organizePdfBuffer(src, [
      { sourceIndex: 2, rotation: 90 },
      { sourceIndex: 0, rotation: 180 },
    ]);
    expect(await getPdfPageCount(out)).toBe(2);
  });

  it("splits a PDF into single-page PDFs", async () => {
    const src = await generateSamplePdfBytes(3);
    const singles = await splitPdfToSinglePages(src);
    expect(singles).toHaveLength(3);
    expect(singles[0].pageNumber).toBe(1);
    expect(await getPdfPageCount(singles[2].bytes)).toBe(1);
  });

  it("packs images into an A4 PDF and stamps PNG watermark + page numbers", async () => {
    const imgPdf = await imagesToPdfBytes(
      [
        { bytes: ONE_BY_ONE_PNG, mimeType: "image/png" },
        { bytes: ONE_BY_ONE_PNG, mimeType: "image/png" },
      ],
      { pageSize: "a4", orientation: "portrait", marginPt: 24 }
    );
    expect(await getPdfPageCount(imgPdf)).toBe(2);

    const stamped = await stampPdfBuffer(imgPdf, {
      watermarkPngBytes: ONE_BY_ONE_PNG,
      watermarkOpacity: 0.4,
      pageNumbers: true,
      pageNumberPosition: "bottom-center",
      pageNumberFormat: "of",
    });
    expect(await getPdfPageCount(stamped)).toBe(2);
    expect(stamped.byteLength).toBeGreaterThan(imgPdf.byteLength);
  });

  it("supports per-page dynamic watermark callback caching and exposes EncryptedPdfError", async () => {
    const imgPdf = await imagesToPdfBytes(
      [
        { bytes: ONE_BY_ONE_PNG, mimeType: "image/png" },
        { bytes: ONE_BY_ONE_PNG, mimeType: "image/png" },
      ],
      { pageSize: "a4", orientation: "portrait", marginPt: 20 }
    );
    let calls = 0;
    const stamped = await stampPdfBuffer(imgPdf, {
      getWatermarkPngBytes: async () => {
        calls += 1;
        return ONE_BY_ONE_PNG;
      },
      pageNumbers: false,
      pageNumberPosition: "bottom-center",
      pageNumberFormat: "slash",
    });
    expect(await getPdfPageCount(stamped)).toBe(2);
    expect(calls).toBe(1); // cached across identical page sizes

    const err = new EncryptedPdfError();
    expect(err.name).toBe("EncryptedPdfError");
    expect(err.message).toBe("PDF_ENCRYPTED");
  });
});
