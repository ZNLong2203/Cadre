"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  Crop,
  Download,
  FlipHorizontal2,
  FlipVertical2,
  Link2,
  Loader2,
  Maximize2,
  RotateCcw,
  RotateCw,
  Sparkles,
  Unlink2,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import {
  getEffectiveCropPixels,
  getRotatedDimensions,
} from "@/lib/image-engine/geometry";
import {
  CROP_ASPECT_RATIOS,
  PAD_COLOR_SWATCHES,
  PRESET_CATEGORIES,
  QUICK_SCALE_PERCENTS,
  RESIZE_PRESETS,
  type PresetCategory,
  type ResizePreset,
} from "@/lib/image-engine/presets";
import type {
  ExportOptions,
  FitMode,
  LoadedImage,
  OutputFormat,
  TransformState,
} from "@/lib/image-engine/types";
import { cn } from "@/lib/utils/cn";
import { formatBytes } from "@/lib/utils/format";

interface TransformInspectorProps {
  image: LoadedImage;
  state: TransformState;
  exportOptions: ExportOptions;
  avifSupported: boolean;
  estimatedSize: number | null;
  isEstimating: boolean;
  isExporting: boolean;
  copyFeedback: "idle" | "copied" | "error";
  exportError: string | null;
  onApplyPreset: (preset: ResizePreset) => void;
  onChangeWidth: (value: number) => void;
  onChangeHeight: (value: number) => void;
  onToggleLockRatio: () => void;
  onApplyScalePercent: (percent: number) => void;
  onResetSize: () => void;
  onChangeFitMode: (mode: FitMode) => void;
  onChangePadColor: (color: string) => void;
  onToggleCrop: () => void;
  onSelectCropAspect: (ratio: number | null | "original") => void;
  onResetCrop: () => void;
  onRotateBy: (delta: -90 | 90) => void;
  onToggleFlipH: () => void;
  onToggleFlipV: () => void;
  onChangeStraighten: (deg: number, commit?: boolean) => void;
  onChangeExportOptions: (next: Partial<ExportOptions>) => void;
  onDownload: () => void;
  onCopy: () => void;
  onApplyToStudio?: () => void;
}

