"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  forwardRef,
} from "react";
import { useLocale } from "@/components/providers/locale-provider";
import { useStudioSession } from "@/components/providers/studio-session-provider";
import { TransformCanvas } from "@/components/tools/transform/transform-canvas";
import { TransformInspector } from "@/components/tools/transform/transform-inspector";
import {
  computeCenteredCropForAspect,
  getEffectiveCropPixels,
  getRotatedDimensions,
} from "@/lib/image-engine/geometry";
import type { ResizePreset } from "@/lib/image-engine/presets";
import {
  copyCanvasAsPngToClipboard,
  detectAvifSupport,
  exportTransformedBlob,
  loadImageElement,
} from "@/lib/image-engine/transform";
import {
  FULL_CROP,
  createInitialTransformState,
  type CropRect,
  type ExportOptions,
  type FitMode,
  type LoadedImage,
  type TransformState,
} from "@/lib/image-engine/types";
import { buildOutputFilename } from "@/lib/utils/format";

export interface TransformWorkspaceHandle {
  triggerExport: () => void;
}

interface TransformWorkspaceProps {
  image: LoadedImage;
  onUseInStudio?: (blob: Blob, filename: string) => Promise<void>;
  onExportingChange?: (exporting: boolean) => void;
  onNotify?: (message: string, tone?: "default" | "success" | "error") => void;
}

interface HistoryState {
  past: TransformState[];
  present: TransformState;
  future: TransformState[];
}

const MAX_HISTORY = 40;

export const TransformWorkspace = forwardRef<
  TransformWorkspaceHandle,
  TransformWorkspaceProps
