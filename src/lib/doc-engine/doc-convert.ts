import {
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from "docx";
import { PDFDocument } from "pdf-lib";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatInlineMarkdown(text: string): string {
  let s = escapeHtml(text);
  s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  s = s.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noreferrer">$1</a>'
  );
  return s;
}

export function markdownToHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let inList = false;
  let inCode = false;
  let codeLines: string[] = [];

  const closeList = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  };

  for (const rawLine of lines) {
    if (rawLine.trim().startsWith("```")) {
      closeList();
      if (inCode) {
        out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(rawLine);
      continue;
    }

    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }

    if (line.startsWith("### ")) {
      closeList();
      out.push(`<h3>${formatInlineMarkdown(line.slice(4))}</h3>`);
    } else if (line.startsWith("## ")) {
      closeList();
      out.push(`<h2>${formatInlineMarkdown(line.slice(3))}</h2>`);
    } else if (line.startsWith("# ")) {
      closeList();
      out.push(`<h1>${formatInlineMarkdown(line.slice(2))}</h1>`);
    } else if (line.startsWith("> ")) {
      closeList();
      out.push(`<blockquote>${formatInlineMarkdown(line.slice(2))}</blockquote>`);
    } else if (/^[-*]\s+/.test(line)) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${formatInlineMarkdown(line.replace(/^[-*]\s+/, ""))}</li>`);
    } else {
      closeList();
      out.push(`<p>${formatInlineMarkdown(line)}</p>`);
    }
  }

  closeList();
  if (inCode && codeLines.length > 0) {
    out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
  }

  return out.join("\n");
}

export function htmlToMarkdown(html: string): string {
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

export function htmlToPlainText(html: string): string {
  return htmlToMarkdown(html)
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}

export function markdownToPlainText(markdown: string): string {
  return htmlToPlainText(markdownToHtml(markdown));
}

/**
 * Strips executable elements, inline event handlers, and javascript: URIs
 * so uploaded HTML / DOCX fragments can be previewed safely inside the studio.
 */
export function sanitizePreviewHtml(html: string): string {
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

function toDocxTextRuns(line: string, baseSize = 22, color = "18181B"): TextRun[] {
  return parseInlineMarkdownRuns(line).map(
    (run) =>
      new TextRun({
        text: run.text,
        size: run.code ? baseSize - 2 : baseSize,
        bold: run.bold,
        italics: run.italics,
        color,
        font: run.code ? "Courier New" : "Calibri",
      })
  );
}

export async function buildDocxFromMarkdown(
  markdown: string,
  title?: string
): Promise<Uint8Array> {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const children: Paragraph[] = [];

  for (const raw of lines) {
    const line = raw.trim();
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
 * Renders paginated document text onto crisp 2× A4 canvas pages embedded into PDF
 * so Vietnamese diacritics and all Unicode scripts export cleanly without font errors.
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

  const drawLineWithCharFallback = async (
    textToDraw: string,
    x: number,
    availW: number,
    font: string,
    color: string,
    stepY: number
  ) => {
    if (!ctx) return;
    ctx.font = font;
    ctx.fillStyle = color;
    const words = textToDraw.split(/\s+/);
    let line = "";

    const flushLine = async () => {
      if (!line || !ctx) return;
      await ensureSpace(stepY);
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.fillText(line, x, y);
      y += stepY;
      line = "";
    };

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= availW) {
        line = candidate;
        continue;
      }
      if (line) {
        await flushLine();
      }
      // Character-level wrap for very long unbroken URLs/tokens
      if (ctx.measureText(word).width > availW) {
        let chunk = "";
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > availW && chunk) {
            line = chunk;
            await flushLine();
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        line = chunk;
      } else {
        line = word;
      }
    }
    await flushLine();
  };

  const drawWrapped = async (rawText: string, font: string, color: string, stepY: number) => {
    await drawLineWithCharFallback(rawText, padX, maxTextW, font, color, stepY);
  };

  const firstNonEmpty = paragraphs.find((line) => line.trim().length > 0)?.trim() ?? "";
  if (title.trim() && !firstNonEmpty.startsWith("# ")) {
    await drawWrapped(
      title.trim(),
      "700 40px Inter, system-ui, -apple-system, sans-serif",
      "#09090b",
      54
    );
    y += 16;
  }

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      y += Math.round(lineH * 0.65);
      continue;
    }
    if (trimmed.startsWith("# ")) {
      y += 10;
      await drawWrapped(
        trimmed.slice(2),
        "700 36px Inter, system-ui, -apple-system, sans-serif",
        "#09090b",
        48
      );
    } else if (trimmed.startsWith("## ")) {
      y += 8;
      await drawWrapped(
        trimmed.slice(3),
        "700 30px Inter, system-ui, -apple-system, sans-serif",
        "#09090b",
        42
      );
    } else if (trimmed.startsWith("### ")) {
      y += 6;
      await drawWrapped(
        trimmed.slice(4),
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
      await drawLineWithCharFallback(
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
        "400 24px Inter, system-ui, -apple-system, sans-serif",
        "#27272a",
        lineH
      );
    }
  }

  await flushPage();
  return pdf.save();
}
