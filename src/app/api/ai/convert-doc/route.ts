import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import {
  convertDocxArrayBuffer,
  markdownToHtml,
  markdownToPlainText,
} from "@/lib/doc-engine/doc-convert";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
  "gemini-2.5-flash-lite",
] as const;

const SYSTEM_PROMPT = [
  "You are a high-precision document OCR and format conversion engine.",
  "Convert the provided document or image into clean GitHub Flavored Markdown (GFM).",
  "Strict rules:",
  "1. Preserve ALL text verbatim in its original language, including Vietnamese diacritics, numbers, currencies, and dates. Do not summarize, translate, or omit anything.",
  "2. Reconstruct all headings accurately using #, ##, ### hierarchy.",
  "3. Reconstruct every table accurately as a valid GFM Markdown table (| Header | ... | with | --- | separator rows).",
  "4. Preserve bullet lists, numbered lists, **bold**, *italic*, and `code` inline formatting.",
  "5. For multi-column layouts, read logically column by column, top to bottom.",
  "6. Output ONLY the clean Markdown document. Do NOT wrap the entire response in ```markdown fences and do NOT add preamble or commentary.",
].join("\n");

function stripOuterCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```$/i);
  return match ? match[1].trim() : trimmed;
}

function resolveMimeType(file: File): string | null {
  const name = file.name.toLowerCase();
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return "application/pdf";
  if (file.type === "image/png" || name.endsWith(".png")) return "image/png";
  if (file.type === "image/jpeg" || name.endsWith(".jpg") || name.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  if (file.type === "image/webp" || name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".docx")) return "docx";
  if (
    file.type.startsWith("text/") ||
    name.endsWith(".md") ||
    name.endsWith(".txt") ||
    name.endsWith(".html") ||
    name.endsWith(".htm")
  ) {
    return "text";
  }
  return null;
}

export async function POST(request: Request) {
  const apiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    request.headers.get("x-gemini-api-key")?.trim() ||
    "";

  if (!apiKey) {
    return NextResponse.json({ error: "MISSING_API_KEY" }, { status: 400 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "INVALID_FORM_DATA" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "MISSING_FILE" }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "FILE_SIZE_INVALID" }, { status: 413 });
  }

  const kind = resolveMimeType(file);
  if (!kind) {
    return NextResponse.json({ error: "UNSUPPORTED_FILE_TYPE" }, { status: 415 });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    let contents:
      | Array<
          | { text: string }
          | { inlineData: { data: string; mimeType: string } }
        >
      | string;

    if (kind === "docx") {
      const parsed = await convertDocxArrayBuffer(await file.arrayBuffer());
      contents = [
        {
          text: `${SYSTEM_PROMPT}\n\nSource HTML extracted from Word (.docx):\n\n${parsed.html}`,
        },
      ];
    } else if (kind === "text") {
      const rawText = await file.text();
      contents = [{ text: `${SYSTEM_PROMPT}\n\nSource content:\n\n${rawText}` }];
    } else {
      const bytes = Buffer.from(await file.arrayBuffer());
      contents = [
        { text: SYSTEM_PROMPT },
        {
          inlineData: {
            data: bytes.toString("base64"),
            mimeType: kind,
          },
        },
      ];
    }

    const primary = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
    const candidates = Array.from(new Set([primary, ...FALLBACK_MODELS]));

    let rawOutput = "";
    let usedModel = primary;
    let lastError: unknown = null;

    for (const model of candidates) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            temperature: 0.1,
          },
        });
        rawOutput = response.text ?? "";
        usedModel = model;
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : "";
        // Stop immediately on invalid/unauthorized API key; only fall back on quota/availability errors
        if (/api key|unauthorized|permission|401|403/i.test(msg)) {
          return NextResponse.json({ error: "AI_CONVERSION_FAILED" }, { status: 401 });
        }
        if (/404|not found|unsupported|429|quota|resource_exhausted|rate limit/i.test(msg)) {
          continue;
        }
        throw err;
      }
    }

    if (lastError) {
      throw lastError;
    }

    const markdown = stripOuterCodeFence(rawOutput);
    const html = markdownToHtml(markdown);
    const plainText = markdownToPlainText(markdown);

    return NextResponse.json({
      markdown,
      html,
      plainText,
      model: usedModel,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "AI_CONVERSION_FAILED";
    const status = /api key|unauthorized|permission|401|403/i.test(message) ? 401 : 500;
    return NextResponse.json({ error: "AI_CONVERSION_FAILED" }, { status });
  }
}
