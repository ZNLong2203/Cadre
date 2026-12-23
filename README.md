# Cadre

<p align="left">
  <img src="./public/logo.svg" width="56" height="56" alt="Cadre Logo" />
</p>

**100% client-side, privacy-first open-source browser image studio.**  
Edit, resize, crop, batch-compress, remove backgrounds, enhance, upscale, watermark, frame mockups, and strip EXIF metadata directly in your browser — no servers, no uploads, no API keys required.

- **Live Demo**: [cadre-flax.vercel.app](https://cadre-flax.vercel.app)
- **Source**: [github.com/ZNLong2203/Cadre](https://github.com/ZNLong2203/Cadre)

## Highlights

- **Privacy by design**: Every operation runs locally inside your browser using HTML5 Canvas, WebAssembly, and ONNX. Your images never leave your device.
- **English & Vietnamese (EN / VI)**: English by default with instant switching to Vietnamese via the header toggle.
- **Dark & Light Themes**: Crisp Swiss/industrial monochrome studio design with vermilion accents.
- **Cross-Tool Workflow**: Click **Use in Studio** in any tool to commit the processed result straight into the working image and keep editing seamlessly across all 5 suites.

## Features (All 5 Suites Live)

- [x] **Transform**: Resize (`px`/`%`, lock ratio, Cover/Contain/Stretch), interactive 8-handle Crop with rule-of-thirds & aspect locks, Rotate (`±90°` + `-45°..+45°` straighten), Flip H/V, Social Media Presets, Edit/Preview toggle, Undo/Redo, Clipboard Paste & Copy, WebP/PNG/JPEG/AVIF Export.
- [x] **Compress & Convert (Batch + ZIP)**: Real-time Before/After preview, Quality slider OR Target KB binary-search compression, Max Edge cap, WebP/JPEG/PNG/AVIF conversion, multi-image batch queue, total savings summary, and single `.ZIP` download.
- [x] **Remove Background**: In-browser AI cutout (`@imgly/background-removal`, Fast Quint8 & High Quality FP16 models) + instant 100% offline **Smart Color Key** (eyedropper, edge-connected flood fill, tolerance & feathering), manual **Erase/Restore Refine Brush** with undo, plus transparent/solid/gradient/image backdrops and optional drop shadow.
- [x] **Enhance & Upscale**: 1-click histogram **Auto Enhance**, progressive `2× / 3× / 4×` detail upscale (safely capped at 4096px max edge), 8 curated color presets, Brightness/Contrast/Saturation/Warmth/Sharpness/Denoise/Vignette sliders, and interactive Before/After split view.
- [x] **Extras**:
  - **Watermark**: Text or Logo watermarks, 9-point anchor grid or diagonal repeating tile mode, opacity/angle/margin controls.
  - **EXIF Privacy**: Zero-dependency binary parser for JPEG EXIF/GPS and PNG `tEXt` metadata with 1-click **Strip Metadata & Download** + re-scan verification.
  - **Mockup Frame**: 8 gradient backdrops, ratio presets (`Auto`, `16:9`, `4:3`, `1:1`, `4:5`), padding, corner radius, soft/deep shadows, and `macOS Dark` / `macOS Light` / `Glass` frames.

## Getting Started

```bash
git clone https://github.com/ZNLong2203/Cadre.git
cd Cadre
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Scripts

- `npm run dev` — Start local development server
- `npm run build` — Create production build
- `npm run start` — Serve production build
- `npm run lint` — Run ESLint
- `npm test` — Run Vitest unit tests

## License

MIT © Cadre Contributors
