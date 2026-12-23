export interface EnhanceSettings {
  upscaleFactor: 1 | 2 | 3 | 4;
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  warmth: number; // -100..100
  sharpness: number; // 0..100
  denoise: number; // 0..100
  vignette: number; // 0..100
  presetId: string;
}

export const DEFAULT_ENHANCE_SETTINGS: EnhanceSettings = {
  upscaleFactor: 1,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  sharpness: 0,
  denoise: 0,
  vignette: 0,
  presetId: "none",
};

export interface EnhancePreset {
  id: string;
  labelKey:
    | "none"
    | "vivid"
    | "warmFilm"
    | "nordic"
    | "bwCrisp"
    | "matte"
    | "dramatic"
    | "golden";
  swatch: string;
  values: Partial<EnhanceSettings>;
}

export const ENHANCE_PRESETS: EnhancePreset[] = [
  {
    id: "none",
    labelKey: "none",
    swatch: "linear-gradient(135deg, #e4e4e7, #71717a)",
    values: { brightness: 0, contrast: 0, saturation: 0, warmth: 0, sharpness: 0, denoise: 0, vignette: 0 },
  },
  {
    id: "vivid",
    labelKey: "vivid",
    swatch: "linear-gradient(135deg, #38bdf8, #f97316)",
    values: { brightness: 6, contrast: 18, saturation: 28, warmth: 4, sharpness: 24, denoise: 0, vignette: 8 },
  },
  {
    id: "warm-film",
    labelKey: "warmFilm",
    swatch: "linear-gradient(135deg, #fcd34d, #b45309)",
    values: { brightness: 4, contrast: 10, saturation: -6, warmth: 32, sharpness: 10, denoise: 12, vignette: 24 },
  },
  {
    id: "nordic",
    labelKey: "nordic",
    swatch: "linear-gradient(135deg, #cbd5e1, #334155)",
    values: { brightness: 5, contrast: 12, saturation: -24, warmth: -26, sharpness: 18, denoise: 8, vignette: 10 },
  },
  {
    id: "bw-crisp",
    labelKey: "bwCrisp",
    swatch: "linear-gradient(135deg, #f4f4f5, #18181b)",
    values: { brightness: 2, contrast: 28, saturation: -100, warmth: 0, sharpness: 30, denoise: 0, vignette: 18 },
  },
  {
    id: "matte",
    labelKey: "matte",
    swatch: "linear-gradient(135deg, #d6d3d1, #57534e)",
    values: { brightness: 12, contrast: -16, saturation: -14, warmth: 10, sharpness: 0, denoise: 10, vignette: 15 },
  },
  {
    id: "dramatic",
    labelKey: "dramatic",
    swatch: "linear-gradient(135deg, #52525b, #09090b)",
    values: { brightness: -6, contrast: 36, saturation: 12, warmth: -6, sharpness: 38, denoise: 0, vignette: 40 },
  },
  {
    id: "golden",
    labelKey: "golden",
    swatch: "linear-gradient(135deg, #fef08a, #ea580c)",
    values: { brightness: 8, contrast: 14, saturation: 18, warmth: 42, sharpness: 14, denoise: 6, vignette: 14 },
  },
];

function clamp255(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

export function computeUpscaleDimensions(
  srcW: number,
  srcH: number,
  factor: 1 | 2 | 3 | 4,
  maxEdge = 4096
): { width: number; height: number; capped: boolean } {
  const safeW = Math.max(1, Math.round(srcW));
  const safeH = Math.max(1, Math.round(srcH));
  const targetW = safeW * factor;
  const targetH = safeH * factor;
  const longest = Math.max(targetW, targetH);

  if (longest <= maxEdge) {
    return { width: targetW, height: targetH, capped: false };
  }

  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(targetW * scale)),
    height: Math.max(1, Math.round(targetH * scale)),
    capped: true,
  };
}

/**
 * Computes balanced auto-enhance adjustments using luminance histogram
 * 2nd / 98th percentiles and average saturation.
 */
