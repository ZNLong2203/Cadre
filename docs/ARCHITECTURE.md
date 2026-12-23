# Cadre — Architecture & Engineering Notes

Cadre is a multi-suite **Image, PDF & Document Studio** built with **Next.js 15 (App Router)**, **React 19**, **TypeScript (`strict`)**, and **Tailwind CSS v4**. Every core engine runs directly inside the user's browser with zero backend dependencies.

## 1. Directory Structure

```text
src/
├── app/
│   ├── layout.tsx                  # Root metadata, JSON-LD schema, providers
│   ├── page.tsx                    # Smart Universal Dropzone landing page
│   ├── [suite]/[tool]/page.tsx     # 10 statically generated SEO tool routes
│   ├── opengraph-image.tsx         # Dynamic 1200×630 PNG social card
│   ├── robots.ts / sitemap.ts      # Search crawler discovery (11 URLs)
│   └── manifest.ts                 # PWA manifest
├── components/
│   ├── providers/                  # Theme, EN/VI locale, persistent file session
│   ├── studio/                     # Header, Logo, Smart Dropzone, BeforeAfterSlider
│   └── tools/
│       ├── transform/              # Resize, 8-handle Crop, Rotate, Presets
│       ├── compress/               # Quality / Target KB, Batch Queue + ZIP
│       ├── remove-bg/              # AI Auto + Smart Color Key + Refine Brush
│       ├── enhance/                # Auto Enhance, 2×–4× Upscale, Presets
│       ├── extras/                 # Watermark, EXIF/XMP Privacy, Mockup Frame
│       ├── pdf/                    # Merge, Organize, PDF↔Image, Watermark
│       └── docs/                   # DOCX/PDF/MD/HTML/CSV/JSON Converter
└── lib/
    ├── site-config.ts              # Canonical URL, SEO keywords, feature list
    ├── tool-routes.ts              # Route registry & smart file detector
    ├── i18n/dictionaries.ts        # Full English (default) & Vietnamese copy
    ├── image-engine/               # Pure geometry, transform, compress, bg, enhance, exif, extras
    └── doc-engine/                 # Pure pdf-lib, dynamic pdfjs-dist, mammoth, docx, CSV/MD
```

## 2. Performance & Bundle Splitting

- All 10 editing workspaces are lazy-loaded via `next/dynamic({ ssr: false })` inside `src/components/studio/studio-app.tsx`, keeping heavy engines (`pdf-lib`, `pdfjs-dist`, `mammoth`, `docx`, `jszip`, `@imgly/background-removal`) out of the initial page payload.
- Sample generators (`sample-images.ts`, `sample-docs.ts`) are dynamically imported only when clicked.
- PDF batch export (`renderAllPdfPagesToBlobs`) parses the PDF once and renders pages sequentially with live progress, destroying the `pdfjs` loading task cleanly via `AbortSignal` on navigation/unmount.
- `public/pdf.worker.min.mjs` is copied automatically on `postinstall` so PDF rendering works with zero external CDN requests.

## 3. Quality & Fidelity Guarantees

| Area | Technique |
| :--- | :--- |
| **Image Downscaling** | Progressive 2× halving passes prevent aliasing and preserve crisp edges. |
| **Image Sharpening** | 8-neighbor Gaussian 3×3 **luminance-only** unsharp mask enhances detail without RGB color fringing. |
| **Cross-Tool Chaining** | **Use in Studio** hands off lossless PNG blobs between tools to prevent generational compression loss. |
| **PDF Manipulation** | `pdf-lib` copies/reorders/rotates vector PDF objects losslessly without re-rasterizing pages. |
| **Unicode Watermarks & PDF Text** | Offscreen Canvas PNG overlays (2× A4 DPI) guarantee full Vietnamese diacritics & Unicode fidelity with character-level wrapping, bullet dots, and page numbers. |
| **Vector Selectable PDFs** | **Print / Vector PDF** inside the Document Converter prints styled HTML via a hidden iframe for crisp vector text, tables, and embedded images. |
| **Rich Word (`.docx`) Output** | `parseInlineMarkdownRuns` preserves `**bold**`, `*italic*`, and `` `code` `` styling as native OpenXML `TextRun`s. |

## 4. Zero-Dependency Metadata Scanner

`src/lib/image-engine/exif.ts` synchronously scans raw `ArrayBuffer` bytes across:
- **JPEG**: `APP1` TIFF EXIF/GPS (little- & big-endian), `APP1` Adobe XMP XML, and `COM` comments.
- **PNG**: `eXIf` TIFF chunks, `tEXt` chunks, and uncompressed UTF-8 `iTXt` (including `XML:com.adobe.xmp`).
- **WebP**: RIFF `EXIF` and `XMP ` chunks.

Stripping re-encodes through a fresh Canvas and immediately re-scans the output to verify `0 embedded tags`.

## 5. Testing

Run the full test suite with `npm test`:
- **Engine Unit & Integration Tests (`node` env)**: geometry, compression binary search, smart color key flood fill, histogram auto-enhance & luminance sharpening, multi-format EXIF/XMP parsing, PDF merge/organize/split/stamp, CSV↔JSON, MD↔HTML, DOCX round-trip with `mammoth`, and smart file routing.
- **React UI Component Tests (`jsdom` env)**: `StudioHeader` (suite switcher, EN/VI toggle, Home visibility), `DropzoneStage` (filter tabs, card selection, FAQ), and `BeforeAfterSlider` (keyboard accessibility).
