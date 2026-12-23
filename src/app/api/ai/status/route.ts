import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const enabled = Boolean(process.env.GEMINI_API_KEY?.trim());
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash-lite";
  return NextResponse.json({
    enabled,
    model,
  });
}