>(function TransformWorkspace(
  { image, onUseInStudio, onExportingChange, onNotify },
  ref
) {
  const { t } = useLocale();
  const { registerExport } = useStudioSession();
  const [htmlImage, setHtmlImage] = useState<HTMLImageElement | null>(null);
  const [history, setHistory] = useState<HistoryState>(() => ({
    past: [],
    present: createInitialTransformState(image.width, image.height),
    future: [],
  }));
  const state = history.present;

  const [avifSupported, setAvifSupported] = useState(false);
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    format: "image/webp",
    quality: 0.88,
  });

  const [estimatedSize, setEstimatedSize] = useState<number | null>(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<"idle" | "copied" | "error">("idle");
  const [exportError, setExportError] = useState<string | null>(null);

  const preDragRef = useRef<TransformState | null>(null);

  useEffect(() => {
    setAvifSupported(detectAvifSupport());
  }, []);

  // Decode image and reset history whenever a new file is loaded
  useEffect(() => {
    let cancelled = false;
    setHtmlImage(null);
    setHistory({
      past: [],
      present: createInitialTransformState(image.width, image.height),
      future: [],
    });
    setEstimatedSize(null);
    setExportError(null);
    preDragRef.current = null;

    loadImageElement(image.objectUrl)
      .then((el) => {
        if (!cancelled) setHtmlImage(el);
      })
      .catch(() => {
        if (!cancelled) setExportError(t.transform.export.exportFailed);
      });

    return () => {
      cancelled = true;
    };
  }, [image.id, image.objectUrl, image.width, image.height, t.transform.export.exportFailed]);

  const commitState = useCallback(
    (updater: (prev: TransformState) => TransformState) => {
      setHistory((curr) => {
        const next = updater(curr.present);
        return {
          past: [...curr.past.slice(-(MAX_HISTORY - 1)), curr.present],
          present: next,
          future: [],
        };
      });
    },
    []
  );

  const undo = useCallback(() => {
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;
      const previous = curr.past[curr.past.length - 1];
      return {
        past: curr.past.slice(0, -1),
        present: previous,
        future: [curr.present, ...curr.future.slice(0, MAX_HISTORY - 1)],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;
      const next = curr.future[0];
      return {
        past: [...curr.past.slice(-(MAX_HISTORY - 1)), curr.present],
        present: next,
        future: curr.future.slice(1),
      };
    });
  }, []);

  // Keyboard shortcuts for Undo / Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  // Debounced live output size estimation
  useEffect(() => {
    if (!htmlImage) return;
    let cancelled = false;
    setIsEstimating(true);
    const timer = window.setTimeout(async () => {
      try {
        const { blob } = await exportTransformedBlob(htmlImage, state, exportOptions);
        if (!cancelled) {
          setEstimatedSize(blob.size);
          setExportError(null);
        }
      } catch {
        if (!cancelled) {
          setEstimatedSize(null);
        }
      } finally {
        if (!cancelled) {
          setIsEstimating(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [htmlImage, state, exportOptions]);

  const handleApplyPreset = useCallback(
    (preset: ResizePreset) => {
      commitState((prev) => {
        const bounds = getRotatedDimensions(
          image.width,
          image.height,
          prev.baseRotation + prev.straightenDeg
        );
        const aspect = preset.width / preset.height;
        const centered = computeCenteredCropForAspect(bounds.width, bounds.height, aspect);
        return {
          ...prev,
          cropEnabled: true,
          crop: centered,
          cropAspectRatio: aspect,
          resizeWidth: preset.width,
          resizeHeight: preset.height,
          lockAspectRatio: true,
          activePresetId: preset.id,
        };
      });
    },
    [commitState, image.width, image.height]
  );

  const handleChangeCrop = useCallback(
    (nextCrop: CropRect, commit = false) => {
      setHistory((curr) => {
        const prev = curr.present;
        if (!preDragRef.current) {
          preDragRef.current = prev;
        }
        const bounds = getRotatedDimensions(
          image.width,
          image.height,
          prev.baseRotation + prev.straightenDeg
        );
        const px = getEffectiveCropPixels(bounds.width, bounds.height, nextCrop, true);
        const updatedPresent: TransformState = prev.activePresetId
          ? { ...prev, crop: nextCrop }
          : {
              ...prev,
              crop: nextCrop,
              resizeWidth: px.sw,
              resizeHeight: px.sh,
            };

        if (commit) {
          const snapshot = preDragRef.current;
          preDragRef.current = null;
          return {
            past: [...curr.past.slice(-(MAX_HISTORY - 1)), snapshot],
            present: updatedPresent,
            future: [],
          };
        }

        return {
          ...curr,
          present: updatedPresent,
        };
      });
    },
    [image.width, image.height]
  );

  const handleChangeWidth = useCallback(
    (width: number) => {
      commitState((prev) => {
        if (!prev.lockAspectRatio) {
          return { ...prev, resizeWidth: width, activePresetId: null };
        }
        const ratio = prev.resizeWidth / Math.max(1, prev.resizeHeight);
        const nextHeight = Math.max(1, Math.min(8192, Math.round(width / ratio)));
        return {
          ...prev,
          resizeWidth: width,
          resizeHeight: nextHeight,
          activePresetId: null,
        };
      });
    },
    [commitState]
  );

  const handleChangeHeight = useCallback(
    (height: number) => {
      commitState((prev) => {
        if (!prev.lockAspectRatio) {
          return { ...prev, resizeHeight: height, activePresetId: null };
        }
        const ratio = prev.resizeWidth / Math.max(1, prev.resizeHeight);
        const nextWidth = Math.max(1, Math.min(8192, Math.round(height * ratio)));
        return {
          ...prev,
          resizeWidth: nextWidth,
          resizeHeight: height,
          activePresetId: null,
        };
      });
    },
    [commitState]
  );

  const handleApplyScalePercent = useCallback(
    (percent: number) => {
      commitState((prev) => {
        const bounds = getRotatedDimensions(
          image.width,
          image.height,
          prev.baseRotation + prev.straightenDeg
        );
        const px = getEffectiveCropPixels(
          bounds.width,
          bounds.height,
          prev.crop,
          prev.cropEnabled
        );
        const factor = percent / 100;
        return {
          ...prev,
          resizeWidth: Math.max(1, Math.min(8192, Math.round(px.sw * factor))),
          resizeHeight: Math.max(1, Math.min(8192, Math.round(px.sh * factor))),
          activePresetId: null,
        };
      });
    },
    [commitState, image.width, image.height]
  );

  const handleResetSize = useCallback(() => {
    commitState((prev) => {
      const bounds = getRotatedDimensions(
        image.width,
        image.height,
        prev.baseRotation + prev.straightenDeg
      );
      const px = getEffectiveCropPixels(
        bounds.width,
        bounds.height,
        prev.crop,
        prev.cropEnabled
      );
      return {
        ...prev,
        resizeWidth: px.sw,
        resizeHeight: px.sh,
        activePresetId: null,
      };
    });
  }, [commitState, image.width, image.height]);

  const handleToggleCrop = useCallback(() => {
    commitState((prev) => {
      const nextEnabled = !prev.cropEnabled;
      const bounds = getRotatedDimensions(
        image.width,
        image.height,
        prev.baseRotation + prev.straightenDeg
      );
      if (!nextEnabled) {
        return {
          ...prev,
          cropEnabled: false,
          activePresetId: null,
          resizeWidth: bounds.width,
          resizeHeight: bounds.height,
        };
      }
      const px = getEffectiveCropPixels(bounds.width, bounds.height, prev.crop, true);
      return {
        ...prev,
        cropEnabled: true,
        resizeWidth: prev.activePresetId ? prev.resizeWidth : px.sw,
        resizeHeight: prev.activePresetId ? prev.resizeHeight : px.sh,
      };
    });
  }, [commitState, image.width, image.height]);

  const handleSelectCropAspect = useCallback(
    (ratio: number | null | "original") => {
      commitState((prev) => {
        const bounds = getRotatedDimensions(
          image.width,
          image.height,
          prev.baseRotation + prev.straightenDeg
        );
        const resolved =
          ratio === "original" ? bounds.width / bounds.height : ratio;
        const nextCrop =
          resolved === null
            ? prev.cropEnabled
              ? prev.crop
              : { ...FULL_CROP }
            : computeCenteredCropForAspect(bounds.width, bounds.height, resolved);
        const px = getEffectiveCropPixels(bounds.width, bounds.height, nextCrop, true);
        return {
          ...prev,
          cropEnabled: true,
          cropAspectRatio: resolved,
          crop: nextCrop,
          resizeWidth: px.sw,
          resizeHeight: px.sh,
          activePresetId: null,
        };
      });
    },
    [commitState, image.width, image.height]
  );

  const handleResetCrop = useCallback(() => {
    commitState((prev) => {
      const bounds = getRotatedDimensions(
        image.width,
        image.height,
        prev.baseRotation + prev.straightenDeg
      );
      return {
        ...prev,
        crop: { ...FULL_CROP },
        cropAspectRatio: null,
        resizeWidth: bounds.width,
        resizeHeight: bounds.height,
        activePresetId: null,
      };
    });
  }, [commitState, image.width, image.height]);

  const handleRotateBy = useCallback(
    (delta: -90 | 90) => {
      commitState((prev) => {
        const nextBase = ((((prev.baseRotation + delta) % 360) + 360) % 360) as
          | 0
          | 90
          | 180
          | 270;
        const bounds = getRotatedDimensions(
          image.width,
          image.height,
          nextBase + prev.straightenDeg
        );
        const nextCrop = prev.cropAspectRatio
          ? computeCenteredCropForAspect(
              bounds.width,
              bounds.height,
              prev.cropAspectRatio
            )
          : { ...FULL_CROP };
        const px = getEffectiveCropPixels(
          bounds.width,
          bounds.height,
          nextCrop,
          prev.cropEnabled
        );
        return {
          ...prev,
          baseRotation: nextBase,
          crop: nextCrop,
          resizeWidth: prev.activePresetId ? prev.resizeWidth : px.sw,
          resizeHeight: prev.activePresetId ? prev.resizeHeight : px.sh,
        };
      });
    },
    [commitState, image.width, image.height]
  );

  const handleChangeStraighten = useCallback(
    (deg: number, commit = false) => {
      const clamped = Math.max(-45, Math.min(45, deg));
      setHistory((curr) => {
        const prev = curr.present;
        if (!preDragRef.current) {
          preDragRef.current = prev;
        }
        const bounds = getRotatedDimensions(
          image.width,
          image.height,
          prev.baseRotation + clamped
        );
        const px = getEffectiveCropPixels(
          bounds.width,
          bounds.height,
          prev.crop,
          prev.cropEnabled
        );
        const updatedPresent: TransformState = {
          ...prev,
          straightenDeg: clamped,
          resizeWidth: prev.activePresetId ? prev.resizeWidth : px.sw,
          resizeHeight: prev.activePresetId ? prev.resizeHeight : px.sh,
        };

        if (commit) {
          const snapshot = preDragRef.current;
          preDragRef.current = null;
          return {
            past: [...curr.past.slice(-(MAX_HISTORY - 1)), snapshot],
            present: updatedPresent,
            future: [],
          };
        }

        return {
          ...curr,
          present: updatedPresent,
        };
      });
    },
    [image.width, image.height]
  );

  const handleResetAll = useCallback(() => {
    commitState(() => createInitialTransformState(image.width, image.height));
    onNotify?.(t.toast.resetDone, "default");
  }, [commitState, image.width, image.height, onNotify, t.toast.resetDone]);

  const handleDownload = useCallback(async () => {
    if (!htmlImage) return;
    setIsExporting(true);
    onExportingChange?.(true);
    setExportError(null);
    try {
      const { blob } = await exportTransformedBlob(htmlImage, state, exportOptions);
      const filename = buildOutputFilename(
        image.name,
        state.resizeWidth,
        state.resizeHeight,
        exportOptions.format
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify?.(t.toast.downloaded, "success");
    } catch {
      setExportError(t.transform.export.exportFailed);
    } finally {
      setIsExporting(false);
      onExportingChange?.(false);
    }
  }, [
    htmlImage,
    state,
    exportOptions,
    image.name,
    onExportingChange,
    onNotify,
    t.toast.downloaded,
    t.transform.export.exportFailed,
  ]);

  const handleCopy = useCallback(async () => {
    if (!htmlImage) return;
    try {
      const { canvas } = await exportTransformedBlob(htmlImage, state, exportOptions);
      await copyCanvasAsPngToClipboard(canvas);
      setCopyFeedback("copied");
      onNotify?.(t.toast.copied, "success");
      window.setTimeout(() => setCopyFeedback("idle"), 2000);
    } catch {
      setCopyFeedback("error");
      onNotify?.(t.toast.copyFailed, "error");
      window.setTimeout(() => setCopyFeedback("idle"), 2500);
    }
  }, [htmlImage, state, exportOptions, onNotify, t.toast.copied, t.toast.copyFailed]);

  const handleApplyToStudio = useCallback(async () => {
    if (!htmlImage || !onUseInStudio) return;
    setIsExporting(true);
    onExportingChange?.(true);
    setExportError(null);
    try {
      const { blob } = await exportTransformedBlob(htmlImage, state, {
        format: "image/png",
        quality: 1,
      });
      const filename = buildOutputFilename(
        image.name,
        state.resizeWidth,
        state.resizeHeight,
        "image/png"
      );
      await onUseInStudio(blob, filename);
    } catch {
      setExportError(t.transform.export.exportFailed);
    } finally {
      setIsExporting(false);
      onExportingChange?.(false);
    }
  }, [
    htmlImage,
    onUseInStudio,
    onExportingChange,
    state,
    image.name,
    t.transform.export.exportFailed,
  ]);

  useImperativeHandle(
    ref,
    () => ({
      triggerExport: () => {
        void handleDownload();
      },
    }),
    [handleDownload]
  );

  useEffect(() => {
    registerExport(() => void handleDownload());
    return () => registerExport(null);
  }, [handleDownload, registerExport]);

  if (!htmlImage) {
    return (
      <main className="studio-dot-grid flex flex-1 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
      </main>
    );
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <TransformCanvas
        image={image}
        htmlImage={htmlImage}
        state={state}
        onChangeCrop={handleChangeCrop}
        onRotateBy={handleRotateBy}
        onToggleFlipH={() => commitState((p) => ({ ...p, flipH: !p.flipH }))}
        onToggleFlipV={() => commitState((p) => ({ ...p, flipV: !p.flipV }))}
        onToggleCrop={handleToggleCrop}
        onUndo={undo}
        onRedo={redo}
        onResetAll={handleResetAll}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        estimatedSize={estimatedSize}
        isEstimating={isEstimating}
      />

      <TransformInspector
        image={image}
        state={state}
        exportOptions={exportOptions}
        avifSupported={avifSupported}
        estimatedSize={estimatedSize}
        isEstimating={isEstimating}
        isExporting={isExporting}
        copyFeedback={copyFeedback}
        exportError={exportError}
        onApplyPreset={handleApplyPreset}
        onChangeWidth={handleChangeWidth}
        onChangeHeight={handleChangeHeight}
        onToggleLockRatio={() =>
          commitState((p) => ({ ...p, lockAspectRatio: !p.lockAspectRatio }))
        }
        onApplyScalePercent={handleApplyScalePercent}
        onResetSize={handleResetSize}
        onChangeFitMode={(mode: FitMode) =>
          commitState((p) => ({ ...p, fitMode: mode }))
        }
        onChangePadColor={(color: string) =>
          commitState((p) => ({ ...p, padColor: color }))
        }
        onToggleCrop={handleToggleCrop}
        onSelectCropAspect={handleSelectCropAspect}
        onResetCrop={handleResetCrop}
        onRotateBy={handleRotateBy}
        onToggleFlipH={() => commitState((p) => ({ ...p, flipH: !p.flipH }))}
        onToggleFlipV={() => commitState((p) => ({ ...p, flipV: !p.flipV }))}
        onChangeStraighten={handleChangeStraighten}
        onChangeExportOptions={(next) =>
          setExportOptions((prev) => ({ ...prev, ...next }))
        }
        onDownload={() => void handleDownload()}
        onCopy={() => void handleCopy()}
        onApplyToStudio={onUseInStudio ? () => void handleApplyToStudio() : undefined}
      />
    </main>
  );
});
