import { buildDocxFromMarkdown } from "@/lib/doc-engine/doc-convert";
import { generateSamplePdfBytes } from "@/lib/doc-engine/pdf-core";

export type DocSampleKind = "pdf" | "docx" | "csv";

export async function generateSampleDocFile(kind: DocSampleKind): Promise<File> {
  if (kind === "pdf") {
    const bytes = await generateSamplePdfBytes(3);
    return new File([new Uint8Array(bytes)], "cadre-sample-guide.pdf", {
      type: "application/pdf",
    });
  }

  if (kind === "docx") {
    const md = [
      "# Cadre Quarterly Report",
      "",
      "This sample Word document demonstrates fast conversion to PDF, HTML, Markdown, and plain text.",
      "",
      "## Key Metrics",
      "- Active tools: 10 across Images and PDF & Docs",
      "- Processing speed: Instant browser execution",
      "- Supported languages: English & Tiếng Việt (Unicode ready)",
      "",
      "## Next Steps",
      "Try converting this file to PDF, Markdown, or HTML using the target selector on the right.",
    ].join("\n");
    const bytes = await buildDocxFromMarkdown(md, "Cadre Quarterly Report");
    return new File([new Uint8Array(bytes)], "cadre-sample-report.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
  }

  const csv = [
    'name,role,city,notes',
    '"Linh Nguyen","Product Designer","Ho Chi Minh City","Prefers dark mode, loves shortcuts"',
    '"Minh Tran","Frontend Engineer","Hanoi","Works with Next.js & TypeScript"',
    '"Alex Rivera","Photographer","San Francisco","Batch compresses WebP assets"',
  ].join("\n");

  return new File([csv], "cadre-sample-team.csv", { type: "text/csv" });
}
