export interface PdfPageEdit {
  id: string;
  sourceIndex: number; // 0-indexed page in original PDF
  rotation: 0 | 90 | 180 | 270;
  selected: boolean;
}

export type PdfPageSize = "a4" | "letter" | "fit";
export type PdfOrientation = "portrait" | "landscape";

export type PdfPageNumberPosition =
  | "bottom-center"
  | "bottom-right"
  | "bottom-left"
  | "top-right";

export type PdfPageNumberFormat = "slash" | "of" | "plain";

export interface PdfWatermarkConfig {
  enabled: boolean;
  text: string;
  color: string;
  fontSize: number; // 14..110
  opacity: number; // 0.05..0.9
  angle: number; // -60..60
  tiled: boolean;
  pageNumbers: boolean;
  pageNumberPosition: PdfPageNumberPosition;
  pageNumberFormat: PdfPageNumberFormat;
}

export const DEFAULT_PDF_WATERMARK_CONFIG: PdfWatermarkConfig = {
  enabled: true,
  text: "CONFIDENTIAL",
  color: "#dc2626",
  fontSize: 48,
  opacity: 0.28,
  angle: -32,
  tiled: true,
  pageNumbers: true,
  pageNumberPosition: "bottom-center",
  pageNumberFormat: "slash",
};

export type DocFormat = "docx" | "pdf" | "md" | "html" | "txt" | "csv" | "json";
