import type { Dictionary } from "@/lib/i18n/dictionaries";

export type PresetCategory = "instagram" | "youtube" | "facebook" | "social" | "standard";

export type PresetLabelKey = keyof Dictionary["transform"]["presets"]["items"];

export interface ResizePreset {
  id: string;
  category: PresetCategory;
  labelKey: PresetLabelKey;
  width: number;
  height: number;
  ratioLabel: string;
}

export const PRESET_CATEGORIES: PresetCategory[] = [
  "instagram",
  "youtube",
  "facebook",
  "social",
  "standard",
];

export const RESIZE_PRESETS: ResizePreset[] = [
  { id: "ig-square", category: "instagram", labelKey: "igSquare", width: 1080, height: 1080, ratioLabel: "1:1" },
  { id: "ig-portrait", category: "instagram", labelKey: "igPortrait", width: 1080, height: 1350, ratioLabel: "4:5" },
  { id: "ig-story", category: "instagram", labelKey: "igStory", width: 1080, height: 1920, ratioLabel: "9:16" },
  { id: "yt-thumb", category: "youtube", labelKey: "ytThumb", width: 1280, height: 720, ratioLabel: "16:9" },
  { id: "yt-banner", category: "youtube", labelKey: "ytBanner", width: 2560, height: 1440, ratioLabel: "16:9" },
  { id: "fb-post", category: "facebook", labelKey: "fbPost", width: 1200, height: 630, ratioLabel: "1.91:1" },
  { id: "fb-cover", category: "facebook", labelKey: "fbCover", width: 820, height: 312, ratioLabel: "2.63:1" },
  { id: "x-post", category: "social", labelKey: "xPost", width: 1600, height: 900, ratioLabel: "16:9" },
  { id: "x-header", category: "social", labelKey: "xHeader", width: 1500, height: 500, ratioLabel: "3:1" },
  { id: "li-post", category: "social", labelKey: "liPost", width: 1200, height: 627, ratioLabel: "1.91:1" },
  { id: "li-banner", category: "social", labelKey: "liBanner", width: 1584, height: 396, ratioLabel: "4:1" },
  { id: "std-avatar", category: "standard", labelKey: "avatar", width: 512, height: 512, ratioLabel: "1:1" },
  { id: "std-fhd", category: "standard", labelKey: "fhd", width: 1920, height: 1080, ratioLabel: "16:9" },
  { id: "std-4k", category: "standard", labelKey: "uhd4k", width: 3840, height: 2160, ratioLabel: "16:9" },
];

export interface AspectRatioOption {
  id: string;
  label: string;
  value: number | null | "original";
}

export const CROP_ASPECT_RATIOS: AspectRatioOption[] = [
  { id: "free", label: "Free", value: null },
  { id: "original", label: "Original", value: "original" },
  { id: "1:1", label: "1:1", value: 1 },
  { id: "4:5", label: "4:5", value: 4 / 5 },
  { id: "4:3", label: "4:3", value: 4 / 3 },
  { id: "3:2", label: "3:2", value: 3 / 2 },
  { id: "16:9", label: "16:9", value: 16 / 9 },
  { id: "9:16", label: "9:16", value: 9 / 16 },
  { id: "2:1", label: "2:1", value: 2 },
];

export const QUICK_SCALE_PERCENTS = [25, 50, 75, 100, 200] as const;

export const PAD_COLOR_SWATCHES = [
  { id: "transparent", value: "transparent", label: "Transparent" },
  { id: "white", value: "#ffffff", label: "#FFFFFF" },
  { id: "black", value: "#000000", label: "#000000" },
  { id: "slate", value: "#18181b", label: "#18181B" },
  { id: "indigo", value: "#6366f1", label: "#6366F1" },
] as const;
