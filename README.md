<div align="center">
  <img src="./public/logo.svg" width="76" height="76" alt="Cadre — Open-Source Browser Image Studio Logo" />
  <h1>Cadre</h1>
  <p><strong>Free, private, 100% client-side browser image studio.</strong></p>
  <p>
    Resize, crop, batch compress to WebP/AVIF, remove backgrounds with AI, upscale 2×–4×,
    add watermarks, frame mockups, and strip EXIF/GPS metadata — directly in your browser with zero uploads.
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
    <img src="https://img.shields.io/badge/Privacy-Zero_Uploads-10b981?style=for-the-badge" alt="Zero Uploads" />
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

## Why Cadre?

Most free online image editors upload your personal or client files to remote servers, slap watermarks on exports, lock batch processing behind paywalls, or throttle file sizes. **Cadre** replaces all of them with a single fast, open-source workspace running natively inside your browser.

| Feature | Cadre | Typical Online Image Tools |
| :--- | :---: | :---: |
| **Uploads to external servers** | Never (0 bytes uploaded) | Usually required |
| **Free & Open Source (MIT)** | Yes | Closed source / Freemium |
| **No watermarks or signup** | Yes | Often gated |
| **Batch compression + `.ZIP` export** | Built-in | Paid tier |
| **Target file size (KB) search** | Built-in | Rare |
| **AI background removal (in-browser)** | Yes (ONNX / WASM) | Paid API credits |
| **Offline Smart Color Key + Refine Brush** | Built-in | Rare |
| **English & Vietnamese UI + Dark/Light** | Built-in | Single language |

---

## 5-in-1 Image Studio

Every tool shares one seamless working image — click **Use in Studio** in any workspace to chain edits (for example: *Remove BG → Transform Preset → Mockup Frame → Compress to WebP*).

### 1. Transform — Resize, Crop & Rotate
- **Resize** in `px` or `%` with aspect-ratio lock, quick scale chips (`25%`–`200%`), and `Cover / Contain / Stretch` fit modes (plus padding color or transparency).
- **Interactive 8-handle Crop** with rule-of-thirds overlay, pixel-accurate aspect ratio locks (`Free`, `Original`, `1:1`, `4:5`, `4:3`, `3:2`, `16:9`, `9:16`, `2:1`), and smooth pointer dragging.
- **Social Media Presets** for Instagram, YouTube, Facebook, X / Twitter, LinkedIn, and standard 1080p/4K sizes.
- **Rotate & Straighten** (`±90°`, flip horizontal/vertical, `-45°..+45°` straightening slider).
- **Edit / Preview toggle**, Undo/Redo (`⌘/Ctrl+Z`, `⌘/Ctrl+⇧+Z`), clipboard paste (`⌘/Ctrl+V`), copy as PNG, and live output size estimation.

### 2. Compress & Convert — Batch Queue + ZIP
- Convert seamlessly between **WebP**, **AVIF** (when supported by your browser), **JPEG**, and **PNG**.
- Choose **Quality slider (`10%–100%`)** or **Target KB mode** (binary-search algorithm automatically finds the highest quality that fits under your byte budget).
- Optional **Max Edge cap** (`2560`, `1920`, `1280`, `800 px`) with crisp progressive downscaling.
- Drop multiple images into the **Batch Queue**, inspect live **Before/After** comparisons, view total bytes saved, and download everything as a single `.ZIP` via `jszip`.

### 3. Remove Background — AI + Smart Color Key
- **AI Auto Cutout**: Runs `@imgly/background-removal` (ONNX / WebAssembly) locally inside your browser — choose between *Fast (Quint8)* and *High Quality (FP16)* models. Weights download once and cache locally.
- **Smart Color Key (Instant & Offline)**: Auto-samples the corner backdrop, includes a canvas **Eyedropper**, adjustable tolerance & edge feathering, and **edge-connected flood fill** so matching colors inside the subject stay intact.
- **Manual Refine Brush**: Erase or restore edges directly on the cutout mask with adjustable brush size and undo history.
- **Backdrop Replacement**: Export transparent PNG/WebP, or swap in solid colors, 6 curated gradients, or a custom uploaded background image with optional soft drop shadow.

### 4. Enhance & Upscale — Auto Fix & Color Grading
- **1-Click Auto Enhance** computed from your image's luminance histogram (2nd/98th percentiles) and saturation.
- **Detail Upscale (`1×`, `2×`, `3×`, `4×`)** using multi-step progressive scaling and adaptive sharpening (safely capped at `4096px` max edge).
- **8 Curated Color Presets**: Original, Vivid, Warm Film, Nordic, B&W Crisp, Matte, Dramatic, and Golden.
- Fine-tune **Brightness**, **Contrast**, **Saturation**, **Warmth**, **Sharpness**, **Denoise**, and **Vignette** with a split **Before/After** slider or single view.

### 5. Extras — Watermark, EXIF Privacy & Mockup Frame
- **Watermark**: Text or Logo image watermarks, 9-point anchor grid or diagonal repeating **Tiled** layout, color, opacity, angle, and margin controls.
- **EXIF & Metadata Privacy Inspector**: Zero-dependency binary parser reads JPEG EXIF/GPS coordinates and PNG `tEXt` chunks offline, flags sensitive location/device tags, and strips all metadata in one click with re-scan verification (`0 tags`).
- **Mockup Frame Generator**: 8 curated gradient backdrops, aspect ratios (`Auto`, `16:9`, `4:3`, `1:1`, `4:5`), padding, corner radius, soft/deep shadows, and `macOS Dark`, `macOS Light`, or `Glass` window chrome.

---

## How Privacy Works

```text
Your Device (Browser)
  ├─ Image Decode      → HTML5 Image / Canvas API
  ├─ Processing        → Pure TypeScript pixel & geometry engines
  ├─ AI Cutout         → WebAssembly / ONNX Runtime (cached locally)
  ├─ Batch Packaging   → JSZip in memory
  └─ Export            → Local Blob Download / Clipboard API
                         (0 server requests · 0 uploaded bytes)
```

---

## Quick Start (Local Development)

```bash
git clone https://github.com/ZNLong2203/Cadre.git
cd Cadre
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint checks |
| `npm test` | Run all Vitest unit & integration test suites |

---

## Self-Host / Deploy with Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FZNLong2203%2FCadre)

Optional environment variable:
- `NEXT_PUBLIC_SITE_URL` — Set your custom domain (e.g. `https://yourdomain.com`) so canonical URLs, `sitemap.xml`, `robots.txt`, and OpenGraph tags point to it automatically.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router) & React 19
- **Language**: TypeScript (`strict`)
- **Styling**: Tailwind CSS v4, `lucide-react`, `next-themes`
- **Client-Side Libraries**: `@imgly/background-removal` (lazy-loaded), `jszip` (lazy-loaded)
- **Testing**: Vitest (6 suites, 39 tests)

---

## Contributing

Contributions, bug reports, and feature ideas are welcome! Feel free to open an issue or submit a pull request on [GitHub](https://github.com/ZNLong2203/Cadre).

## License

Released under the [MIT License](./LICENSE) © Cadre Contributors.
