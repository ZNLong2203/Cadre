import { describe, expect, it } from "vitest";
import { extractImageMetadata } from "@/lib/image-engine/exif";
import {
  computeAnchorPosition,
  computeMockupLayout,
} from "@/lib/image-engine/extras";

function buildSyntheticJpegWithExif(): ArrayBuffer {
  // Minimal valid JPEG SOI + APP1 Exif (little-endian TIFF) with Make ("Acme"), Model ("X100"), + GPS
  const tiff = new Uint8Array(128);
  const view = new DataView(tiff.buffer);
  const enc = new TextEncoder();

  // "II" little endian + 42 + IFD0 offset 8
  tiff[0] = 0x49;
  tiff[1] = 0x49;
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);

  // IFD0 at 8: 2 entries (Make + GPS pointer)
  view.setUint16(8, 2, true);
  // Entry 0: Make (0x010f), ASCII(2), count 5 ("Acme\0") -> offset 40
  view.setUint16(10, 0x010f, true);
  view.setUint16(12, 2, true);
  view.setUint32(14, 5, true);
  view.setUint32(18, 40, true);
  // Entry 1: GPS IFD Pointer (0x8825), LONG(4), count 1, offset 52
  view.setUint16(22, 0x8825, true);
  view.setUint16(24, 4, true);
  view.setUint32(26, 1, true);
  view.setUint32(30, 52, true);
  // Next IFD = 0
  view.setUint32(34, 0, true);

  tiff.set(enc.encode("Acme\0"), 40);

  // GPS IFD at 52: 4 entries (LatRef, Lat, LonRef, Lon)
  view.setUint16(52, 4, true);
  // LatRef = "N\0" inline
  view.setUint16(54, 0x0001, true);
  view.setUint16(56, 2, true);
  view.setUint32(58, 2, true);
  tiff[62] = 0x4e; // 'N'
  // Lat = 10 deg 30 min 0 sec (offset 104, wait 24 bytes each -> use larger buffer? let's fit at 104..128? we need 48 bytes -> expand below)
  const big = new Uint8Array(176);
  big.set(tiff);
  const bv = new DataView(big.buffer);

  bv.setUint16(66, 0x0002, true);
  bv.setUint16(68, 5, true);
  bv.setUint32(70, 3, true);
  bv.setUint32(74, 108, true);

  bv.setUint16(78, 0x0003, true);
  bv.setUint16(80, 2, true);
  bv.setUint32(82, 2, true);
  big[86] = 0x45; // 'E'

  bv.setUint16(90, 0x0004, true);
  bv.setUint16(92, 5, true);
  bv.setUint32(94, 3, true);
  bv.setUint32(98, 132, true);

  bv.setUint32(102, 0, true);

  // Lat rationals at 108: 10/1, 30/1, 0/1
  bv.setUint32(108, 10, true); bv.setUint32(112, 1, true);
  bv.setUint32(116, 30, true); bv.setUint32(120, 1, true);
  bv.setUint32(124, 0, true);  bv.setUint32(128, 1, true);

  // Lon rationals at 132: 106/1, 45/1, 0/1
  bv.setUint32(132, 106, true); bv.setUint32(136, 1, true);
  bv.setUint32(140, 45, true);  bv.setUint32(144, 1, true);
  bv.setUint32(148, 0, true);   bv.setUint32(152, 1, true);

  const exifHeader = enc.encode("Exif\0\0");
  const segPayloadLen = 2 + exifHeader.length + big.length;
  const out = new Uint8Array(2 + 2 + segPayloadLen + 2);
  const ov = new DataView(out.buffer);
  // SOI
  out[0] = 0xff;
  out[1] = 0xd8;
  // APP1
  out[2] = 0xff;
  out[3] = 0xe1;
  ov.setUint16(4, segPayloadLen, false);
  out.set(exifHeader, 6);
  out.set(big, 6 + exifHeader.length);
  // EOI
  out[out.length - 2] = 0xff;
  out[out.length - 1] = 0xd9;
  return out.buffer;
}

function buildSyntheticPngWithText(): ArrayBuffer {
  const enc = new TextEncoder();
  const payload = enc.encode("Author\0Jane Doe");
  const type = enc.encode("tEXt");
  const out = new Uint8Array(8 + 12 + payload.length + 12);
  const view = new DataView(out.buffer);
  // PNG signature
  out.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  // tEXt chunk
  view.setUint32(8, payload.length, false);
  out.set(type, 12);
  out.set(payload, 16);
  // IEND chunk
  const iendStart = 20 + payload.length;
  view.setUint32(iendStart, 0, false);
  out.set(enc.encode("IEND"), iendStart + 4);
  return out.buffer;
}

