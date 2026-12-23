export interface MetadataEntry {
  key: string;
  label: string;
  value: string;
  category: "file" | "camera" | "location" | "other";
  sensitive: boolean;
}

export interface ImageMetadataReport {
  hasSensitiveMetadata: boolean;
  hasGps: boolean;
  embeddedTagCount: number;
  entries: MetadataEntry[];
}

const IFD0_TAGS: Record<
  number,
  { label: string; category: "camera" | "other"; sensitive: boolean }
> = {
  0x010f: { label: "Camera Make", category: "camera", sensitive: true },
  0x0110: { label: "Camera Model", category: "camera", sensitive: true },
  0x0112: { label: "Orientation", category: "other", sensitive: false },
  0x0131: { label: "Software", category: "camera", sensitive: true },
  0x0132: { label: "Date Modified", category: "other", sensitive: true },
  0x013b: { label: "Artist / Author", category: "camera", sensitive: true },
  0x8298: { label: "Copyright", category: "other", sensitive: false },
};

const EXIF_TAGS: Record<
  number,
  { label: string; category: "camera" | "other"; sensitive: boolean }
> = {
  0x829a: { label: "Exposure Time", category: "camera", sensitive: false },
  0x829d: { label: "Aperture (F-Number)", category: "camera", sensitive: false },
  0x8827: { label: "ISO", category: "camera", sensitive: false },
  0x9003: { label: "Date Taken", category: "camera", sensitive: true },
  0x920a: { label: "Focal Length", category: "camera", sensitive: false },
  0xa434: { label: "Lens Model", category: "camera", sensitive: true },
};

const XMP_PATTERNS: Array<{
  key: string;
  label: string;
  regex: RegExp;
  category: "camera" | "location" | "other";
  sensitive: boolean;
}> = [
  {
    key: "xmp-creator-tool",
    label: "XMP Creator Tool",
    regex: /<xmp:CreatorTool>([^<]+)<\/xmp:CreatorTool>|xmp:CreatorTool="([^"]+)"/i,
    category: "camera",
    sensitive: true,
  },
  {
    key: "xmp-author",
    label: "XMP Author",
    regex: /<dc:creator>[\s\S]*?<rdf:li[^>]*>([^<]+)<\/rdf:li>/i,
    category: "camera",
    sensitive: true,
  },
  {
    key: "xmp-date",
    label: "XMP Date Created",
    regex: /<photoshop:DateCreated>([^<]+)<\/photoshop:DateCreated>|photoshop:DateCreated="([^"]+)"/i,
    category: "other",
    sensitive: true,
  },
  {
    key: "xmp-make",
    label: "XMP Camera Make",
    regex: /<tiff:Make>([^<]+)<\/tiff:Make>|tiff:Make="([^"]+)"/i,
    category: "camera",
    sensitive: true,
  },
  {
    key: "xmp-model",
    label: "XMP Camera Model",
    regex: /<tiff:Model>([^<]+)<\/tiff:Model>|tiff:Model="([^"]+)"/i,
    category: "camera",
    sensitive: true,
  },
  {
    key: "xmp-gps-lat",
    label: "XMP GPS Latitude",
    regex: /<exif:GPSLatitude>([^<]+)<\/exif:GPSLatitude>|exif:GPSLatitude="([^"]+)"/i,
    category: "location",
    sensitive: true,
  },
  {
    key: "xmp-gps-lon",
    label: "XMP GPS Longitude",
    regex: /<exif:GPSLongitude>([^<]+)<\/exif:GPSLongitude>|exif:GPSLongitude="([^"]+)"/i,
    category: "location",
    sensitive: true,
  },
];

