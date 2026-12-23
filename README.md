<div align="center">
  <img src="./public/logo.svg" width="76" height="76" alt="Cadre — Open-Source Image, PDF & Document Studio Logo" />
  <h1>Cadre</h1>
  <p><strong>Free, open-source Image, PDF &amp; Document Studio in your browser.</strong></p>
  <p>
    Resize, crop, batch compress images to WebP/AVIF, remove backgrounds, upscale 2×–4×, watermark,
    strip EXIF/XMP/GPS metadata, merge &amp; split PDFs, convert PDF ↔ Images, Word (.docx), Markdown, HTML, CSV, and JSON — no watermarks, no signup.
  </p>

  <p>
    <a href="https://cadre-image.vercel.app">
      <img src="https://img.shields.io/badge/Live_Demo-cadre--image.vercel.app-f97316?style=for-the-badge" alt="Live Demo" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-18181b?style=for-the-badge" alt="MIT License" />
    </a>
    <img src="https://img.shields.io/badge/Next.js-15-09090b?style=for-the-badge&logo=next.js" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/TypeScript-5-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  </p>

  <p>
    <a href="https://cadre-image.vercel.app"><strong>Try Cadre Live</strong></a>
    ·
    <a href="./docs/ARCHITECTURE.md">Architecture</a>
    ·
    <a href="https://github.com/ZNLong2203/Cadre/issues/new">Report a Bug</a>
    ·
    <a href="https://github.com/ZNLong2203/Cadre/issues/new">Request a Feature</a>
  </p>

  <br />

  <a href="https://cadre-image.vercel.app">
    <img src="./docs/screenshots/02-transform-studio.png" alt="Cadre Transform Studio — Resize, Crop & Social Presets" width="100%" />
  </a>
  <p><em>Click the preview above to launch <a href="https://cadre-image.vercel.app">cadre-image.vercel.app</a> — includes built-in 1-click sample images, PDFs, Word docs, and CSVs so you can test every tool instantly without uploading your own files.</em></p>
</div>

---

## Screenshots & Live Demo

<table>
  <tr>
    <td width="50%" align="center">
      <a href="https://cadre-image.vercel.app">
        <img src="./docs/screenshots/01-landing.png" alt="Cadre Smart Dropzone & 10-Tool Directory" width="100%" />
      </a>
      <br />
      <sub><strong>Smart Dropzone &amp; 10-Tool Directory</strong> — <a href="https://cadre-image.vercel.app">Try live ↗</a></sub>
    </td>
    <td width="50%" align="center">
      <a href="https://cadre-image.vercel.app/image/compress">
        <img src="./docs/screenshots/03-compress-studio.png" alt="Cadre Batch Compress & Before/After Inspector" width="100%" />
      </a>
      <br />
      <sub><strong>Compress &amp; Before/After Inspector</strong> — <a href="https://cadre-image.vercel.app/image/compress">Try live ↗</a></sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <a href="https://cadre-image.vercel.app/pdf/organize">
        <img src="./docs/screenshots/04-pdf-organize.png" alt="Cadre Visual PDF Organize & Split" width="100%" />
      </a>
      <br />
      <sub><strong>Visual PDF Organize &amp; Split</strong> — <a href="https://cadre-image.vercel.app/pdf/organize">Try live ↗</a></sub>
    </td>
    <td width="50%" align="center">
      <a href="https://cadre-image.vercel.app/docs/convert">
        <img src="./docs/screenshots/05-doc-convert.png" alt="Cadre Document & Word (.docx) Converter" width="100%" />
      </a>
      <br />
      <sub><strong>Document &amp; Word (.docx) Converter</strong> — <a href="https://cadre-image.vercel.app/docs/convert">Try live ↗</a></sub>
    </td>
  </tr>
</table>

---

## 10-in-1 File & Image Studio

Switch cleanly between **Images** and **PDF & Docs** from the header, or simply drop any supported file onto the **Smart Dropzone** — Cadre detects the file type and opens the right workspace automatically. Every tool also has its own dedicated SEO-friendly URL.