export function computeAutoEnhanceFromHistogram(
  pixels: Uint8ClampedArray
): Pick<EnhanceSettings, "brightness" | "contrast" | "saturation" | "sharpness"> {
  const hist = new Uint32Array(256);
  let total = 0;
  let lumSum = 0;
  let satSum = 0;

  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 16) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const lum = Math.min(255, Math.max(0, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
    hist[lum] += 1;
    lumSum += lum;
    total += 1;

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    satSum += maxC > 0 ? (maxC - minC) / maxC : 0;
  }

  if (total === 0) {
    return { brightness: 0, contrast: 0, saturation: 0, sharpness: 20 };
  }

  const lowTarget = total * 0.02;
  const highTarget = total * 0.98;
  let acc = 0;
  let p2 = 0;
  let p98 = 255;

  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= lowTarget) {
      p2 = v;
      break;
    }
  }
  acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= highTarget) {
      p98 = v;
      break;
    }
  }

  const avgLum = lumSum / total;
  const avgSat = satSum / total;
  const range = Math.max(20, p98 - p2);

  // Pull dark/bright exposures gently toward balanced studio midpoint (~128)
  const brightness = Math.max(-35, Math.min(35, Math.round((128 - avgLum) * 0.35)));
  // Expand compressed tonal range modestly
  const contrast = Math.max(0, Math.min(38, Math.round(((220 - range) / 220) * 48)));
  // Slight vibrance boost when image looks flat/muted
  const saturation = Math.max(0, Math.min(28, Math.round((0.42 - avgSat) * 45)));

  return {
    brightness,
    contrast,
    saturation,
    sharpness: 22,
  };
}

/**
 * Pure pixel-level enhancement pipeline:
 * 1) Brightness, Contrast, Warmth, Saturation, Vignette
 * 2) Optional light edge-preserving 3×3 denoise
 * 3) Optional unsharp-mask convolution sharpening
 */
export function applyPixelEnhancements(
  srcData: Uint8ClampedArray,
  width: number,
  height: number,
  settings: EnhanceSettings
): Uint8ClampedArray {
  const len = width * height * 4;
  const out = new Uint8ClampedArray(len);

  const brightOffset = settings.brightness * 1.4;
  const contrastFactor =
    (259 * (settings.contrast * 1.25 + 255)) /
    (255 * (259 - settings.contrast * 1.25));
  const satFactor = 1 + settings.saturation / 100;
  const warmShift = settings.warmth * 0.55;
  const vigStrength = Math.max(0, settings.vignette) / 100;
  const cx = width / 2;
  const cy = height / 2;
  const maxDistSq = cx * cx + cy * cy || 1;

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    const dySq = dy * dy;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      let r = srcData[idx];
      let g = srcData[idx + 1];
      let b = srcData[idx + 2];
      const a = srcData[idx + 3];

      // Brightness + Warmth
      r = r + brightOffset + warmShift;
      g = g + brightOffset + warmShift * 0.15;
      b = b + brightOffset - warmShift;

      // Contrast
      r = contrastFactor * (r - 128) + 128;
      g = contrastFactor * (g - 128) + 128;
      b = contrastFactor * (b - 128) + 128;

      // Saturation
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * satFactor;
      g = gray + (g - gray) * satFactor;
      b = gray + (b - gray) * satFactor;

      // Radial vignette
      if (vigStrength > 0) {
        const dx = x - cx;
        const normDistSq = (dx * dx + dySq) / maxDistSq;
        const factor = Math.max(0.15, 1 - normDistSq * vigStrength * 0.85);
        r *= factor;
        g *= factor;
        b *= factor;
      }

      out[idx] = clamp255(r);
      out[idx + 1] = clamp255(g);
      out[idx + 2] = clamp255(b);
      out[idx + 3] = a;
    }
  }

  let working = out;

  // Light edge-preserving denoise (weighted 3×3 bilateral approximation)
  if (settings.denoise > 0 && width >= 3 && height >= 3) {
    const strength = Math.min(1, settings.denoise / 100);
    const threshold = 22 + strength * 48;
    const denoised = new Uint8ClampedArray(working);

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        const cr = working[idx];
        const cg = working[idx + 1];
        const cb = working[idx + 2];

        let rSum = cr * 2;
        let gSum = cg * 2;
        let bSum = cb * 2;
        let wSum = 2;

        const offsets = [
          -width * 4,
          width * 4,
          -4,
          4,
        ];
        for (let k = 0; k < 4; k++) {
          const nIdx = idx + offsets[k];
          const nr = working[nIdx];
          const ng = working[nIdx + 1];
          const nb = working[nIdx + 2];
          const diff = Math.abs(nr - cr) + Math.abs(ng - cg) + Math.abs(nb - cb);
          if (diff < threshold) {
            const w = (1 - diff / threshold) * strength * 1.4;
            rSum += nr * w;
            gSum += ng * w;
            bSum += nb * w;
            wSum += w;
          }
        }

        denoised[idx] = clamp255(rSum / wSum);
        denoised[idx + 1] = clamp255(gSum / wSum);
        denoised[idx + 2] = clamp255(bSum / wSum);
      }
    }
    working = denoised;
  }

  // 8-neighbor Gaussian 3×3 luminance-only unsharp mask:
  // sharpens structural detail sharply with zero RGB chroma fringing.
  if (settings.sharpness > 0 && width >= 3 && height >= 3) {
    const amount = (settings.sharpness / 100) * 1.45;
    const pixelCount = width * height;
    const lum = new Float32Array(pixelCount);
    for (let i = 0; i < pixelCount; i++) {
      const idx = i * 4;
      lum[i] = 0.299 * working[idx] + 0.587 * working[idx + 1] + 0.114 * working[idx + 2];
    }

    const sharpened = new Uint8ClampedArray(working);
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const p = row + x;
        const idx = p * 4;
        const up = p - width;
        const down = p + width;

        const blurL =
          (lum[up - 1] +
            2 * lum[up] +
            lum[up + 1] +
            2 * lum[p - 1] +
            4 * lum[p] +
            2 * lum[p + 1] +
            lum[down - 1] +
            2 * lum[down] +
            lum[down + 1]) /
          16;

        const delta = (lum[p] - blurL) * amount;
        sharpened[idx] = clamp255(working[idx] + delta);
        sharpened[idx + 1] = clamp255(working[idx + 1] + delta);
        sharpened[idx + 2] = clamp255(working[idx + 2] + delta);
      }
    }
    working = sharpened;
  }

  return working;
}