function readAscii(view: DataView, offset: number, length: number): string {
  let out = "";
  const end = Math.min(view.byteLength, offset + length);
  for (let i = offset; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function readUtf8(view: DataView, offset: number, length: number): string {
  const end = Math.min(view.byteLength, offset + length);
  if (offset >= end) return "";
  const bytes = new Uint8Array(view.buffer, view.byteOffset + offset, end - offset);
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes).replace(/\0+$/, "").trim();
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number | null {
  if (offset + 8 > view.byteLength) return null;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}

function readDms(view: DataView, offset: number, littleEndian: boolean): number | null {
  const deg = readRational(view, offset, littleEndian);
  const min = readRational(view, offset + 8, littleEndian);
  const sec = readRational(view, offset + 16, littleEndian);
  if (deg === null || min === null || sec === null) return null;
  return deg + min / 60 + sec / 3600;
}

function readTagValue(
  view: DataView,
  tiffStart: number,
  entryOffset: number,
  littleEndian: boolean
): string | number | null {
  if (entryOffset + 12 > view.byteLength) return null;
  const type = view.getUint16(entryOffset + 2, littleEndian);
  const count = view.getUint32(entryOffset + 4, littleEndian);
  const valueField = entryOffset + 8;

  if (type === 2) {
    const dataOffset =
      count <= 4 ? valueField : tiffStart + view.getUint32(valueField, littleEndian);
    if (dataOffset < 0 || dataOffset >= view.byteLength) return null;
    return readAscii(view, dataOffset, count);
  }
  if (type === 3) return view.getUint16(valueField, littleEndian);
  if (type === 4) return view.getUint32(valueField, littleEndian);
  if (type === 5 && count === 1) {
    const dataOffset = tiffStart + view.getUint32(valueField, littleEndian);
    return readRational(view, dataOffset, littleEndian);
  }
  return null;
}

function parseIfdEntries(
  view: DataView,
  tiffStart: number,
  ifdOffset: number,
  littleEndian: boolean
): Array<{ tag: number; offset: number }> {
  const absOffset = tiffStart + ifdOffset;
  if (absOffset + 2 > view.byteLength) return [];
  const count = view.getUint16(absOffset, littleEndian);
  const entries: Array<{ tag: number; offset: number }> = [];
  for (let i = 0; i < count; i++) {
    const entryOffset = absOffset + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;
    entries.push({ tag: view.getUint16(entryOffset, littleEndian), offset: entryOffset });
  }
  return entries;
}

/**
 * Shared TIFF EXIF/GPS parser reused across JPEG APP1, PNG eXIf, and WebP EXIF chunks.
 */
function parseTiffExif(view: DataView, tiffStart: number): MetadataEntry[] {
  const entries: MetadataEntry[] = [];
  if (tiffStart + 8 > view.byteLength) return entries;
  const endianMark = view.getUint16(tiffStart, false);
  const littleEndian = endianMark === 0x4949;
  if (endianMark !== 0x4949 && endianMark !== 0x4d4d) return entries;
  if (view.getUint16(tiffStart + 2, littleEndian) !== 42) return entries;

  const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0 = parseIfdEntries(view, tiffStart, firstIfdOffset, littleEndian);
  let exifIfdOffset: number | null = null;
  let gpsIfdOffset: number | null = null;

  for (const item of ifd0) {
    if (item.tag === 0x8769) {
      exifIfdOffset = view.getUint32(item.offset + 8, littleEndian);
      continue;
    }
    if (item.tag === 0x8825) {
      gpsIfdOffset = view.getUint32(item.offset + 8, littleEndian);
      continue;
    }
    const meta = IFD0_TAGS[item.tag];
    if (!meta) continue;
    const val = readTagValue(view, tiffStart, item.offset, littleEndian);
    if (val === null || val === "") continue;
    entries.push({
      key: `ifd0-${item.tag.toString(16)}`,
      label: meta.label,
      value: String(val),
      category: meta.category,
      sensitive: meta.sensitive,
    });
  }

  if (exifIfdOffset !== null) {
    const exifIfd = parseIfdEntries(view, tiffStart, exifIfdOffset, littleEndian);
    for (const item of exifIfd) {
      const meta = EXIF_TAGS[item.tag];
      if (!meta) continue;
      const val = readTagValue(view, tiffStart, item.offset, littleEndian);
      if (val === null || val === "") continue;
      let formatted = String(val);
      if (typeof val === "number") {
        if (item.tag === 0x829a) {
          formatted = val < 1 && val > 0 ? `1/${Math.round(1 / val)}s` : `${val.toFixed(2)}s`;
        } else if (item.tag === 0x829d) {
          formatted = `f/${val.toFixed(1)}`;
        } else if (item.tag === 0x920a) {
          formatted = `${val.toFixed(1)} mm`;
        }
      }
      entries.push({
        key: `exif-${item.tag.toString(16)}`,
        label: meta.label,
        value: formatted,
        category: meta.category,
        sensitive: meta.sensitive,
      });
    }
  }

  if (gpsIfdOffset !== null) {
    const gpsIfd = parseIfdEntries(view, tiffStart, gpsIfdOffset, littleEndian);
    let latRef = "N";
    let lonRef = "E";
    let latVal: number | null = null;
    let lonVal: number | null = null;

    for (const item of gpsIfd) {
      if (item.tag === 0x0001) {
        const v = readTagValue(view, tiffStart, item.offset, littleEndian);
        if (typeof v === "string" && v) latRef = v.toUpperCase();
      } else if (item.tag === 0x0003) {
        const v = readTagValue(view, tiffStart, item.offset, littleEndian);
        if (typeof v === "string" && v) lonRef = v.toUpperCase();
      } else if (item.tag === 0x0002) {
        const dataOff = tiffStart + view.getUint32(item.offset + 8, littleEndian);
        latVal = readDms(view, dataOff, littleEndian);
      } else if (item.tag === 0x0004) {
        const dataOff = tiffStart + view.getUint32(item.offset + 8, littleEndian);
        lonVal = readDms(view, dataOff, littleEndian);
      }
    }

    if (latVal !== null && lonVal !== null) {
      const signedLat = latRef === "S" ? -latVal : latVal;
      const signedLon = lonRef === "W" ? -lonVal : lonVal;
      entries.push({
        key: "gps-coords",
        label: "GPS Coordinates",
        value: `${signedLat.toFixed(5)}°, ${signedLon.toFixed(5)}°`,
        category: "location",
        sensitive: true,
      });
    }
  }

  return entries;
}

function parseXmpSnippet(xml: string): MetadataEntry[] {
  const entries: MetadataEntry[] = [];
  for (const pat of XMP_PATTERNS) {
    const match = xml.match(pat.regex);
    const raw = (match?.[1] ?? match?.[2] ?? "").trim();
    if (!raw) continue;
    entries.push({
      key: pat.key,
      label: pat.label,
      value: raw,
      category: pat.category,
      sensitive: pat.sensitive,
    });
  }
  return entries;
}

function parseJpegMetadata(view: DataView): MetadataEntry[] {
  const entries: MetadataEntry[] = [];
  if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) return entries;

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    if (marker === 0xffda || marker === 0xffd9) break;
    const segLen = view.getUint16(offset + 2, false);
    if (segLen < 2) break;
    const payloadStart = offset + 4;
    const payloadLen = segLen - 2;

    if (marker === 0xffe1 && payloadLen >= 6) {
      const header = readAscii(view, payloadStart, 6);
      if (header === "Exif") {
        entries.push(...parseTiffExif(view, payloadStart + 6));
      } else {
        const xmpHeader = readAscii(view, payloadStart, 29);
        if (xmpHeader.startsWith("http://ns.adobe.com/xap/1.0/")) {
          const xml = readUtf8(view, payloadStart + 29, payloadLen - 29);
          entries.push(...parseXmpSnippet(xml));
        }
      }
    } else if (marker === 0xfffe && payloadLen > 0) {
      const comment = readUtf8(view, payloadStart, payloadLen);
      if (comment) {
        entries.push({
          key: `jpeg-com-${offset}`,
          label: "JPEG Comment",
          value: comment,
          category: "other",
          sensitive: true,
        });
      }
    }

    offset += 2 + segLen;
  }

  return entries;
}

