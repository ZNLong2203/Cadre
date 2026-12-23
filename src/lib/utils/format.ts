import type { OutputFormat } from "@/lib/image-engine/types";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const decimals = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(decimals)} ${units[unitIndex]}`;
}

export function formatDeltaPercent(originalBytes: number, nextBytes: number): string {
  if (!Number.isFinite(originalBytes) || originalBytes <= 0 || !Number.isFinite(nextBytes) || nextBytes < 0) {
    return "0%";
  }
  const pct = Math.round(((nextBytes - originalBytes) / originalBytes) * 100);
  if (pct === 0) return "0%";
  return pct > 0 ? `+${pct}%` : `${pct}%`;
}

export function getExtensionForFormat(format: OutputFormat): string {
  switch (format) {
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
    case "image/avif":
      return "avif";
    default:
      return "png";
  }
}

export function buildOutputFilename(
  originalName: string,
  width: number,
  height: number,
  format: OutputFormat
): string {
  const safeName = originalName.trim() || "image";
  const lastDot = safeName.lastIndexOf(".");
  const baseName = lastDot > 0 ? safeName.slice(0, lastDot) : safeName;
  const sanitized = baseName
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "") || "image";
  const ext = getExtensionForFormat(format);
  return `${sanitized}-${Math.round(width)}x${Math.round(height)}.${ext}`;
}
