<div align="center">
  <img src="./public/logo.svg" width="76" height="76" alt="Cadre — Open-Source Image, PDF & Document Studio Logo" />
  <h1>Cadre</h1>
  <p><strong>Free, open-source Image, PDF &amp; Document Studio in your browser.</strong></p>
  <p>
    Resize, crop, batch compress images to WebP/AVIF, remove backgrounds, upscale 2×–4×, watermark,
    strip EXIF/GPS, merge &amp; split PDFs, convert PDF ↔ Images, Word (.docx), Markdown, HTML, CSV, and JSON — no watermarks, no signup.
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
    <a href="https://github.com/ZNLong2203/Cadre/issues/new">Report a Bug</a>
    ·
    <a href="https://github.com/ZNLong2203/Cadre/issues/new">Request a Feature</a>
  </p>
</div>

---

## 10-in-1 File & Image Studio

Switch cleanly between **Images** and **PDF & Docs** from the header, or simply drop any supported file onto the **Smart Dropzone** — Cadre detects the file type and opens the right workspace automatically. Every tool also has its own dedicated SEO-friendly URL.

### Image Studio (`/image/*`)
| Tool | URL | Capabilities |
| :--- | :--- | :--- |
| **Transform** | `/image/transform` | Resize (`px`/`%`, lock ratio, Cover/Contain/Stretch), 8-handle Crop, Social Media Presets, Rotate/Straighten/Flip, Edit/Preview toggle, Undo/Redo |
| **Compress** | `/image/compress` | WebP/AVIF/JPEG/PNG conversion, Quality slider or Target KB binary search, Max Edge cap, Batch Queue, Before/After slider, `.ZIP` export |
| **Remove BG** | `/image/remove-bg` | AI Auto Cutout (`@imgly/background-removal`) + instant Smart Color Key (eyedropper, edge-connected flood fill), Refine Brush, backdrop replacement |
| **Enhance** | `/image/enhance` | 1-click histogram Auto Enhance, `2×–4×` detail upscale (up to 4096px), 8 color presets, sharpness/denoise/vignette sliders |
| **Extras** | `/image/extras` | Text/Logo watermarks (9-point anchor or tiled), JPEG EXIF/GPS & PNG `tEXt` privacy stripper, macOS/glass screenshot mockup frames |

### PDF & Docs Studio (`/pdf/*`, `/docs/*`)
| Tool | URL | Capabilities |
| :--- | :--- | :--- |
| **Merge PDF** | `/pdf/merge` | Combine multiple PDFs with cover thumbnails, reorder/reverse sequence, hand off straight to Organize |
| **Organize & Split** | `/pdf/organize` | Visual page grid, range selector (`1-3, 5`), rotate/move/delete per page, extract subset, or split all pages to `.ZIP` |
| **PDF ↔ Image** | `/pdf/image` | Render PDF pages to high-DPI PNG/JPEG/WebP (send straight to Image Studio) or pack photo batches into A4/Letter PDFs |
| **Watermark & Pages** | `/pdf/watermark` | Unicode/Vietnamese-safe text watermarks (single or diagonal tiled) and automatic page numbering with live preview |
| **Convert Docs** | `/docs/convert` | `.docx` ↔ PDF/HTML/Markdown/TXT, PDF → Word (`.docx`)/MD/TXT, and RFC-4180 CSV ↔ JSON with live side-by-side preview |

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
| `npm run build` | Create production build (11 static routes + SEO endpoints) |
| `npm run lint` | Run ESLint checks |
| `npm test` | Run Vitest unit & integration test suites |

---

## Self-Host / Deploy with Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FZNLong2203%2FCadre)

Optional environment variable:
- `NEXT_PUBLIC_SITE_URL` — Custom domain used for canonical URLs, `sitemap.xml`, `robots.txt`, and OpenGraph metadata.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router) & React 19
- **Language**: TypeScript (`strict`)
- **Styling**: Tailwind CSS v4, `lucide-react`, `next-themes`
- **Image Engines**: Canvas API, `@imgly/background-removal`, `jszip`
- **PDF & Docs Engines**: `pdf-lib`, `pdfjs-dist`, `mammoth`, `docx`
- **Testing**: Vitest (8 suites, 50 tests)

## License

MIT © Cadre Contributors