export function renderEnhancedCanvas(
  img: HTMLImageElement,
  settings: EnhanceSettings,
  previewMaxEdge?: number
): HTMLCanvasElement {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  const upscaled = computeUpscaleDimensions(srcW, srcH, settings.upscaleFactor);
  let targetW = upscaled.width;
  let targetH = upscaled.height;

  if (previewMaxEdge && Math.max(targetW, targetH) > previewMaxEdge) {
    const scale = previewMaxEdge / Math.max(targetW, targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));
  }

  // Multi-step progressive scaling when upscaling > 1x for cleaner edge interpolation
  let cur: HTMLCanvasElement = document.createElement("canvas");
  cur.width = srcW;
  cur.height = srcH;
  const curCtx = cur.getContext("2d");
  if (curCtx) {
    curCtx.imageSmoothingEnabled = true;
    curCtx.imageSmoothingQuality = "high";
    curCtx.drawImage(img, 0, 0, srcW, srcH);
  }

  let curW = srcW;
  let curH = srcH;
  while (curW * 1.5 < targetW && curH * 1.5 < targetH) {
    const nextW = Math.min(targetW, Math.round(curW * 1.5));
    const nextH = Math.min(targetH, Math.round(curH * 1.5));
    const step = document.createElement("canvas");
    step.width = nextW;
    step.height = nextH;
    const sCtx = step.getContext("2d");
    if (sCtx) {
      sCtx.imageSmoothingEnabled = true;
      sCtx.imageSmoothingQuality = "high";
      sCtx.drawImage(cur, 0, 0, curW, curH, 0, 0, nextW, nextH);
    }
    cur = step;
    curW = nextW;
    curH = nextH;
  }

  const out = document.createElement("canvas");
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext("2d", { willReadFrequently: true });
  if (!ctx) return out;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(cur, 0, 0, curW, curH, 0, 0, targetW, targetH);

  // Subtle adaptive sharpening bonus when upscaling to keep edges crisp
  const effectiveSettings: EnhanceSettings =
    settings.upscaleFactor > 1 && settings.sharpness < 15
      ? { ...settings, sharpness: Math.min(100, settings.sharpness + settings.upscaleFactor * 8) }
      : settings;

  const needsPixelPass =
    effectiveSettings.brightness !== 0 ||
    effectiveSettings.contrast !== 0 ||
    effectiveSettings.saturation !== 0 ||
    effectiveSettings.warmth !== 0 ||
    effectiveSettings.sharpness !== 0 ||
    effectiveSettings.denoise !== 0 ||
    effectiveSettings.vignette !== 0;

  if (needsPixelPass) {
    const imgData = ctx.getImageData(0, 0, targetW, targetH);
    const next = applyPixelEnhancements(
      imgData.data,
      targetW,
      targetH,
      effectiveSettings
    );
    ctx.putImageData(new ImageData(new Uint8ClampedArray(next), targetW, targetH), 0, 0);
  }

  return out;
}
