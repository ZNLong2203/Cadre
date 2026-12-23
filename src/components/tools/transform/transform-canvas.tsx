"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ArrowRight,
  Crop,
  FlipHorizontal2,
  FlipVertical2,
  Loader2,
  Maximize2,
  Redo2,
  RotateCcw,
  RotateCw,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";
import {
  getEffectiveCropPixels,
  getRotatedDimensions,
  moveCropRect,
  resizeCropByHandle,
} from "@/lib/image-engine/geometry";
import {
  renderOrientedCanvas,
  renderTransformedCanvas,
} from "@/lib/image-engine/transform";
import type {
  CropHandle,
  CropRect,
  LoadedImage,
  TransformState,
} from "@/lib/image-engine/types";
import { cn } from "@/lib/utils/cn";
import { formatBytes, formatDeltaPercent } from "@/lib/utils/format";

interface TransformCanvasProps {
  image: LoadedImage;
  htmlImage: HTMLImageElement;
  state: TransformState;
  onChangeCrop: (nextCrop: CropRect, commit?: boolean) => void;
  onRotateBy: (delta: -90 | 90) => void;
  onToggleFlipH: () => void;
  onToggleFlipV: () => void;
  onToggleCrop: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetAll: () => void;
  canUndo: boolean;
  canRedo: boolean;
  estimatedSize: number | null;
  isEstimating: boolean;
}

interface DragSession {
  mode: "move" | CropHandle;
  startClientX: number;
  startClientY: number;
  startCrop: CropRect;
  boxWidth: number;
  boxHeight: number;
}

const HANDLES: Array<{ id: CropHandle; className: string; cursor: string }> = [
  { id: "nw", className: "-left-2 -top-2", cursor: "cursor-nwse-resize" },
  { id: "n", className: "left-1/2 -top-2 -translate-x-1/2", cursor: "cursor-ns-resize" },
  { id: "ne", className: "-right-2 -top-2", cursor: "cursor-nesw-resize" },
  { id: "e", className: "-right-2 top-1/2 -translate-y-1/2", cursor: "cursor-ew-resize" },
  { id: "se", className: "-right-2 -bottom-2", cursor: "cursor-nwse-resize" },
  { id: "s", className: "left-1/2 -bottom-2 -translate-x-1/2", cursor: "cursor-ns-resize" },
  { id: "sw", className: "-left-2 -bottom-2", cursor: "cursor-nesw-resize" },
  { id: "w", className: "-left-2 top-1/2 -translate-y-1/2", cursor: "cursor-ew-resize" },
];

