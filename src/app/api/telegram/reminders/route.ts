import { NextResponse } from "next/server";

export const runtime = "nodejs";

/** Individual due-time reminders were replaced by the scheduled daily briefings. */
export async function GET() {
  return NextResponse.json({
    disabled: true,
    message: "Individual due-time Telegram reminders are disabled. Schedule /api/briefing/cron for morning and evening briefings instead.",
  }, { status: 410 });
}