describe("extractImageMetadata", () => {
  it("extracts Camera Make and GPS coordinates from JPEG EXIF", () => {
    const buf = buildSyntheticJpegWithExif();
    const report = extractImageMetadata(buf, {
      name: "photo.jpg",
      type: "image/jpeg",
      size: buf.byteLength,
      width: 4000,
      height: 3000,
    });
    expect(report.hasGps).toBe(true);
    expect(report.hasSensitiveMetadata).toBe(true);
    expect(report.embeddedTagCount).toBe(2);
    expect(report.entries.find((e) => e.label === "Camera Make")?.value).toBe("Acme");
    expect(report.entries.find((e) => e.label === "GPS Coordinates")?.value).toContain(
      "10.50000"
    );
  });

  it("extracts tEXt chunks from PNG files", () => {
    const buf = buildSyntheticPngWithText();
    const report = extractImageMetadata(buf, {
      name: "art.png",
      type: "image/png",
      size: buf.byteLength,
      width: 1200,
      height: 1200,
    });
    expect(report.hasGps).toBe(false);
    expect(report.hasSensitiveMetadata).toBe(true);
    expect(report.entries.find((e) => e.label === "Author")?.value).toBe("Jane Doe");
  });

  it("reports clean when no embedded metadata exists", () => {
    const report = extractImageMetadata(new ArrayBuffer(4), {
      name: "clean.png",
      type: "image/png",
      size: 4,
      width: 100,
      height: 100,
    });
    expect(report.embeddedTagCount).toBe(0);
    expect(report.hasGps).toBe(false);
    expect(report.hasSensitiveMetadata).toBe(false);
  });

  it("extracts XMP metadata from WebP RIFF XMP chunk", () => {
    const enc = new TextEncoder();
    const xmp = enc.encode(
      '<x:xmpmeta><rdf:RDF><rdf:Description xmp:CreatorTool="Lightroom Classic" exif:GPSLatitude="10,30.0N"/></rdf:RDF></x:xmpmeta>'
    );
    const pad = xmp.length % 2;
    const total = 12 + 8 + xmp.length + pad;
    const buf = new Uint8Array(total);
    const view = new DataView(buf.buffer);
    buf.set(enc.encode("RIFF"), 0);
    view.setUint32(4, total - 8, true);
    buf.set(enc.encode("WEBP"), 8);
    buf.set(enc.encode("XMP "), 12);
    view.setUint32(16, xmp.length, true);
    buf.set(xmp, 20);

    const report = extractImageMetadata(buf.buffer, {
      name: "photo.webp",
      type: "image/webp",
      size: buf.byteLength,
      width: 1200,
      height: 800,
    });
    expect(report.hasSensitiveMetadata).toBe(true);
    expect(report.hasGps).toBe(true);
    expect(report.entries.find((e) => e.label === "XMP Creator Tool")?.value).toBe(
      "Lightroom Classic"
    );
  });

  it("extracts uncompressed PNG iTXt and JPEG COM metadata", () => {
    const enc = new TextEncoder();
    // PNG iTXt
    const itxtPayload = enc.encode("Description\0\0\0\0\0Internal draft note");
    const png = new Uint8Array(8 + 12 + itxtPayload.length + 12);
    const pv = new DataView(png.buffer);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    pv.setUint32(8, itxtPayload.length, false);
    png.set(enc.encode("iTXt"), 12);
    png.set(itxtPayload, 16);
    const iendOff = 20 + itxtPayload.length;
    pv.setUint32(iendOff, 0, false);
    png.set(enc.encode("IEND"), iendOff + 4);

    const pngReport = extractImageMetadata(png.buffer, {
      name: "draft.png",
      type: "image/png",
      size: png.byteLength,
      width: 800,
      height: 600,
    });
    expect(pngReport.entries.find((e) => e.label === "Description")?.value).toBe(
      "Internal draft note"
    );

    // JPEG COM (0xFFFE)
    const comment = enc.encode("Exported by Studio");
    const jpg = new Uint8Array(2 + 4 + comment.length + 2);
    const jv = new DataView(jpg.buffer);
    jpg[0] = 0xff;
    jpg[1] = 0xd8;
    jpg[2] = 0xff;
    jpg[3] = 0xfe;
    jv.setUint16(4, comment.length + 2, false);
    jpg.set(comment, 6);
    jpg[jpg.length - 2] = 0xff;
    jpg[jpg.length - 1] = 0xd9;

    const jpgReport = extractImageMetadata(jpg.buffer, {
      name: "shot.jpg",
      type: "image/jpeg",
      size: jpg.byteLength,
      width: 800,
      height: 600,
    });
    expect(jpgReport.hasSensitiveMetadata).toBe(true);
    expect(jpgReport.entries.find((e) => e.label === "JPEG Comment")?.value).toBe(
      "Exported by Studio"
    );
  });
});

describe("watermark anchor & mockup layout", () => {
  it("places watermark accurately for corners and center", () => {
    expect(computeAnchorPosition(1000, 800, 200, 50, "tl", 24)).toEqual({ x: 24, y: 24 });
    expect(computeAnchorPosition(1000, 800, 200, 50, "mc", 24)).toEqual({ x: 400, y: 375 });
    expect(computeAnchorPosition(1000, 800, 200, 50, "br", 24)).toEqual({ x: 776, y: 726 });
  });

  it("computes mockup canvas ratio with macOS chrome bar", () => {
    const layout = computeMockupLayout(1200, 800, {
      ratio: "16:9",
      paddingPx: 80,
      chrome: "macos-dark",
    });
    expect(layout.chromeH).toBeGreaterThan(0);
    expect(layout.canvasW / layout.canvasH).toBeCloseTo(16 / 9, 2);
    expect(layout.frameX).toBeGreaterThanOrEqual(80);
    expect(layout.frameY).toBeGreaterThanOrEqual(80);
  });
});
