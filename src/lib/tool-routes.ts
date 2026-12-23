export type SuiteId = "images" | "docs";

export type ImageToolId =
  | "transform"
  | "compress"
  | "remove-bg"
  | "enhance"
  | "extras";

export type DocToolId =
  | "pdf-merge"
  | "pdf-organize"
  | "pdf-image"
  | "pdf-watermark"
  | "doc-convert";

export type AnyToolId = ImageToolId | DocToolId;

export interface ToolRouteDef {
  suite: SuiteId;
  tool: AnyToolId;
  segmentSuite: "image" | "pdf" | "docs";
  segmentTool: string;
  path: string;
  seoTitle: string;
  seoDescription: string;
}

export const TOOL_ROUTES: ToolRouteDef[] = [
  // Image Suite
  {
    suite: "images",
    tool: "transform",
    segmentSuite: "image",
    segmentTool: "transform",
    path: "/image/transform",
    seoTitle: "Resize, Crop & Rotate Images Online",
    seoDescription:
      "Resize images by px or %, crop with 8 handles and social media presets, rotate, straighten, and flip directly in your browser.",
  },
  {
    suite: "images",
    tool: "compress",
    segmentSuite: "image",
    segmentTool: "compress",
    path: "/image/compress",
    seoTitle: "Batch Image Compressor & Converter (WebP, AVIF, JPEG, PNG)",
    seoDescription:
      "Compress single or batch images by quality or exact target KB, compare Before/After live, and download everything as a ZIP.",
  },
  {
    suite: "images",
    tool: "remove-bg",
    segmentSuite: "image",
    segmentTool: "remove-bg",
    path: "/image/remove-bg",
    seoTitle: "AI Background Remover & Smart Color Key",
    seoDescription:
      "Remove image backgrounds cleanly with in-browser AI cutout or instant Smart Color Key, refine brush, and custom backdrops.",
  },
  {
    suite: "images",
    tool: "enhance",
    segmentSuite: "image",
    segmentTool: "enhance",
    path: "/image/enhance",
    seoTitle: "Photo Enhancer, 2×–4× Upscaler & Color Presets",
    seoDescription:
      "One-click histogram Auto Enhance, 2×–4× detail upscaling, 8 color grading presets, sharpening, denoise, and split comparison.",
  },
  {
    suite: "images",
    tool: "extras",
    segmentSuite: "image",
    segmentTool: "extras",
    path: "/image/extras",
    seoTitle: "Watermark Maker, EXIF/GPS Stripper & Mockup Generator",
    seoDescription:
      "Add single or tiled watermarks, inspect and remove embedded EXIF/GPS metadata, and wrap screenshots in macOS or glass mockups.",
  },

  // PDF & Docs Suite
  {
    suite: "docs",
    tool: "pdf-merge",
    segmentSuite: "pdf",
    segmentTool: "merge",
    path: "/pdf/merge",
    seoTitle: "Merge PDF Files Online Free",
    seoDescription:
      "Combine multiple PDF files in any order with live page thumbnails, reverse order, and instant single-file download.",
  },
  {
    suite: "docs",
    tool: "pdf-organize",
    segmentSuite: "pdf",
    segmentTool: "organize",
    path: "/pdf/organize",
    seoTitle: "Split, Reorder, Rotate & Delete PDF Pages",
    seoDescription:
      "Visually reorganize PDF pages, rotate individual pages, extract ranges, or split an entire PDF into separate files inside a ZIP.",
  },
  {
    suite: "docs",
    tool: "pdf-image",
    segmentSuite: "pdf",
    segmentTool: "image",
    path: "/pdf/image",
    seoTitle: "PDF to Image (PNG/JPEG/WebP) & Images to PDF Converter",
    seoDescription:
      "Convert PDF pages into crisp high-DPI images or combine multiple photos into a formatted A4/Letter PDF document.",
  },
  {
    suite: "docs",
    tool: "pdf-watermark",
    segmentSuite: "pdf",
    segmentTool: "watermark",
    path: "/pdf/watermark",
    seoTitle: "Add Watermark & Page Numbers to PDF",
    seoDescription:
      "Stamp Unicode text watermarks (single or diagonal tiled) and customizable page numbers onto any PDF with live preview.",
  },
  {
    suite: "docs",
    tool: "doc-convert",
    segmentSuite: "docs",
    segmentTool: "convert",
    path: "/docs/convert",
    seoTitle: "Document Converter — DOCX, PDF, Markdown, HTML, CSV & JSON",
    seoDescription:
      "Convert between Word (.docx), PDF, Markdown, HTML, plain text, CSV, and JSON seamlessly in your browser with live preview.",
  },
];

