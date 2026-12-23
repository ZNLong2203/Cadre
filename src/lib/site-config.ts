export const SITE_NAME = "Cadre";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://cadre-image.vercel.app";

export const GITHUB_URL = "https://github.com/ZNLong2203/Cadre";

export const SITE_TITLE =
  "Cadre — Image, PDF & Document Studio | Resize, Compress, Merge & Convert";

export const SITE_DESCRIPTION =
  "Free open-source online image, PDF, and document studio. Resize, crop, batch compress to WebP/AVIF, remove backgrounds, upscale, watermark, strip EXIF, merge & split PDFs, convert PDF ↔ Images, Word (.docx), Markdown, HTML, CSV, and JSON.";

export const SITE_KEYWORDS = [
  "free online image editor",
  "browser image studio",
  "resize image online free",
  "compress image to webp",
  "compress image to avif",
  "batch image compressor zip",
  "ai background remover online free",
  "image upscaler online free",
  "add watermark to photo",
  "remove exif metadata online",
  "screenshot mockup generator",
  "merge pdf online free",
  "split pdf pages",
  "pdf to image converter",
  "images to pdf converter",
  "add watermark to pdf",
  "docx to pdf converter",
  "pdf to word docx",
  "csv to json converter",
  "markdown to pdf",
  "open source file toolkit",
  "cadre studio",
];

export const SITE_FEATURES = [
  "Resize, crop with 8 handles, rotate, straighten, flip, and apply social media presets",
  "Batch image compression with target KB search and ZIP download (WebP, AVIF, JPEG, PNG)",
  "In-browser AI background removal and Smart Color Key with refine brush",
  "One-click histogram Auto Enhance, 2×–4× detail upscaling, and 8 color presets",
  "Text and logo watermarks, EXIF/GPS metadata stripper, and macOS/glass mockup frames",
  "Merge multiple PDF files, reorder/rotate/delete pages, extract ranges, and split to ZIP",
  "Convert PDF pages to PNG/JPEG/WebP or turn image batches into A4/Letter PDFs",
  "Stamp Unicode text watermarks and automatic page numbers on PDFs",
  "Convert between Word (.docx), PDF, Markdown, HTML, plain text, CSV, and JSON",
];
