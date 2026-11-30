import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runBriefingCron } from "@/lib/briefing/service";

export const runtime = "nodejs";
export const maxDuration = 60;

function matchesSecret(received: string | null, expected: string) {
  if (!received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.TELEGRAM_CRON_SECRET;
  const received = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!secret || !matchesSecret(received, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null) as { type?: string } | null;
  if (body?.type !== "morning" && body?.type !== "evening") {
    return NextResponse.json({ error: "type must be morning or evening" }, { status: 400 });
  }
  try {
    const result = await runBriefingCron(body.type);
    return NextResponse.json(result);
  } catch (error) {
    console.error("Briefing cron failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Briefing job failed." }, { status: 500 });
  }
}