### Image Studio (`/image/*`)
| Tool | URL | Capabilities |
| :--- | :--- | :--- |
| **Transform** | `/image/transform` | Resize (`px`/`%`, lock ratio, Cover/Contain/Stretch), 8-handle Crop, Social Media Presets, Rotate/Straighten/Flip, Edit/Preview toggle, Undo/Redo |
| **Compress** | `/image/compress` | WebP/AVIF/JPEG/PNG conversion, Quality slider or Target KB binary search, Max Edge cap, Batch Queue, Before/After slider, `.ZIP` export |
| **Remove BG** | `/image/remove-bg` | AI Auto Cutout (`@imgly/background-removal`) + instant Smart Color Key (eyedropper, edge-connected flood fill), Refine Brush, backdrop replacement |
| **Enhance** | `/image/enhance` | 1-click histogram Auto Enhance, `2×–4×` detail upscale (up to 4096px), 8 color presets, luminance-only Gaussian sharpening, denoise & vignette |
| **Extras** | `/image/extras` | Text/Logo watermarks (9-point anchor or tiled), JPEG/PNG/WebP EXIF/XMP/GPS privacy scanner & stripper, macOS/glass screenshot mockup frames |

### PDF & Docs Studio (`/pdf/*`, `/docs/*`)
| Tool | URL | Capabilities |
| :--- | :--- | :--- |
| **Merge PDF** | `/pdf/merge` | Combine multiple PDFs with cover thumbnails, reorder/reverse sequence, hand off straight to Organize |
| **Organize & Split** | `/pdf/organize` | Visual page grid, range selector (`1-3, 5`), rotate/move/delete per page, extract subset, or split all pages to `.ZIP` |
| **PDF ↔ Image** | `/pdf/image` | Single-load high-DPI batch export to PNG/JPEG/WebP with live progress (or send page straight to Image Studio), plus Images → A4/Letter PDF |
| **Watermark & Pages** | `/pdf/watermark` | Unicode/Vietnamese-safe text watermarks (single or diagonal tiled) and automatic page numbering with live preview |
| **Convert Docs** | `/docs/convert` | Styled `.docx` (bold/italic/code runs), PDF (Unicode canvas + Vector Print PDF), HTML, Markdown, TXT, and RFC-4180 CSV ↔ JSON |

---

## Quality & Performance Highlights

- **Code-split workspaces**: Every heavy studio tool is dynamically loaded via `next/dynamic` so landing pages stay ultra-fast.
- **Lossless-first pipelines**: Vector `pdf-lib` page editing, progressive 2× image downscaling, luminance-only unsharp mask sharpening (no color halos), and lossless PNG handoffs across tools.
- **Comprehensive metadata scanning**: Synchronous zero-dependency scanner inspects JPEG (`EXIF`, `XMP`, `COM`), PNG (`eXIf`, `tEXt`, `iTXt`), and WebP (`EXIF`, `XMP `).
- **Abort-safe single-load PDF rendering**: Batch ZIP exports parse PDFs once with live progress counters.
- **Multilingual UI (`EN` / `VI` / `中文`)**: Instant switcher between English, Vietnamese, and Simplified Chinese (including `chi_sim+eng` and `eng+vie` offline OCR).

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for full engineering details.

---

## Quick Start

```bash
git clone https://github.com/ZNLong2203/Cadre.git
cd Cadre
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start local development server |
| `npm run build` | Create production build (11 static tool routes + SEO endpoints) |
| `npm run lint` | Run ESLint checks |
| `npm test` | Run all Vitest engine & React UI component tests |

---

## Self-Host / Deploy with Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FZNLong2203%2FCadre)

Optional environment variables:
- `NEXT_PUBLIC_SITE_URL` — Custom domain used for canonical URLs, `sitemap.xml`, `robots.txt`, and OpenGraph metadata.
- `GEMINI_API_KEY` — Enables optional server-side **Smart AI Convert & OCR** (`gemini-3.5-flash-lite` with automatic fallback to `gemini-3.1-flash-lite` → `gemini-3.8-flash` → `gemini-2.5-flash-lite`) inside `/docs/convert` for scanned PDFs, complex tables, and multi-column layouts. See [.env.example](./.env.example).
- `GEMINI_MODEL` — Optional Gemini model override (default: `gemini-3.5-flash-lite`).

---

## Tech Stack

- **Framework**: Next.js 15 (App Router) & React 19
- **Language**: TypeScript (`strict`)
- **Styling**: Tailwind CSS v4, `lucide-react`, `next-themes`
- **Image Engines**: Canvas API, `@imgly/background-removal`, `jszip`
- **PDF & Docs Engines**: `pdf-lib`, `pdfjs-dist`, `docx-preview`, `mammoth`, `docx`, `marked`, `turndown`, `dompurify`, `tesseract.js` (offline VN/EN OCR), `@google/genai` (optional Gemini 3.5 Flash-Lite AI Convert with automatic fallback)
- **Testing**: Vitest, `jsdom`, `@testing-library/react`

## License

MIT © Cadre Contributors