function parsePngMetadata(view: DataView): MetadataEntry[] {
  const entries: MetadataEntry[] = [];
  if (
    view.byteLength < 8 ||
    view.getUint32(0, false) !== 0x89504e47 ||
    view.getUint32(4, false) !== 0x0d0a1a0a
  ) {
    return entries;
  }

  let offset = 8;
  while (offset + 8 <= view.byteLength) {
    const length = view.getUint32(offset, false);
    const type = readAscii(view, offset + 4, 4);
    const dataStart = offset + 8;

    if (dataStart + length > view.byteLength) break;

    if (type === "tEXt") {
      let sep = -1;
      for (let i = dataStart; i < dataStart + length; i++) {
        if (view.getUint8(i) === 0) {
          sep = i;
          break;
        }
      }
      if (sep > dataStart) {
        const key = readAscii(view, dataStart, sep - dataStart);
        const value = readAscii(view, sep + 1, dataStart + length - (sep + 1));
        if (key && value) {
          const lower = key.toLowerCase();
          const sensitive =
            lower.includes("author") ||
            lower.includes("software") ||
            lower.includes("gps") ||
            lower.includes("comment") ||
            lower.includes("copyright");
          entries.push({
            key: `png-text-${key}-${offset}`,
            label: key,
            value,
            category: sensitive ? "camera" : "other",
            sensitive,
          });
        }
      }
    } else if (type === "iTXt") {
      // Uncompressed UTF-8 iTXt: keyword\0compressionFlag\0method\0lang\0transKey\0text
      let p = dataStart;
      const end = dataStart + length;
      while (p < end && view.getUint8(p) !== 0) p++;
      const key = readAscii(view, dataStart, p - dataStart);
      if (p + 3 < end) {
        const compressionFlag = view.getUint8(p + 1);
        if (compressionFlag === 0) {
          let cursor = p + 3;
          while (cursor < end && view.getUint8(cursor) !== 0) cursor++;
          cursor++; // skip lang null
          while (cursor < end && view.getUint8(cursor) !== 0) cursor++;
          cursor++; // skip translated keyword null
          const text = readUtf8(view, cursor, end - cursor);
          if (key === "XML:com.adobe.xmp" || text.includes("<x:xmpmeta") || text.includes("<rdf:RDF")) {
            entries.push(...parseXmpSnippet(text));
          } else if (key && text) {
            entries.push({
              key: `png-itxt-${key}-${offset}`,
              label: key,
              value: text,
              category: "other",
              sensitive: true,
            });
          }
        }
      }
    } else if (type === "eXIf" && length >= 8) {
      entries.push(...parseTiffExif(view, dataStart));
    }

    if (type === "IEND") break;
    offset += 12 + length;
  }

  return entries;
}

