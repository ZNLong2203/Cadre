import DOMPurify from "dompurify";
import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { marked } from "marked";
import { PDFDocument } from "pdf-lib";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";

function regexSanitizeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?<\/object>/gi, "")
    .replace(/<embed\b[^>]*\/?>/gi, "")
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son\w+\s*=\s*'[^']*'/gi, "")
    .replace(/\son\w+\s*=\s*[^\s>]+/gi, "")
    .replace(/(href|src)\s*=\s*"\s*javascript:[^"]*"/gi, '$1="#"')
    .replace(/(href|src)\s*=\s*'\s*javascript:[^']*'/gi, "$1='#'")
    .replace(/(href|src)\s*=\s*javascript:[^\s>]+/gi, '$1="#"');
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Uses DOMPurify in browsers for industry-standard XSS protection,
 * with a deterministic regex sanitizer fallback for Node/SSR environments.
 */
export function sanitizePreviewHtml(html: string): string {
  const preCleaned = regexSanitizeHtml(html);
  if (typeof window !== "undefined" && typeof DOMPurify?.sanitize === "function") {
    return DOMPurify.sanitize(preCleaned, {
      FORBID_TAGS: ["script", "style", "iframe", "object", "embed"],
      FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover"],
    });
  }
  return preCleaned;
}

function getTurndown(): TurndownService {
  const service = new TurndownService({
    headingStyle: "atx",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
    emDelimiter: "*",
    strongDelimiter: "**",
  });
  service.use(gfm);
  service.remove(["script", "style"]);
  return service;
}

export function markdownToHtml(markdown: string): string {
  // Escape raw HTML blocks so <script>alert(1)</script> inside Markdown stays inert text
  const safeInput = markdown.replace(
    /<(\/?(?:script|style|iframe|object|embed)\b[^>]*)>/gi,
    (_, inner: string) => escapeHtml(`<${inner}>`)
  );
  const parsed = marked.parse(safeInput, {
    gfm: true,
    breaks: false,
    async: false,
  });
  return sanitizePreviewHtml(typeof parsed === "string" ? parsed : "");
}

function regexHtmlToMarkdown(html: string): string {
  let md = html
    .replace(/\r\n/g, "\n")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n# $1\n\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n## $1\n\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n### $1\n\n")
    .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, "**$1**")
    .replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, "**$1**")
    .replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, "*$1*")
    .replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, "*$1*")
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, "`$1`")
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, "\n> $1\n\n")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "- $1\n")
    .replace(/<\/?(ul|ol)[^>]*>/gi, "\n")
    .replace(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "");

  md = md
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&nbsp;", " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return md;
}

export function htmlToMarkdown(html: string): string {
  const cleaned = regexSanitizeHtml(html);
  try {
    const td = getTurndown();
    return td
      .turndown(cleaned)
      .replace(/^(\s*[-*])\s{2,}/gm, "$1 ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  } catch {
    return regexHtmlToMarkdown(cleaned);
  }
}

export function htmlToPlainText(html: string): string {
  return htmlToMarkdown(html)
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s+/gm, "")
    .replace(/^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/gm, "")
    .replace(/\|/g, "  ")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function markdownToPlainText(markdown: string): string {
  return htmlToPlainText(markdownToHtml(markdown));
}

/**
 * RFC-4180 compliant CSV parser returning array of keyed row objects.
 */
export function parseCsvToObjects(csvText: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const text = csvText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (field.length > 0 && field.trim().length === 0) {
        field = "";
      }
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field);
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h, idx) => h.trim() || `column_${idx + 1}`);
  return rows.slice(1).map((cells) => {
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      obj[header] = cells[idx] ?? "";
    });
    return obj;
  });
}

function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function objectsToCsv(rows: Record<string, unknown>[]): string {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  const headers: string[] = [];
  for (const r of rows) {
    for (const key of Object.keys(r)) {
      if (!headers.includes(key)) headers.push(key);
    }
  }
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => headers.map((h) => escapeCsvCell(r[h])).join(",")),
  ];
  return lines.join("\n");
}

export async function convertDocxArrayBuffer(
  buffer: ArrayBuffer
): Promise<{ html: string; markdown: string; text: string }> {
  const mammothModule = await import("mammoth");
  const mammoth = mammothModule.default ?? mammothModule;
  const input =
    typeof window === "undefined"
      ? { buffer: Buffer.from(buffer) }
      : { arrayBuffer: buffer };
  const result = await mammoth.convertToHtml(input);
  const html = result.value || "";
  return {
    html,
    markdown: htmlToMarkdown(html),
    text: htmlToPlainText(html),
  };
}