export function TransformInspector({
  image,
  state,
  exportOptions,
  avifSupported,
  estimatedSize,
  isEstimating,
  isExporting,
  copyFeedback,
  exportError,
  onApplyPreset,
  onChangeWidth,
  onChangeHeight,
  onToggleLockRatio,
  onApplyScalePercent,
  onResetSize,
  onChangeFitMode,
  onChangePadColor,
  onToggleCrop,
  onSelectCropAspect,
  onResetCrop,
  onRotateBy,
  onToggleFlipH,
  onToggleFlipV,
  onChangeStraighten,
  onChangeExportOptions,
  onDownload,
  onCopy,
  onApplyToStudio,
}: TransformInspectorProps) {
  const { t } = useLocale();
  const [presetCategory, setPresetCategory] = useState<PresetCategory>("instagram");
  const [sizeUnit, setSizeUnit] = useState<"px" | "%">("px");

  // Collapsible sections — keep Resize and Presets open by default for fast comprehension
  const [openSections, setOpenSections] = useState({
    resize: true,
    presets: true,
    crop: false,
    rotate: false,
  });

  // Auto-open Crop when user turns it on from the bottom dock
  useEffect(() => {
    if (state.cropEnabled) {
      setOpenSections((prev) => (prev.crop ? prev : { ...prev, crop: true }));
    }
  }, [state.cropEnabled]);

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalDeg = state.baseRotation + state.straightenDeg;
  const bounds = getRotatedDimensions(image.width, image.height, totalDeg);
  const cropPx = getEffectiveCropPixels(
    bounds.width,
    bounds.height,
    state.crop,
    state.cropEnabled
  );

  const visiblePresets = RESIZE_PRESETS.filter((p) => p.category === presetCategory);
  const baseW = state.cropEnabled ? cropPx.sw : bounds.width;
  const baseH = state.cropEnabled ? cropPx.sh : bounds.height;

  const displayWidthVal =
    sizeUnit === "px"
      ? state.resizeWidth
      : Math.max(1, Math.round((state.resizeWidth / Math.max(1, baseW)) * 100));
  const displayHeightVal =
    sizeUnit === "px"
      ? state.resizeHeight
      : Math.max(1, Math.round((state.resizeHeight / Math.max(1, baseH)) * 100));

  // Local draft strings so users can backspace to empty and type freely without snapping back
  const [widthDraft, setWidthDraft] = useState(String(displayWidthVal));
  const [heightDraft, setHeightDraft] = useState(String(displayHeightVal));
  const [focusedField, setFocusedField] = useState<"w" | "h" | null>(null);

  useEffect(() => {
    if (focusedField !== "w") {
      setWidthDraft(String(displayWidthVal));
    }
  }, [displayWidthVal, focusedField]);

  useEffect(() => {
    if (focusedField !== "h") {
      setHeightDraft(String(displayHeightVal));
    }
  }, [displayHeightVal, focusedField]);

  const commitWidthDraft = (raw: string) => {
    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setWidthDraft(String(displayWidthVal));
      return;
    }
    const px = sizeUnit === "px" ? Math.round(parsed) : Math.round((parsed / 100) * baseW);
    onChangeWidth(Math.max(1, Math.min(8192, px)));
  };

  const commitHeightDraft = (raw: string) => {
    const parsed = Number.parseFloat(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setHeightDraft(String(displayHeightVal));
      return;
    }
    const px = sizeUnit === "px" ? Math.round(parsed) : Math.round((parsed / 100) * baseH);
    onChangeHeight(Math.max(1, Math.min(8192, px)));
  };

  const formatButtons: Array<{ value: OutputFormat; label: string }> = [
    { value: "image/webp", label: "WebP" },
    { value: "image/png", label: "PNG" },
    { value: "image/jpeg", label: "JPEG" },
    ...(avifSupported ? [{ value: "image/avif" as OutputFormat, label: "AVIF" }] : []),
  ];

  const originalAspect = bounds.width / bounds.height;
  const isAspectSelected = (value: number | null | "original") => {
    if (value === null) return state.cropAspectRatio === null;
    if (value === "original") {
      return (
        state.cropAspectRatio !== null &&
        Math.abs(state.cropAspectRatio - originalAspect) < 0.01
      );
    }
    return (
      state.cropAspectRatio !== null &&
      Math.abs(state.cropAspectRatio - value) < 0.01
    );
  };

  const activePreset = state.activePresetId
    ? RESIZE_PRESETS.find((p) => p.id === state.activePresetId)
    : null;

  return (
    <aside className="flex w-full shrink-0 flex-col border-t border-zinc-200/80 bg-white lg:w-[356px] lg:border-t-0 lg:border-l dark:border-zinc-800/80 dark:bg-zinc-950">
      <div className="flex-1 divide-y divide-zinc-200/75 overflow-y-auto dark:divide-zinc-800/80">
        {/* 1. Resize (Primary action — open by default) */}
        <section className="p-4">
          <SectionHeader
            icon={<Maximize2 className="h-3.5 w-3.5 text-orange-500" />}
            title={t.transform.sections.resize}
            badge={`${state.resizeWidth}×${state.resizeHeight}`}
            isOpen={openSections.resize}
            onToggle={() => toggleSection("resize")}
          />

          {openSections.resize && (
            <div className="mt-3">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 text-[10.5px] font-semibold dark:border-zinc-800 dark:bg-zinc-900">
                  {(["px", "%"] as const).map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setSizeUnit(unit)}
                      className={cn(
                        "rounded-md px-2 py-0.5 transition-colors",
                        sizeUnit === unit
                          ? "bg-white text-zinc-950 shadow-xs dark:bg-zinc-800 dark:text-zinc-100"
                          : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                      )}
                    >
                      {unit}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={onResetSize}
                  className="text-[11px] font-medium text-orange-600 hover:underline dark:text-orange-400"
                >
                  {t.transform.resize.resetSize}
                </button>
              </div>

              <div className="flex items-end gap-2">
                <label className="flex-1">
                  <span className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {t.transform.resize.width} ({sizeUnit})
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={sizeUnit === "px" ? 8192 : 1000}
                    value={widthDraft}
                    onFocus={() => setFocusedField("w")}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setWidthDraft(raw);
                      const parsed = Number.parseFloat(raw);
                      if (Number.isFinite(parsed) && parsed > 0) {
                        const px =
                          sizeUnit === "px"
                            ? Math.round(parsed)
                            : Math.round((parsed / 100) * baseW);
                        if (px >= 1 && px <= 8192) onChangeWidth(px);
                      }
                    }}
                    onBlur={() => {
                      setFocusedField(null);
                      commitWidthDraft(widthDraft);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        commitWidthDraft(widthDraft);
                        e.currentTarget.blur();
                      }
                    }}
                    className="no-spinner h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 font-mono text-sm tabular-nums text-zinc-900 outline-none focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:bg-zinc-900"
                  />
                </label>

                <button
                  type="button"
                  onClick={onToggleLockRatio}
                  title={
                    state.lockAspectRatio
                      ? t.transform.resize.lockRatio
                      : t.transform.resize.unlockRatio
                  }
                  aria-label={
                    state.lockAspectRatio
                      ? t.transform.resize.lockRatio
                      : t.transform.resize.unlockRatio
                  }
                  className={cn(
                    "mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
                    state.lockAspectRatio
                      ? "border-orange-500/40 bg-orange-500/10 text-orange-600 dark:border-orange-400/40 dark:bg-orange-400/15 dark:text-orange-300"
                      : "border-zinc-200 bg-zinc-50 text-zinc-500 hover:text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                  )}
                >
                  {state.lockAspectRatio ? (
                    <Link2 className="h-3.5 w-3.5" />
                  ) : (
                    <Unlink2 className="h-3.5 w-3.5" />
                  )}
                </button>

                <label className="flex-1">
                  <span className="mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {t.transform.resize.height} ({sizeUnit})
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={sizeUnit === "px" ? 8192 : 1000}
                    value={heightDraft}
                    onFocus={() => setFocusedField("h")}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setHeightDraft(raw);
                      const parsed = Number.parseFloat(raw);
                      if (Number.isFinite(parsed) && parsed > 0) {
                        const px =
                          sizeUnit === "px"
                            ? Math.round(parsed)
                            : Math.round((parsed / 100) * baseH);
                        if (px >= 1 && px <= 8192) onChangeHeight(px);
                      }
                    }}
                    onBlur={() => {
                      setFocusedField(null);
                      commitHeightDraft(heightDraft);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        commitHeightDraft(heightDraft);
                        e.currentTarget.blur();
                      }
                    }}
                    className="no-spinner h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 font-mono text-sm tabular-nums text-zinc-900 outline-none focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:bg-zinc-900"
                  />
                </label>
              </div>

              {/* Quick scale chips */}
              <div className="mt-3">
                <span className="mb-1.5 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {t.transform.resize.quickScale}
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {QUICK_SCALE_PERCENTS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => onApplyScalePercent(pct)}
                      className="rounded-lg border border-zinc-200 bg-zinc-50 py-1 font-mono text-[11px] font-medium tabular-nums text-zinc-700 transition-colors hover:border-orange-400 hover:bg-orange-500/10 hover:text-orange-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-orange-500 dark:hover:text-orange-300"
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Fit Mode */}
              <div className="mt-3">
                <span className="mb-1.5 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {t.transform.resize.fitMode}
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-900">
                  {(
                    [
                      { id: "cover", label: t.transform.resize.fitCover, desc: t.transform.resize.fitCoverDesc },
                      { id: "contain", label: t.transform.resize.fitContain, desc: t.transform.resize.fitContainDesc },
                      { id: "stretch", label: t.transform.resize.fitStretch, desc: t.transform.resize.fitStretchDesc },
                    ] as const
                  ).map(({ id, label, desc }) => (
                    <button
                      key={id}
                      type="button"
                      title={desc}
                      onClick={() => onChangeFitMode(id)}
                      className={cn(
                        "rounded-lg py-1.5 text-[11.5px] font-medium transition-all",
                        state.fitMode === id
                          ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {state.fitMode === "contain" && (
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {t.transform.resize.padColor}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {PAD_COLOR_SWATCHES.map((swatch) => {
                        const selected = state.padColor === swatch.value;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            title={
                              swatch.value === "transparent"
                                ? t.transform.resize.transparent
                                : swatch.label
                            }
                            onClick={() => onChangePadColor(swatch.value)}
                            className={cn(
                              "h-6 w-6 rounded-full border transition-transform hover:scale-110",
                              swatch.value === "transparent" && "studio-checkerboard",
                              selected
                                ? "border-orange-500 ring-2 ring-orange-500/35"
                                : "border-zinc-300 dark:border-zinc-700"
                            )}
                            style={
                              swatch.value === "transparent"
                                ? undefined
                                : { backgroundColor: swatch.value }
                            }
                          />
                        );
                      })}
                      <input
                        type="color"
                        aria-label={t.transform.resize.padColor}
                        value={state.padColor === "transparent" ? "#ffffff" : state.padColor}
                        onChange={(e) => onChangePadColor(e.target.value)}
                        className="h-6 w-6 cursor-pointer overflow-hidden rounded-full border border-zinc-300 bg-transparent p-0 dark:border-zinc-700"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* 2. Social Media Presets */}
        <section className="p-4">
          <SectionHeader
            icon={<Sparkles className="h-3.5 w-3.5 text-orange-500" />}
            title={t.transform.sections.presets}
            badge={activePreset ? activePreset.ratioLabel : undefined}
            isOpen={openSections.presets}
            onToggle={() => toggleSection("presets")}
          />

          {openSections.presets && (
            <div className="mt-3">
              <div className="mb-3 flex gap-1 overflow-x-auto pb-0.5">
                {PRESET_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPresetCategory(cat)}
                    className={cn(
                      "shrink-0 rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                      presetCategory === cat
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    )}
                  >
                    {t.transform.presets.categories[cat]}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {visiblePresets.map((preset) => {
                  const active = state.activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onApplyPreset(preset)}
                      className={cn(
                        "flex flex-col items-start rounded-xl border p-2.5 text-left transition-all",
                        active
                          ? "border-orange-500 bg-orange-500/10 text-orange-950 ring-1 ring-orange-500/30 dark:border-orange-400 dark:bg-orange-400/10 dark:text-orange-100"
                          : "border-zinc-200/85 bg-zinc-50/60 text-zinc-800 hover:border-zinc-300 hover:bg-zinc-100/70 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="truncate text-[12px] font-semibold">
                          {t.transform.presets.items[preset.labelKey]}
                        </span>
                        <span className="shrink-0 rounded bg-black/5 px-1 py-px font-mono text-[9.5px] text-zinc-500 dark:bg-white/10 dark:text-zinc-300">
                          {preset.ratioLabel}
                        </span>
                      </div>
                      <span className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                        {preset.width} × {preset.height}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 3. Crop */}
        <section className="p-4">
          <SectionHeader
            icon={<Crop className="h-3.5 w-3.5 text-orange-500" />}
            title={t.transform.sections.crop}
            badge={state.cropEnabled ? `${cropPx.sw}×${cropPx.sh}` : undefined}
            isOpen={openSections.crop}
            onToggle={() => toggleSection("crop")}
          />

          {openSections.crop && (
            <div className="mt-3">
              <div className="mb-2.5 flex justify-end">
                <button
                  type="button"
                  onClick={onToggleCrop}
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                    state.cropEnabled
                      ? "bg-orange-600 text-white"
                      : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                  )}
                >
                  {state.cropEnabled ? t.transform.crop.disable : t.transform.crop.enable}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CROP_ASPECT_RATIOS.map((opt) => {
                  const label =
                    opt.id === "free"
                      ? t.transform.crop.free
                      : opt.id === "original"
                        ? t.transform.crop.original
                        : opt.label;
                  const selected = state.cropEnabled && isAspectSelected(opt.value);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectCropAspect(opt.value)}
                      className={cn(
                        "rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors",
                        selected
                          ? "border-orange-500 bg-orange-500/15 text-orange-700 dark:border-orange-400 dark:bg-orange-400/15 dark:text-orange-300"
                          : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700"
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {state.cropEnabled && (
                <div className="mt-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <div className="grid grid-cols-4 gap-2 font-mono text-[11px] tabular-nums">
                    <div>
                      <span className="block text-[9.5px] uppercase text-zinc-400">X</span>
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {cropPx.sx}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9.5px] uppercase text-zinc-400">Y</span>
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {cropPx.sy}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9.5px] uppercase text-zinc-400">W</span>
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {cropPx.sw}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[9.5px] uppercase text-zinc-400">H</span>
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {cropPx.sh}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between border-t border-zinc-200/70 pt-2 dark:border-zinc-800">
                    <p className="text-[10.5px] leading-snug text-zinc-500 dark:text-zinc-400">
                      {t.transform.crop.hint}
                    </p>
                    <button
                      type="button"
                      onClick={onResetCrop}
                      className="ml-2 shrink-0 text-[10.5px] font-medium text-orange-600 hover:underline dark:text-orange-400"
                    >
                      {t.transform.resize.resetSize}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 4. Rotate & Flip */}
        <section className="p-4">
          <SectionHeader
            icon={<RotateCw className="h-3.5 w-3.5 text-orange-500" />}
            title={t.transform.sections.rotate}
            badge={
              totalDeg !== 0 || state.flipH || state.flipV
                ? `${totalDeg.toFixed(1).replace(/\.0$/, "")}°`
                : undefined
            }
            isOpen={openSections.rotate}
            onToggle={() => toggleSection("rotate")}
          />

          {openSections.rotate && (
            <div className="mt-3">
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => onRotateBy(-90)}
                  className="flex flex-col items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 py-2 text-[10.5px] font-medium text-zinc-700 transition-colors hover:border-orange-400 hover:text-orange-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-orange-500 dark:hover:text-orange-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>-90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRotateBy(90)}
                  className="flex flex-col items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-50 py-2 text-[10.5px] font-medium text-zinc-700 transition-colors hover:border-orange-400 hover:text-orange-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-orange-500 dark:hover:text-orange-300"
                >
                  <RotateCw className="h-4 w-4" />
                  <span>+90°</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleFlipH}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl border py-2 text-[10.5px] font-medium transition-colors",
                    state.flipH
                      ? "border-orange-500 bg-orange-500/15 text-orange-700 dark:border-orange-400 dark:text-orange-300"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-orange-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                  )}
                >
                  <FlipHorizontal2 className="h-4 w-4" />
                  <span>{t.transform.rotate.flipH}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleFlipV}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-xl border py-2 text-[10.5px] font-medium transition-colors",
                    state.flipV
                      ? "border-orange-500 bg-orange-500/15 text-orange-700 dark:border-orange-400 dark:text-orange-300"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-orange-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                  )}
                >
                  <FlipVertical2 className="h-4 w-4" />
                  <span>{t.transform.rotate.flipV}</span>
                </button>
              </div>

              <div className="mt-3.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {t.transform.rotate.straighten}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
                      {state.straightenDeg > 0 ? `+${state.straightenDeg}` : state.straightenDeg}°
                    </span>
                    {state.straightenDeg !== 0 && (
                      <button
                        type="button"
                        onClick={() => onChangeStraighten(0, true)}
                        className="text-[10.5px] font-medium text-orange-600 hover:underline dark:text-orange-400"
                      >
                        {t.transform.rotate.resetAngle}
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min={-45}
                  max={45}
                  step={0.5}
                  value={state.straightenDeg}
                  onChange={(e) => onChangeStraighten(Number.parseFloat(e.target.value), false)}
                  onPointerUp={(e) =>
                    onChangeStraighten(Number.parseFloat(e.currentTarget.value), true)
                  }
                  className="studio-slider"
                />
                <div className="mt-1 flex justify-between font-mono text-[9.5px] text-zinc-400">
                  <span>-45°</span>
                  <span>0°</span>
                  <span>+45°</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Sticky Bottom Export Footer */}
      <div className="shrink-0 border-t border-zinc-200/90 bg-zinc-50/90 p-4 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/80">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            {t.transform.export.format}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-300">
            {isEstimating ? (
              <span className="inline-flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                {t.transform.estimating}
              </span>
            ) : estimatedSize !== null ? (
              formatBytes(estimatedSize)
            ) : (
              "—"
            )}
          </span>
        </div>

        <div
          className={cn(
            "mb-3 grid gap-1 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-950",
            formatButtons.length === 4 ? "grid-cols-4" : "grid-cols-3"
          )}
        >
          {formatButtons.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => onChangeExportOptions({ format: value })}
              className={cn(
                "rounded-lg py-1.5 text-[11.5px] font-semibold transition-all",
                exportOptions.format === value
                  ? "bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950"
                  : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {exportOptions.format === "image/png" ? (
          <p className="mb-3 text-[11px] text-zinc-500 dark:text-zinc-400">
            {t.transform.export.losslessNote}
          </p>
        ) : (
          <div className="mb-3">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                {t.transform.export.quality}
              </span>
              <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {Math.round(exportOptions.quality * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.01}
              value={exportOptions.quality}
              onChange={(e) =>
                onChangeExportOptions({ quality: Number.parseFloat(e.target.value) })
              }
              className="studio-slider"
            />
            {exportOptions.format === "image/jpeg" && (
              <p className="mt-1.5 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                {t.transform.export.jpegNote}
              </p>
            )}
          </div>
        )}

        {exportError && (
          <p className="mb-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-700 dark:text-rose-300">
            {exportError}
          </p>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={onDownload}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t.transform.export.downloading}</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>{t.transform.export.download}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCopy}
            title={
              copyFeedback === "copied"
                ? t.transform.export.copied
                : copyFeedback === "error"
                  ? t.transform.export.copyFailed
                  : t.transform.export.copy
            }
            aria-label={t.transform.export.copy}
            className={cn(
              "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors",
              copyFeedback === "copied"
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                : copyFeedback === "error"
                  ? "border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-300"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
            )}
          >
            {copyFeedback === "copied" ? (
              <Check className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>
        </div>

        {onApplyToStudio && (
          <button
            type="button"
            disabled={isExporting}
            onClick={onApplyToStudio}
            className="mt-2 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{t.common.useInStudio}</span>
          </button>
        )}
      </div>
    </aside>
  );
}

function SectionHeader({
  icon,
  title,
  badge,
  isOpen,
  onToggle,
}: {
  icon: React.ReactNode;
  title: string;
  badge?: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      className="flex w-full items-center justify-between gap-2 text-left focus:outline-none"
    >
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
          {title}
        </h2>
      </div>
      <div className="flex items-center gap-1.5">
        {badge && (
          <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {badge}
          </span>
        )}
        <ChevronDown
          className={cn(
            "h-4 w-4 text-zinc-400 transition-transform duration-150",
            isOpen && "rotate-180"
          )}
        />
      </div>
    </button>
  );
}