export const IMAGE_TOOLS: ImageToolId[] = [
  "transform",
  "compress",
  "remove-bg",
  "enhance",
  "extras",
];

export const DOC_TOOLS: DocToolId[] = [
  "pdf-merge",
  "pdf-organize",
  "pdf-image",
  "pdf-watermark",
  "doc-convert",
];

export function isImageTool(tool: AnyToolId): tool is ImageToolId {
  return (IMAGE_TOOLS as readonly string[]).includes(tool);
}

export function getSuiteForTool(tool: AnyToolId): SuiteId {
  return isImageTool(tool) ? "images" : "docs";
}

export function getRouteForTool(tool: AnyToolId): ToolRouteDef {
  return TOOL_ROUTES.find((r) => r.tool === tool) ?? TOOL_ROUTES[0];
}

export function resolveRouteParams(
  segmentSuite: string,
  segmentTool: string
): ToolRouteDef | null {
  return (
    TOOL_ROUTES.find(
      (r) =>
        r.segmentSuite === segmentSuite.toLowerCase() &&
        r.segmentTool === segmentTool.toLowerCase()
    ) ?? null
  );
}

export const DOC_EXTENSIONS = [
  ".docx",
  ".md",
  ".markdown",
  ".txt",
  ".html",
  ".htm",
  ".csv",
  ".json",
] as const;

export function getFileExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

export function isPdfFile(file: { name: string; type: string }): boolean {
  return file.type === "application/pdf" || getFileExtension(file.name) === ".pdf";
}

export function isImageFile(file: { name: string; type: string }): boolean {
  if (file.type.startsWith("image/")) return true;
  const ext = getFileExtension(file.name);
  return [".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif", ".svg", ".bmp"].includes(
    ext
  );
}

export function isDocFile(file: { name: string; type: string }): boolean {
  const ext = getFileExtension(file.name);
  if ((DOC_EXTENSIONS as readonly string[]).includes(ext)) return true;
  return (
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    file.type === "text/markdown" ||
    file.type === "text/html" ||
    file.type === "text/csv" ||
    file.type === "application/json" ||
    file.type === "text/plain"
  );
}

export function detectTargetToolForFiles(
  files: Array<{ name: string; type: string }>,
  currentSuite: SuiteId,
  currentTool: AnyToolId
): { suite: SuiteId; tool: AnyToolId; kind: "image" | "pdf" | "doc" } | null {
  if (files.length === 0) return null;

  const pdfCount = files.filter(isPdfFile).length;
  const imageCount = files.filter(isImageFile).length;
  const docCount = files.filter(isDocFile).length;

  if (pdfCount > 0 && pdfCount >= imageCount && pdfCount >= docCount) {
    if (
      currentTool === "pdf-organize" ||
      currentTool === "pdf-image" ||
      currentTool === "pdf-watermark" ||
      currentTool === "doc-convert"
    ) {
      return { suite: "docs", tool: currentTool, kind: "pdf" };
    }
    if (pdfCount > 1) {
      return { suite: "docs", tool: "pdf-merge", kind: "pdf" };
    }
    return { suite: "docs", tool: "pdf-organize", kind: "pdf" };
  }

  if (docCount > 0 && docCount >= imageCount) {
    return { suite: "docs", tool: "doc-convert", kind: "doc" };
  }

  if (imageCount > 0) {
    if (currentTool === "pdf-image") {
      return { suite: "docs", tool: "pdf-image", kind: "image" };
    }
    if (currentSuite === "images") {
      return {
        suite: "images",
        tool: imageCount > 1 ? "compress" : currentTool,
        kind: "image",
      };
    }
    return {
      suite: "images",
      tool: imageCount > 1 ? "compress" : "transform",
      kind: "image",
    };
  }

  return null;
}