function parseWebpMetadata(view: DataView): MetadataEntry[] {
  const entries: MetadataEntry[] = [];
  if (view.byteLength < 12) return entries;
  if (readAscii(view, 0, 4) !== "RIFF" || readAscii(view, 8, 4) !== "WEBP") {
    return entries;
  }

  let offset = 12;
  while (offset + 8 <= view.byteLength) {
    const chunkType = readAscii(view, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    if (dataStart + chunkSize > view.byteLength) break;

    if (chunkType === "EXIF" && chunkSize >= 8) {
      const header = readAscii(view, dataStart, 6);
      const tiffStart = header === "Exif" ? dataStart + 6 : dataStart;
      entries.push(...parseTiffExif(view, tiffStart));
    } else if (chunkType === "XMP" && chunkSize > 0) {
      const xml = readUtf8(view, dataStart, chunkSize);
      entries.push(...parseXmpSnippet(xml));
    }

    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return entries;
}

export function extractImageMetadata(
  buffer: ArrayBuffer,
  fileInfo: { name: string; type: string; size: number; width: number; height: number }
): ImageMetadataReport {
  const view = new DataView(buffer);
  const jpegEntries = parseJpegMetadata(view);
  const pngEntries = jpegEntries.length === 0 ? parsePngMetadata(view) : [];
  const webpEntries =
    jpegEntries.length === 0 && pngEntries.length === 0 ? parseWebpMetadata(view) : [];
  const embedded = [...jpegEntries, ...pngEntries, ...webpEntries];

  const hasGps = embedded.some((e) => e.category === "location");
  const hasSensitiveMetadata = embedded.some((e) => e.sensitive);

  const fileEntries: MetadataEntry[] = [
    {
      key: "file-name",
      label: "Filename",
      value: fileInfo.name,
      category: "file",
      sensitive: false,
    },
    {
      key: "file-type",
      label: "MIME Type",
      value: fileInfo.type || "image/unknown",
      category: "file",
      sensitive: false,
    },
    {
      key: "file-dims",
      label: "Dimensions",
      value: `${fileInfo.width} × ${fileInfo.height} px`,
      category: "file",
      sensitive: false,
    },
  ];

  return {
    hasSensitiveMetadata,
    hasGps,
    embeddedTagCount: embedded.length,
    entries: [...embedded, ...fileEntries],
  };
}