export interface InlineDocRun {
  text: string;
  bold?: boolean;
  italics?: boolean;
  code?: boolean;
}

/**
 * Parses **bold**, *italic*, and `code` inline Markdown segments into styled runs
 * so generated .docx files preserve real rich-text formatting instead of stripping it.
 */
export function parseInlineMarkdownRuns(line: string): InlineDocRun[] {
  const runs: InlineDocRun[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ text: line.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      runs.push({ text: token.slice(2, -2), bold: true });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      runs.push({ text: token.slice(1, -1), italics: true });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      runs.push({ text: token.slice(1, -1), code: true });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    runs.push({ text: line.slice(lastIndex) });
  }

  return runs.length > 0 ? runs : [{ text: line }];
}

function isTableRowLine(line: string): boolean {
  return line.includes("|") && line.replace(/\|/g, "").trim().length > 0;
}

function isTableSeparatorLine(line: string): boolean {
  const cleaned = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const parts = cleaned.split("|").map((p) => p.trim());
  return parts.length >= 1 && parts.every((p) => /^:?-{3,}:?$/.test(p));
}

function splitTableRowCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((c) => c.trim());
}

function parseGfmTableBlock(
  lines: string[],
  startIndex: number
): { headers: string[]; rows: string[][]; nextIndex: number } | null {
  const headerLine = lines[startIndex]?.trim() ?? "";
  const sepLine = lines[startIndex + 1]?.trim() ?? "";
  if (!isTableRowLine(headerLine) || !isTableSeparatorLine(sepLine)) {
    return null;
  }
  const headers = splitTableRowCells(headerLine);
  const rows: string[][] = [];
  let idx = startIndex + 2;
  while (idx < lines.length) {
    const rowLine = lines[idx].trim();
    if (!rowLine || !isTableRowLine(rowLine)) break;
    const cells = splitTableRowCells(rowLine);
    while (cells.length < headers.length) cells.push("");
    rows.push(cells.slice(0, headers.length));
    idx += 1;
  }
  return { headers, rows, nextIndex: idx };
}

function toDocxTextRuns(
  line: string,
  baseSize = 22,
  color = "18181B",
  forceBold = false
): TextRun[] {
  return parseInlineMarkdownRuns(line).map(
    (run) =>
      new TextRun({
        text: run.text,
        size: run.code ? baseSize - 2 : baseSize,
        bold: forceBold || run.bold,
        italics: run.italics,
        color,
        font: run.code ? "Courier New" : "Calibri",
      })
  );
}

const TABLE_CELL_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D8" },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D8" },
  left: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D8" },
  right: { style: BorderStyle.SINGLE, size: 4, color: "D4D4D8" },
};

