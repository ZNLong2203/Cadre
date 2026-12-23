export type ToolId = "transform" | "compress" | "remove-bg" | "enhance" | "extras";

export interface LoadedImage {
  id: string;
  file: File;
  name: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
  objectUrl: string;
}

export interface WorkspaceExportHandle {
  triggerExport: () => void;
}

export interface CropRect {
  /** Normalized left offset [0..1] relative to the rotated/flipped bounding box */
  x: number;
  /** Normalized top offset [0..1] relative to the rotated/flipped bounding box */
  y: number;
  /** Normalized width [0..1] relative to the rotated/flipped bounding box */
  width: number;
  /** Normalized height [0..1] relative to the rotated/flipped bounding box */
  height: number;
}

export type CropHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export type FitMode = "cover" | "contain" | "stretch";

export type OutputFormat = "image/webp" | "image/png" | "image/jpeg" | "image/avif";

export interface TransformState {
  baseRotation: 0 | 90 | 180 | 270;
  straightenDeg: number;
  flipH: boolean;
  flipV: boolean;
  cropEnabled: boolean;
  crop: CropRect;
  cropAspectRatio: number | null;
  resizeWidth: number;
  resizeHeight: number;
  lockAspectRatio: boolean;
  fitMode: FitMode;
  padColor: string;
  activePresetId: string | null;
}

export interface ExportOptions {
  format: OutputFormat;
  quality: number;
}

export const FULL_CROP: CropRect = { x: 0, y: 0, width: 1, height: 1 };

export function createInitialTransformState(width: number, height: number): TransformState {
  return {
    baseRotation: 0,
    straightenDeg: 0,
    flipH: false,
    flipV: false,
    cropEnabled: false,
    crop: { ...FULL_CROP },
    cropAspectRatio: null,
    resizeWidth: Math.max(1, Math.round(width)),
    resizeHeight: Math.max(1, Math.round(height)),
    lockAspectRatio: true,
    fitMode: "cover",
    padColor: "transparent",
    activePresetId: null,
  };
}
