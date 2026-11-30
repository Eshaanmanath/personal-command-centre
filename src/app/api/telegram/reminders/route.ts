import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatIndiaDateTime, sendTelegramMessage } from "@/lib/telegram/bot";

export const runtime = "nodejs";
export const maxDuration = 60;

function validCronSecret(received: string | null, expected: string) {
  if (!received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  const secret = process.env.TELEGRAM_CRON_SECRET;
  if (!secret || !validCronSecret(request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data: dueTasks, error } = await admin
    .from("tasks")
    .select("id, user_id, title, due_at")
    .in("status", ["todo", "in_progress"])
    .not("due_at", "is", null)
    .lte("due_at", now)
    .is("telegram_reminder_sent_at", null)
    .order("due_at", { ascending: true })
    .limit(100);

  if (error) {
    console.error("Telegram reminder query failed:", error.message);
    return NextResponse.json({ error: "Could not load due reminders." }, { status: 500 });
  }
  if (!dueTasks?.length) return NextResponse.json({ sent: 0, checked: 0 });

  const userIds = [...new Set(dueTasks.map((task) => task.user_id))];
  const { data: links, error: linkError } = await admin
    .from("telegram_links")
    .select("user_id, telegram_chat_id")
    .in("user_id", userIds)
    .not("telegram_chat_id", "is", null);
  if (linkError) {
    console.error("Telegram reminder link lookup failed:", linkError.message);
    return NextResponse.json({ error: "Could not load Telegram recipients." }, { status: 500 });
  }

  const chatByUser = new Map((links ?? []).map((link) => [link.user_id, String(link.telegram_chat_id)]));
  let sent = 0;
  for (const task of dueTasks) {
    const chatId = chatByUser.get(task.user_id);
    if (!chatId) continue;

    // Claim the reminder before sending to avoid duplicate sends from overlapping cron runs.
    const sentAt = new Date().toISOString();
    const { data: claimed, error: claimError } = await admin
      .from("tasks")
      .update({ telegram_reminder_sent_at: sentAt })
      .eq("id", task.id)
      .in("status", ["todo", "in_progress"])
      .is("telegram_reminder_sent_at", null)
      .select("id")
      .maybeSingle();
    if (claimError || !claimed) continue;

    try {
      await sendTelegramMessage(chatId, `⏰ Task reminder\n\n${task.title}\nDue: ${formatIndiaDateTime(task.due_at)}\n\nUse /tasks to view your open tasks.`);
      sent += 1;
    } catch (sendError) {
      console.error("Telegram reminder send failed:", sendError instanceof Error ? sendError.message : sendError);
      await admin.from("tasks").update({ telegram_reminder_sent_at: null }).eq("id", task.id).eq("telegram_reminder_sent_at", sentAt);
    }
  }

  return NextResponse.json({ sent, checked: dueTasks.length });
}