export async function buildDocxFromMarkdown(
  markdown: string,
  title?: string
): Promise<Uint8Array> {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const children: Array<Paragraph | Table> = [];

  for (let i = 0; i < lines.length; i++) {
    const tableBlock = parseGfmTableBlock(lines, i);
    if (tableBlock) {
      const colPct = Math.max(10, Math.floor(100 / Math.max(1, tableBlock.headers.length)));
      const tableRows: TableRow[] = [
        new TableRow({
          tableHeader: true,
          children: tableBlock.headers.map(
            (h) =>
              new TableCell({
                width: { size: colPct, type: WidthType.PERCENTAGE },
                borders: TABLE_CELL_BORDER,
                shading: { type: ShadingType.CLEAR, fill: "F4F4F5" },
                children: [
                  new Paragraph({
                    children: toDocxTextRuns(h, 20, "09090B", true),
                  }),
                ],
              })
          ),
        }),
        ...tableBlock.rows.map(
          (row) =>
            new TableRow({
              children: row.map(
                (cell) =>
                  new TableCell({
                    width: { size: colPct, type: WidthType.PERCENTAGE },
                    borders: TABLE_CELL_BORDER,
                    children: [
                      new Paragraph({
                        children: toDocxTextRuns(cell, 20, "18181B"),
                      }),
                    ],
                  })
              ),
            })
        ),
      ];
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: tableRows,
        })
      );
      children.push(new Paragraph({ text: "" }));
      i = tableBlock.nextIndex - 1;
      continue;
    }

    const line = lines[i].trim();
    if (!line) {
      children.push(new Paragraph({ text: "" }));
      continue;
    }

    if (line.startsWith("# ")) {
      children.push(
        new Paragraph({
          children: toDocxTextRuns(line.slice(2).trim(), 32, "09090B"),
          heading: HeadingLevel.HEADING_1,
        })
      );
    } else if (line.startsWith("## ")) {
      children.push(
        new Paragraph({
          children: toDocxTextRuns(line.slice(3).trim(), 28, "09090B"),
          heading: HeadingLevel.HEADING_2,
        })
      );
    } else if (line.startsWith("### ")) {
      children.push(
        new Paragraph({
          children: toDocxTextRuns(line.slice(4).trim(), 24, "09090B"),
          heading: HeadingLevel.HEADING_3,
        })
      );
    } else if (/^[-*]\s+/.test(line)) {
      children.push(
        new Paragraph({
          children: toDocxTextRuns(line.replace(/^[-*]\s+/, ""), 22, "18181B"),
          bullet: { level: 0 },
        })
      );
    } else {
      children.push(
        new Paragraph({
          children: toDocxTextRuns(line, 22, "18181B"),
        })
      );
    }
  }

  const doc = new Document({
    title: title || "Cadre Document",
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}

export async function buildDocxFromPdfPages(
  pages: Array<{ pageNumber: number; lines: string[] }>,
  title?: string
): Promise<Uint8Array> {
  const children: Paragraph[] = [];

  pages.forEach((page, pIdx) => {
    if (pIdx > 0) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
    if (page.lines.length === 0) {
      children.push(new Paragraph({ text: "" }));
      return;
    }
    page.lines.forEach((line, lIdx) => {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: line,
              size: lIdx === 0 ? 24 : 22,
              bold: lIdx === 0,
              color: lIdx === 0 ? "09090B" : "18181B",
              font: "Calibri",
            }),
          ],
        })
      );
    });
  });

  const doc = new Document({
    title: title || "Converted PDF",
    sections: [{ children }],
  });
  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Renders paginated document text & GFM tables onto crisp 2× A4 canvas pages embedded into PDF
 * so Vietnamese diacritics, tables, and Unicode scripts export cleanly without font errors.
 */
