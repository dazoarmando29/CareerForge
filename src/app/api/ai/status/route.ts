import { NextResponse } from "next/server";
import { aiStatusPublic } from "@/lib/ai/config";

/** Public-safe AI provider status (no secrets, spec §29). */
export async function GET() {
  return NextResponse.json({ ai: aiStatusPublic() });
}
