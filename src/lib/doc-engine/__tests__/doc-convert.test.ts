import { describe, expect, it } from "vitest";
import {
  buildDocxFromMarkdown,
  convertDocxArrayBuffer,
  htmlToMarkdown,
  markdownToHtml,
  markdownToPlainText,
  objectsToCsv,
  parseCsvToObjects,
  parseInlineMarkdownRuns,
  sanitizePreviewHtml,
} from "@/lib/doc-engine/doc-convert";
import {
  TOOL_ROUTES,
  detectTargetToolForFiles,
  resolveRouteParams,
} from "@/lib/tool-routes";

describe("CSV ↔ JSON conversion", () => {
  it("parses quoted commas and escaped quotes accurately", () => {
    const csv = [
      "name,note,city",
      '"An ""Alpha""", "Line, with comma", "Hanoi"',
      "Binh,Simple note,Da Nang",
    ].join("\n");

    const rows = parseCsvToObjects(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].name).toBe('An "Alpha"');
    expect(rows[0].note.trim()).toBe("Line, with comma");
    expect(rows[1].city).toBe("Da Nang");

    const roundTrip = objectsToCsv(rows);
    expect(roundTrip).toContain('"Line, with comma"');
    expect(parseCsvToObjects(roundTrip)).toHaveLength(2);
  });
});

describe("Markdown ↔ HTML & DOCX round-trip", () => {
  it("converts Markdown to HTML safely and back to Markdown", () => {
    const md = "# Hello Cadre\n\nThis is **bold** and *italic*.\n\n- One\n- Two";
    const html = markdownToHtml(md);
    expect(html).toContain("<h1>Hello Cadre</h1>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<li>One</li>");

    const back = htmlToMarkdown(html);
    expect(back).toContain("# Hello Cadre");
    expect(back).toContain("**bold**");
    expect(back).toContain("- One");
  });

  it("escapes raw script tags in Markdown", () => {
    const html = markdownToHtml("<script>alert(1)</script>");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("sanitizes unsafe HTML tags, event handlers, and javascript URIs", () => {
    const dirty =
      '<div onclick="alert(1)"><script>evil()</script><style>body{display:none}</style>' +
      '<iframe src="https://x.test"></iframe><embed src="x.swf" />' +
      '<a href="javascript:alert(2)" onmouseover=bad()>Click</a><p>Safe text</p></div>';
    const clean = sanitizePreviewHtml(dirty);
    expect(clean).not.toMatch(/<script|<style|<iframe|<object|<embed/i);
    expect(clean).not.toMatch(/onclick|onmouseover/i);
    expect(clean).not.toMatch(/javascript:/i);
    expect(clean).toContain("<p>Safe text</p>");
  });

  it("strips Markdown formatting when converting to plain text", () => {
    const md = "# Report\n\nThis has **bold**, *italic*, and `code`.\n\n- Item A";
    const plain = markdownToPlainText(md);
    expect(plain).toContain("Report");
    expect(plain).toContain("This has bold, italic, and code.");
    expect(plain).not.toContain("# ");
    expect(plain).not.toContain("**");
    expect(plain).not.toContain("`");
  });

  it("parses inline bold, italic, and code runs for rich DOCX output", () => {
    const runs = parseInlineMarkdownRuns("Hello **bold**, *italic*, and `code`.");
    expect(runs).toEqual([
      { text: "Hello " },
      { text: "bold", bold: true },
      { text: ", " },
      { text: "italic", italics: true },
      { text: ", and " },
      { text: "code", code: true },
      { text: "." },
    ]);
  });

  it("converts GFM Markdown tables to HTML, back to Markdown, and into real DOCX tables", async () => {
    const md = [
      "# Revenue",
      "",
      "| Quarter | Amount |",
      "| --- | --- |",
      "| Q1 | $120K |",
      "| Q2 | $150K |",
    ].join("\n");

    const html = markdownToHtml(md);
    expect(html).toContain("<table>");
    expect(html).toContain("<th>Quarter</th>");
    expect(html).toContain("<td>$150K</td>");

    const backMd = htmlToMarkdown(html);
    expect(backMd).toContain("| Quarter | Amount |");
    expect(backMd).toContain("| Q1 | $120K |");

    const docxBytes = await buildDocxFromMarkdown(md, "Revenue");
    expect(docxBytes.byteLength).toBeGreaterThan(500);
    const parsed = await convertDocxArrayBuffer(
      docxBytes.buffer.slice(docxBytes.byteOffset, docxBytes.byteOffset + docxBytes.byteLength) as ArrayBuffer
    );
    expect(parsed.text).toContain("Quarter");
    expect(parsed.text).toContain("$150K");
    expect(parsed.html).toContain("<table");
  });

  it("generates a real .docx file and reads it back with mammoth", async () => {
    const md = "# Báo cáo Quý 4\n\nNội dung **tiếng Việt** đầy đủ *dấu*.\n\n- Mục 1\n- Mục 2";
    const bytes = await buildDocxFromMarkdown(md, "Bao cao");
    expect(bytes.byteLength).toBeGreaterThan(500);

    const parsed = await convertDocxArrayBuffer(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
    );
    expect(parsed.text).toContain("Báo cáo Quý 4");
    expect(parsed.text).toContain("tiếng Việt");
    expect(parsed.html).toContain("<strong>tiếng Việt</strong>");
    expect(parsed.html).toContain("<em>dấu</em>");
  });
});

describe("tool routes & smart file detection", () => {
  it("resolves all 10 static tool routes", () => {
    expect(TOOL_ROUTES).toHaveLength(10);
    expect(resolveRouteParams("pdf", "merge")?.tool).toBe("pdf-merge");
    expect(resolveRouteParams("docs", "convert")?.tool).toBe("doc-convert");
    expect(resolveRouteParams("image", "compress")?.tool).toBe("compress");
    expect(resolveRouteParams("unknown", "nope")).toBeNull();
  });

  it("auto-routes dropped files to the right studio", () => {
    expect(
      detectTargetToolForFiles(
        [{ name: "a.pdf", type: "application/pdf" }, { name: "b.pdf", type: "application/pdf" }],
        "images",
        "transform"
      )?.tool
    ).toBe("pdf-merge");

    expect(
      detectTargetToolForFiles(
        [{ name: "report.docx", type: "" }],
        "images",
        "transform"
      )?.tool
    ).toBe("doc-convert");

    expect(
      detectTargetToolForFiles(
        [
          { name: "1.png", type: "image/png" },
          { name: "2.png", type: "image/png" },
        ],
        "docs",
        "pdf-merge"
      )?.tool
    ).toBe("compress");
  });
});