export function TransformCanvas({
  image,
  htmlImage,
  state,
  onChangeCrop,
  onRotateBy,
  onToggleFlipH,
  onToggleFlipV,
  onToggleCrop,
  onUndo,
  onRedo,
  onResetAll,
  canUndo,
  canRedo,
  estimatedSize,
  isEstimating,
}: TransformCanvasProps) {
  const { t } = useLocale();
  const stageRef = useRef<HTMLDivElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const outputCanvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragSession | null>(null);
  const latestCropRef = useRef<CropRect>(state.crop);
  latestCropRef.current = state.crop;

  const [stageSize, setStageSize] = useState({ width: 800, height: 560 });
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [viewMode, setViewMode] = useState<"edit" | "preview">("edit");

  const totalDeg = state.baseRotation + state.straightenDeg;
  const bounds = getRotatedDimensions(image.width, image.height, totalDeg);

  // Track stage container size for crisp fit-to-viewport scaling
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setStageSize({ width, height });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Re-render oriented image preview canvas when orientation changes
  useEffect(() => {
    if (viewMode !== "edit") return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const oriented = renderOrientedCanvas(htmlImage, {
      baseRotation: state.baseRotation,
      straightenDeg: state.straightenDeg,
      flipH: state.flipH,
      flipV: state.flipV,
    });

    canvas.width = oriented.width;
    canvas.height = oriented.height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, oriented.width, oriented.height);
      ctx.drawImage(oriented, 0, 0);
    }
  }, [
    viewMode,
    htmlImage,
    state.baseRotation,
    state.straightenDeg,
    state.flipH,
    state.flipV,
  ]);

  // Render exact transformed output when Preview mode is active
  useEffect(() => {
    if (viewMode !== "preview") return;
    const canvas = outputCanvasRef.current;
    if (!canvas) return;
    const rendered = renderTransformedCanvas(htmlImage, state);
    canvas.width = rendered.width;
    canvas.height = rendered.height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, rendered.width, rendered.height);
      ctx.drawImage(rendered, 0, 0);
    }
  }, [viewMode, htmlImage, state]);

  // Compute displayed image dimensions inside stage
  const paddingX = 64;
  const paddingY = 128;
  const availW = Math.max(180, stageSize.width - paddingX);
  const availH = Math.max(180, stageSize.height - paddingY);
  const activeBoundsW = viewMode === "preview" ? state.resizeWidth : bounds.width;
  const activeBoundsH = viewMode === "preview" ? state.resizeHeight : bounds.height;
  const fitScale = Math.min(availW / activeBoundsW, availH / activeBoundsH, 1);
  const effectiveScale = zoom === "fit" ? fitScale : Math.max(0.1, Math.min(3, zoom));
  const displayW = Math.max(1, Math.round(activeBoundsW * effectiveScale));
  const displayH = Math.max(1, Math.round(activeBoundsH * effectiveScale));

  const cropPixels = getEffectiveCropPixels(
    bounds.width,
    bounds.height,
    state.crop,
    state.cropEnabled
  );

  const startDrag = (
    e: ReactPointerEvent<HTMLElement>,
    mode: "move" | CropHandle
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    dragRef.current = {
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCrop: { ...state.crop },
      boxWidth: rect.width,
      boxHeight: rect.height,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: ReactPointerEvent<HTMLElement>) => {
    const session = dragRef.current;
    if (!session) return;
    e.preventDefault();

    const deltaNormX = (e.clientX - session.startClientX) / session.boxWidth;
    const deltaNormY = (e.clientY - session.startClientY) / session.boxHeight;

    const next =
      session.mode === "move"
        ? moveCropRect(session.startCrop, deltaNormX, deltaNormY)
        : resizeCropByHandle(
            session.startCrop,
            session.mode,
            deltaNormX,
            deltaNormY,
            bounds.width,
            bounds.height,
            state.cropAspectRatio
          );

    latestCropRef.current = next;
    onChangeCrop(next, false);
  };

  const endDrag = (e: ReactPointerEvent<HTMLElement>) => {
    if (!dragRef.current) return;
    e.preventDefault();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    onChangeCrop(latestCropRef.current, true);
  };

  const deltaText =
    estimatedSize !== null ? formatDeltaPercent(image.size, estimatedSize) : null;
  const isSmaller = estimatedSize !== null && estimatedSize < image.size;
  const isLarger = estimatedSize !== null && estimatedSize > image.size;

  const zoomPercent = Math.round(effectiveScale * 100);

  const handleZoomStep = (direction: -1 | 1) => {
    const base = effectiveScale;
    const next = direction > 0 ? base * 1.25 : base / 1.25;
    setZoom(Math.max(0.1, Math.min(3, next)));
  };

  return (
    <section
      ref={stageRef}
      className="studio-dot-grid relative flex min-h-[420px] flex-1 flex-col items-center justify-center overflow-hidden select-none lg:min-h-0"
    >
      {/* Top floating status bar */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-center gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-full border border-zinc-200/85 bg-white/92 px-3.5 py-1.5 text-[11.5px] shadow-md shadow-black/5 backdrop-blur-md dark:border-zinc-700/80 dark:bg-zinc-900/92">
          <div className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
            <span className="font-medium">{t.transform.original}</span>
            <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
              {image.width}×{image.height}
            </span>
            <span className="text-zinc-300 dark:text-zinc-700">·</span>
            <span className="font-mono tabular-nums">{formatBytes(image.size)}</span>
          </div>

          <ArrowRight className="h-3.5 w-3.5 text-zinc-400" />

          <div className="flex items-center gap-1.5">
            <span className="font-medium text-orange-600 dark:text-orange-400">
              {t.transform.output}
            </span>
            <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {state.resizeWidth}×{state.resizeHeight}
            </span>
            <span className="text-zinc-300 dark:text-zinc-700">·</span>
            {isEstimating ? (
              <span className="inline-flex items-center gap-1 text-zinc-500">
                <Loader2 className="h-3 w-3 animate-spin" />
                {t.transform.estimating}
              </span>
            ) : estimatedSize !== null ? (
              <span className="flex items-center gap-1.5">
                <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-200">
                  {formatBytes(estimatedSize)}
                </span>
                {deltaText && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-px font-mono text-[10px] font-semibold tabular-nums",
                      isSmaller &&
                        "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                      isLarger &&
                        "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                      !isSmaller &&
                        !isLarger &&
                        "bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                    )}
                  >
                    {deltaText}
                  </span>
                )}
              </span>
            ) : null}
          </div>
        </div>

        {/* Edit / Preview Output Toggle */}
        <div className="pointer-events-auto flex rounded-full border border-zinc-200/85 bg-white/92 p-0.5 text-[11px] font-semibold shadow-md shadow-black/5 backdrop-blur-md dark:border-zinc-700/80 dark:bg-zinc-900/92">
          <button
            type="button"
            onClick={() => setViewMode("edit")}
            className={cn(
              "rounded-full px-3 py-1 transition-colors",
              viewMode === "edit"
                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            )}
          >
            {t.transform.editMode}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("preview")}
            className={cn(
              "rounded-full px-3 py-1 transition-colors",
              viewMode === "preview"
                ? "bg-orange-600 text-white"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            )}
          >
            {t.transform.previewOutput}
          </button>
        </div>
      </div>

      {/* Scrollable zoom wrapper */}
      <div className="flex h-full w-full items-center justify-center overflow-auto p-12 pt-16 pb-20">
        <div
          ref={frameRef}
          style={{ width: displayW, height: displayH }}
          className="studio-checkerboard relative shrink-0 rounded-sm shadow-2xl shadow-black/25 ring-1 ring-black/10 dark:ring-white/10"
        >
          {viewMode === "edit" ? (
            <canvas
              ref={previewCanvasRef}
              className="block h-full w-full rounded-sm"
            />
          ) : (
            <canvas
              ref={outputCanvasRef}
              className="block h-full w-full rounded-sm"
            />
          )}

          {/* Interactive 8-handle Crop Overlay */}
          {viewMode === "edit" && state.cropEnabled && (
            <div className="absolute inset-0 z-10 overflow-visible">
              {/* 4-sided darkened scrim */}
              <div
                className="pointer-events-none absolute top-0 left-0 right-0 bg-black/55"
                style={{ height: `${state.crop.y * 100}%` }}
              />
              <div
                className="pointer-events-none absolute bottom-0 left-0 right-0 bg-black/55"
                style={{
                  height: `${Math.max(0, 1 - state.crop.y - state.crop.height) * 100}%`,
                }}
              />
              <div
                className="pointer-events-none absolute left-0 bg-black/55"
                style={{
                  top: `${state.crop.y * 100}%`,
                  height: `${state.crop.height * 100}%`,
                  width: `${state.crop.x * 100}%`,
                }}
              />
              <div
                className="pointer-events-none absolute right-0 bg-black/55"
                style={{
                  top: `${state.crop.y * 100}%`,
                  height: `${state.crop.height * 100}%`,
                  width: `${Math.max(0, 1 - state.crop.x - state.crop.width) * 100}%`,
                }}
              />

              {/* Active crop rectangle */}
              <div
                onPointerDown={(e) => startDrag(e, "move")}
                onPointerMove={handleDragMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                style={{
                  left: `${state.crop.x * 100}%`,
                  top: `${state.crop.y * 100}%`,
                  width: `${state.crop.width * 100}%`,
                  height: `${state.crop.height * 100}%`,
                  touchAction: "none",
                }}
                className="absolute cursor-move border-2 border-white shadow-[0_0_0_1px_rgba(249,115,22,0.95)]"
              >
                {/* Rule-of-thirds grid */}
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="border-[0.5px] border-white/35"
                    />
                  ))}
                </div>

                {/* Pixel readout pill */}
                <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-zinc-950/80 px-2 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-white shadow backdrop-blur-sm">
                  {cropPixels.sw} × {cropPixels.sh} px
                </div>

                {/* 8 draggable handles */}
                {HANDLES.map(({ id, className, cursor }) => {
                  const isEdge = id.length === 1;
                  return (
                    <div
                      key={id}
                      role="button"
                      tabIndex={-1}
                      aria-label={`Crop handle ${id}`}
                      onPointerDown={(e) => startDrag(e, id)}
                      onPointerMove={handleDragMove}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                      style={{ touchAction: "none" }}
                      className={cn(
                        "absolute z-20 flex items-center justify-center",
                        isEdge ? "h-4 w-4" : "h-4.5 w-4.5",
                        className,
                        cursor
                      )}
                    >
                      <span
                        className={cn(
                          "block rounded-full border-2 border-orange-500 bg-white shadow-md transition-transform hover:scale-125",
                          id === "n" || id === "s"
                            ? "h-1.5 w-4 rounded-full"
                            : id === "e" || id === "w"
                              ? "h-4 w-1.5 rounded-full"
                              : "h-3 w-3"
                        )}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom floating quick-action dock */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex justify-center">
        <div className="pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-2xl border border-zinc-200/85 bg-white/92 p-1 shadow-lg shadow-black/10 backdrop-blur-md dark:border-zinc-700/80 dark:bg-zinc-900/92">
          <DockButton
            title={t.transform.dock.undo}
            onClick={onUndo}
            disabled={!canUndo}
          >
            <Undo2 className="h-4 w-4" />
          </DockButton>
          <DockButton
            title={t.transform.dock.redo}
            onClick={onRedo}
            disabled={!canRedo}
          >
            <Redo2 className="h-4 w-4" />
          </DockButton>

          <Divider />

          <DockButton
            title={t.transform.rotate.rotateLeft}
            onClick={() => onRotateBy(-90)}
          >
            <RotateCcw className="h-4 w-4" />
          </DockButton>
          <DockButton
            title={t.transform.rotate.rotateRight}
            onClick={() => onRotateBy(90)}
          >
            <RotateCw className="h-4 w-4" />
          </DockButton>
          <DockButton
            title={t.transform.rotate.flipH}
            onClick={onToggleFlipH}
            active={state.flipH}
          >
            <FlipHorizontal2 className="h-4 w-4" />
          </DockButton>
          <DockButton
            title={t.transform.rotate.flipV}
            onClick={onToggleFlipV}
            active={state.flipV}
          >
            <FlipVertical2 className="h-4 w-4" />
          </DockButton>

          <Divider />

          <DockButton
            title={t.transform.dock.cropToggle}
            onClick={onToggleCrop}
            active={state.cropEnabled}
          >
            <Crop className="h-4 w-4" />
          </DockButton>

          <Divider />

          <DockButton
            title={t.transform.dock.zoomOut}
            onClick={() => handleZoomStep(-1)}
          >
            <ZoomOut className="h-4 w-4" />
          </DockButton>
          <button
            type="button"
            onClick={() => setZoom("fit")}
            title={t.transform.dock.zoomFit}
            className="flex h-8 min-w-[54px] items-center justify-center rounded-lg px-2 font-mono text-[11px] font-medium tabular-nums text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {zoomPercent}%
          </button>
          <DockButton
            title={t.transform.dock.zoomIn}
            onClick={() => handleZoomStep(1)}
          >
            <ZoomIn className="h-4 w-4" />
          </DockButton>
          <DockButton
            title={t.transform.dock.zoomFit}
            onClick={() => setZoom("fit")}
            active={zoom === "fit"}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </DockButton>

          <Divider />

          <button
            type="button"
            onClick={onResetAll}
            title={t.transform.dock.resetAll}
            className="flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
          >
            <span>{t.transform.resize.resetSize}</span>
          </button>
        </div>
      </div>
    </section>
  );
}

function DockButton({
  title,
  onClick,
  disabled,
  active,
  children,
}: {
  title: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors disabled:pointer-events-none disabled:opacity-35",
        active
          ? "bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950"
          : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span className="mx-1 h-5 w-px shrink-0 bg-zinc-200 dark:bg-zinc-700/80" />;
}
