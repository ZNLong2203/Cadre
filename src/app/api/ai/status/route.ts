import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const enabled = Boolean(process.env.GEMINI_API_KEY?.trim());
  return NextResponse.json({
    enabled,
    model: "gemini-2.5-flash",
  });
}