export async function renderDocumentTextToPdfBytes(
  title: string,
  text: string
): Promise<Uint8Array> {
  const pageW = 1190; // 2× A4 width
  const pageH = 1684; // 2× A4 height
  const padX = 96;
  const padTop = 110;
  const padBottom = 100;
  const maxTextW = pageW - padX * 2;
  const lineH = 38;

  const pdf = await PDFDocument.create();
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");

  const makePageCanvas = () => {
    const c = document.createElement("canvas");
    c.width = pageW;
    c.height = pageH;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, pageW, pageH);
    }
    return { c, ctx };
  };

  let { c: canvas, ctx } = makePageCanvas();
  let y = padTop;
  let pageCount = 0;

  const flushPage = async () => {
    pageCount += 1;
    if (ctx) {
      ctx.font = "500 20px Inter, system-ui, sans-serif";
      ctx.fillStyle = "#71717a";
      ctx.textAlign = "center";
      ctx.fillText(String(pageCount), pageW / 2, pageH - 44);
      ctx.textAlign = "left";
    }
    const pngBytes = await new Promise<Uint8Array>((resolve) => {
      canvas.toBlob(async (blob) => {
        if (!blob) {
          resolve(new Uint8Array());
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      }, "image/png");
    });
    if (pngBytes.byteLength > 0) {
      const img = await pdf.embedPng(pngBytes);
      const p = pdf.addPage([595.28, 841.89]);
      p.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }
  };

  const ensureSpace = async (needed: number) => {
    if (y + needed > pageH - padBottom) {
      await flushPage();
      const next = makePageCanvas();
      canvas = next.c;
      ctx = next.ctx;
      y = padTop;
    }
  };

  const wrapTextLines = (raw: string, font: string, availW: number): string[] => {
    if (!ctx) return [raw];
    ctx.font = font;
    const words = raw.split(/\s+/);
    const out: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= availW) {
        current = candidate;
        continue;
      }
      if (current) out.push(current);
      if (ctx.measureText(word).width > availW) {
        let chunk = "";
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > availW && chunk) {
            out.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
    if (current) out.push(current);
    return out.length > 0 ? out : [""];
  };

  const drawWrapped = async (
    rawText: string,
    x: number,
    availW: number,
    font: string,
    color: string,
    stepY: number
  ) => {
    const lines = wrapTextLines(rawText, font, availW);
    for (const line of lines) {
      await ensureSpace(stepY);
      if (ctx) {
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.fillText(line, x, y);
      }
      y += stepY;
    }
  };

  const drawTableRow = async (cells: string[], isHeader: boolean) => {
    const colCount = Math.max(1, cells.length);
    const colW = maxTextW / colCount;
    const cellPadX = 14;
    const cellPadY = 12;
    const cellFont = isHeader
      ? "600 21px Inter, system-ui, -apple-system, sans-serif"
      : "400 21px Inter, system-ui, -apple-system, sans-serif";
    const rowLineH = 29;

    const wrappedCols = cells.map((c) =>
      wrapTextLines(
        c.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1"),
        cellFont,
        Math.max(20, colW - cellPadX * 2)
      )
    );
    const maxLines = Math.max(1, ...wrappedCols.map((w) => w.length));
    const rowH = maxLines * rowLineH + cellPadY * 2;

    await ensureSpace(rowH + 4);
    const topY = y - 24;
    if (ctx) {
      if (isHeader) {
        ctx.fillStyle = "#f4f4f5";
        ctx.fillRect(padX, topY, maxTextW, rowH);
      }
      ctx.strokeStyle = "#d4d4d8";
      ctx.lineWidth = 1.5;
      for (let col = 0; col < colCount; col++) {
        const cx = padX + col * colW;
        ctx.strokeRect(cx, topY, colW, rowH);
        ctx.font = cellFont;
        ctx.fillStyle = isHeader ? "#09090b" : "#18181b";
        wrappedCols[col].forEach((ln, li) => {
          ctx?.fillText(ln, cx + cellPadX, topY + cellPadY + 21 + li * rowLineH);
        });
      }
    }
    y = topY + rowH + 24;
  };

  const firstNonEmpty = paragraphs.find((line) => line.trim().length > 0)?.trim() ?? "";
  if (title.trim() && !firstNonEmpty.startsWith("# ")) {
    await drawWrapped(
      title.trim(),
      padX,
      maxTextW,
      "700 40px Inter, system-ui, -apple-system, sans-serif",
      "#09090b",
      54
    );
    y += 16;
  }

  for (let i = 0; i < paragraphs.length; i++) {
    const tableBlock = parseGfmTableBlock(paragraphs, i);
    if (tableBlock) {
      y += 10;
      await drawTableRow(tableBlock.headers, true);
      for (const row of tableBlock.rows) {
        await drawTableRow(row, false);
      }
      y += 10;
      i = tableBlock.nextIndex - 1;
      continue;
    }

    const trimmed = paragraphs[i].trim();
    if (!trimmed) {
      y += Math.round(lineH * 0.65);
      continue;
    }
    if (trimmed.startsWith("# ")) {
      y += 10;
      await drawWrapped(
        trimmed.slice(2),
        padX,
        maxTextW,
        "700 36px Inter, system-ui, -apple-system, sans-serif",
        "#09090b",
        48
      );
    } else if (trimmed.startsWith("## ")) {
      y += 8;
      await drawWrapped(
        trimmed.slice(3),
        padX,
        maxTextW,
        "700 30px Inter, system-ui, -apple-system, sans-serif",
        "#09090b",
        42
      );
    } else if (trimmed.startsWith("### ")) {
      y += 6;
      await drawWrapped(
        trimmed.slice(4),
        padX,
        maxTextW,
        "600 26px Inter, system-ui, -apple-system, sans-serif",
        "#09090b",
        38
      );
    } else if (/^[-*]\s+/.test(trimmed)) {
      await ensureSpace(lineH);
      if (ctx) {
        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.arc(padX + 10, y - 8, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      const cleanBullet = trimmed
        .replace(/^[-*]\s+/, "")
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/\*([^*]+)\*/g, "$1");
      await drawWrapped(
        cleanBullet,
        padX + 28,
        maxTextW - 28,
        "400 24px Inter, system-ui, -apple-system, sans-serif",
        "#18181b",
        lineH
      );
    } else {
      const clean = trimmed
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/\*([^*]+)\*/g, "$1");
      await drawWrapped(
        clean,
        padX,
        maxTextW,
        "400 24px Inter, system-ui, -apple-system, sans-serif",
        "#18181b",
        lineH
      );
    }
  }

  await flushPage();
  return pdf.save();
}
