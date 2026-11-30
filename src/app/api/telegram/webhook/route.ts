import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { answerTelegramCallback, formatIndiaDateTime, getIndiaDayRange, sendTelegramMessage } from "@/lib/telegram/bot";
import { parseTelegramTask, toDueAt, type ParsedTelegramTask } from "@/lib/telegram/parse-task";
import { getIndiaClock, getIndiaTomorrowDate, getDueAtForIndiaDate } from "@/lib/briefing/time";

export const runtime = "nodejs";
export const maxDuration = 60;


type TelegramMessage = {
  message_id: number;
  text?: string;
  from?: { id: number; is_bot?: boolean; first_name?: string };
  chat: { id: number; type: string };
};

type TelegramCallbackQuery = {
  id: string;
  data?: string;
  from: { id: number };
  message?: { chat: { id: number } };
};

type PendingTaskPayload = {
  title: string;
  description: string | null;
  priority: "low" | "medium" | "high" | "urgent";
  due_at: string | null;
  project_id: string | null;
  project_name: string | null;
};

function isValidSecret(received: string | null, expected: string) {
  if (!received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function linkAccount(code: string, fromId: number, chatId: number) {
  const admin = createAdminClient();
  const codeHash = createHash("sha256").update(code).digest("hex");
  const now = new Date().toISOString();

  const { data: link, error: lookupError } = await admin
    .from("telegram_links")
    .select("user_id")
    .eq("link_code_hash", codeHash)
    .gt("link_code_expires_at", now)
    .maybeSingle();

  if (lookupError) throw lookupError;
  if (!link) return false;

  const { data: linked, error } = await admin
    .from("telegram_links")
    .update({
      telegram_user_id: String(fromId),
      telegram_chat_id: String(chatId),
      linked_at: now,
      link_code_hash: null,
      link_code_expires_at: null,
    })
    .eq("user_id", link.user_id)
    .eq("link_code_hash", codeHash)
    .gt("link_code_expires_at", now)
    .select("user_id")
    .maybeSingle();

  if (error) throw error;
  return Boolean(linked);
}

async function getLinkedAccount(fromId: number, chatId: number) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("telegram_links")
    .select("user_id, telegram_user_id, telegram_chat_id")
    .eq("telegram_user_id", String(fromId))
    .eq("telegram_chat_id", String(chatId))
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function handleTaskList(chatId: number, userId: string, todayOnly = false) {
  const admin = createAdminClient();
  let query = admin
    .from("tasks")
    .select("id, title, priority, due_at, project_id, status")
    .eq("user_id", userId)
    .in("status", ["todo", "in_progress"])
    .order("due_at", { ascending: true, nullsFirst: false })
    .limit(8);

  if (todayOnly) {
    const range = getIndiaDayRange();
    query = query.gte("due_at", range.start).lt("due_at", range.end);
  }

  const { data: tasks, error } = await query;
  if (error) throw error;
  if (!tasks?.length) {
    await sendTelegramMessage(chatId, todayOnly ? "No open tasks due today. You're clear!" : "You have no open tasks right now.");
    return;
  }

  const lines = tasks.map((task, index) => {
    const priority = task.priority === "urgent" ? "‼️" : task.priority === "high" ? "🔴" : task.priority === "medium" ? "🟡" : "🟢";
    return `${index + 1}. ${priority} ${task.title}\n   Due: ${formatIndiaDateTime(task.due_at)}`;
  });
  const keyboard = tasks.map((task) => [{
    text: `✓ Complete: ${task.title.slice(0, 35)}`,
    callback_data: `done:${task.id}`,
  }]);
  await sendTelegramMessage(chatId, `${todayOnly ? "📅 Tasks due today" : "📝 Your open tasks"}\n\n${lines.join("\n\n")}\n\nTap a button to mark a task complete.`, keyboard);
}

async function handleProjects(chatId: number, userId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("projects")
    .select("name")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  await sendTelegramMessage(chatId, data?.length ? `📁 Your projects\n\n${data.map((project) => `• ${project.name}`).join("\n")}` : "You don't have any projects yet.");
}

function taskConfirmationText(task: ParsedTelegramTask, projectName: string | null, dueAt: string | null) {
  return [
    "Please confirm this task:",
    "",
    `📌 ${task.title}`,
    `Priority: ${task.priority}`,
    `Due: ${formatIndiaDateTime(dueAt)}`,
    `Project: ${projectName || "None"}`,
    task.description ? `Details: ${task.description}` : "",
    "",
    "Create it?",
  ].filter(Boolean).join("\n");
}

async function draftTask(message: string, chatId: number, account: { user_id: string; telegram_user_id: number | string }) {
  const admin = createAdminClient();
  const { data: projects, error: projectError } = await admin
    .from("projects")
    .select("id, name")
    .eq("user_id", account.user_id)
    .order("name", { ascending: true });
  if (projectError) throw projectError;

  const parsed = await parseTelegramTask(message, (projects ?? []).map((project) => project.name));
  const requestedProject = parsed.project_name.trim().toLowerCase();
  const project = (projects ?? []).find((item) => item.name.toLowerCase() === requestedProject) ?? null;
  const dueAt = toDueAt(parsed);
  const payload: PendingTaskPayload = {
    title: parsed.title,
    description: parsed.description || null,
    priority: parsed.priority,
    due_at: dueAt,
    project_id: project?.id ?? null,
    project_name: project?.name ?? null,
  };

  const { data: pending, error } = await admin
    .from("telegram_pending_actions")
    .insert({
      user_id: account.user_id,
      telegram_user_id: String(account.telegram_user_id),
      telegram_chat_id: String(chatId),
      action_type: "create_task",
      payload,
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    })
    .select("id")
    .single();
  if (error) throw error;

  await sendTelegramMessage(
    chatId,
    taskConfirmationText(parsed, project?.name ?? null, dueAt),
    [[
      { text: "✅ Confirm", callback_data: `confirm:${pending.id}` },
      { text: "Cancel", callback_data: `cancel:${pending.id}` },
    ]]
  );
}

async function handleCallback(callback: TelegramCallbackQuery) {
  const fromId = callback.from.id;
  const chatId = callback.message?.chat.id;
  const data = callback.data;
  const callbackId = callback.id;
  if (typeof fromId !== "number" || !Number.isSafeInteger(fromId) || typeof chatId !== "number" || !Number.isSafeInteger(chatId) || typeof data !== "string") return;

  const account = await getLinkedAccount(fromId, chatId);
  if (!account) {
    await answerTelegramCallback(callbackId, "Link your Telegram account first.");
    return;
  }

  if (data.startsWith("keep:")) {
    await answerTelegramCallback(callbackId, "Okay — keeping the current due dates.");
    return;
  }

  const moveAllMatch = data.match(/^moveall:(\d{4}-\d{2}-\d{2})$/);
  if (moveAllMatch) {
    const targetDay = moveAllMatch[1];
    const today = getIndiaDayRange().day;
    if (targetDay !== getIndiaTomorrowDate() && targetDay !== today) {
      await answerTelegramCallback(callbackId, "That move option has expired. Run the evening review again.");
      return;
    }
    const range = getIndiaDayRange();
    const { data: pending, error: pendingError } = await createAdminClient()
      .from("tasks")
      .select("id, due_at")
      .eq("user_id", account.user_id)
      .in("status", ["todo", "in_progress"])
      .not("due_at", "is", null)
      .lt("due_at", range.end)
      .limit(100);
    if (pendingError) throw pendingError;
    let moved = 0;
    for (const task of pending ?? []) {
      const dueAt = getDueAtForIndiaDate(targetDay, getIndiaClock(task.due_at));
      const { data: updated, error: updateError } = await createAdminClient()
        .from("tasks")
        .update({ due_at: dueAt, telegram_reminder_sent_at: null })
        .eq("id", task.id)
        .eq("user_id", account.user_id)
        .in("status", ["todo", "in_progress"])
        .select("id")
        .maybeSingle();
      if (updateError) throw updateError;
      if (updated) moved += 1;
    }
    await answerTelegramCallback(callbackId, `Moved ${moved} task${moved === 1 ? "" : "s"} to tomorrow.`);
    await sendTelegramMessage(chatId, `↪ Moved ${moved} pending task${moved === 1 ? "" : "s"} to tomorrow.`);
    return;
  }

  const moveMatch = data.match(/^move:([0-9a-f-]{36}):(\d{4}-\d{2}-\d{2})$/i);
  if (moveMatch) {
    const [, taskId, targetDay] = moveMatch;
    const today = getIndiaDayRange().day;
    if (targetDay !== getIndiaTomorrowDate() && targetDay !== today) {
      await answerTelegramCallback(callbackId, "That move option has expired. Run the evening review again.");
      return;
    }
    const admin = createAdminClient();
    const { data: task, error } = await admin
      .from("tasks")
      .select("id, title, due_at")
      .eq("id", taskId)
      .eq("user_id", account.user_id)
      .in("status", ["todo", "in_progress"])
      .not("due_at", "is", null)
      .maybeSingle();
    if (error) throw error;
    if (!task || !(task.due_at < getIndiaDayRange().end)) {
      await answerTelegramCallback(callbackId, "Task was not found or is no longer pending today.");
      return;
    }
    const { error: updateError } = await admin
      .from("tasks")
      .update({ due_at: getDueAtForIndiaDate(targetDay, getIndiaClock(task.due_at)), telegram_reminder_sent_at: null })
      .eq("id", task.id)
      .eq("user_id", account.user_id);
    if (updateError) throw updateError;
    await answerTelegramCallback(callbackId, "Moved to tomorrow.");
    await sendTelegramMessage(chatId, `↪ Moved to tomorrow: ${task.title}`);
    return;
  }

  if (data.startsWith("done:")) {
    const taskId = data.slice(5);
    if (!/^[0-9a-f-]{36}$/i.test(taskId)) {
      await answerTelegramCallback(callbackId, "Invalid task.");
      return;
    }
    const admin = createAdminClient();
    const { data: task, error } = await admin
      .from("tasks")
      .update({ status: "done", completed_at: new Date().toISOString() })
      .eq("id", taskId)
      .eq("user_id", account.user_id)
      .in("status", ["todo", "in_progress"])
      .select("title")
      .maybeSingle();
    if (error) throw error;
    await answerTelegramCallback(callbackId, task ? "Task completed!" : "Task was not found or already completed.");
    if (task) await sendTelegramMessage(chatId, `✅ Completed: ${task.title}`);
    return;
  }

  const match = data.match(/^(confirm|cancel):([0-9a-f-]{36})$/i);
  if (!match) {
    await answerTelegramCallback(callbackId, "Unknown action.");
    return;
  }
  const action = match[1];
  const actionId = match[2];
  const admin = createAdminClient();

  if (action === "cancel") {
    const { data: cancelled, error } = await admin
      .from("telegram_pending_actions")
      .update({ status: "cancelled" })
      .eq("id", actionId)
      .eq("user_id", account.user_id)
      .eq("telegram_user_id", String(fromId))
      .eq("telegram_chat_id", String(chatId))
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (error) throw error;
    await answerTelegramCallback(callbackId, cancelled ? "Cancelled." : "This confirmation expired or was already used.");
    return;
  }

  // Claim the pending action atomically, so repeated button presses cannot create duplicates.
  const { data: claimed, error: claimError } = await admin
    .from("telegram_pending_actions")
    .update({ status: "processing" })
    .eq("id", actionId)
    .eq("user_id", account.user_id)
    .eq("telegram_user_id", String(fromId))
    .eq("telegram_chat_id", String(chatId))
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .select("payload")
    .maybeSingle();
  if (claimError) throw claimError;
  if (!claimed) {
    await answerTelegramCallback(callbackId, "This confirmation expired or was already used.");
    return;
  }

  const payload = claimed.payload as PendingTaskPayload;
  const { data: task, error: insertError } = await admin
    .from("tasks")
    .insert({
      user_id: account.user_id,
      title: payload.title,
      description: payload.description,
      priority: payload.priority,
      due_at: payload.due_at,
      project_id: payload.project_id,
      status: "todo",
      source: "manual",
    })
    .select("id, title, due_at")
    .single();

  if (insertError) {
    await admin.from("telegram_pending_actions").update({ status: "pending" }).eq("id", actionId).eq("status", "processing");
    throw insertError;
  }

  await admin.from("telegram_pending_actions").update({ status: "confirmed" }).eq("id", actionId).eq("status", "processing");
  await answerTelegramCallback(callbackId, "Task created!");
  await sendTelegramMessage(chatId, `✅ Task added to your dashboard:\n${task.title}\nDue: ${formatIndiaDateTime(task.due_at)}`);
}

async function handleMessage(message: TelegramMessage) {
  const text = message.text?.trim();
  const fromId = message.from?.id;
  const chatId = message.chat?.id;
  if (!text || typeof fromId !== "number" || !Number.isSafeInteger(fromId) || typeof chatId !== "number" || !Number.isSafeInteger(chatId)) return;
  if (message.chat.type !== "private" || message.from?.is_bot) return;

  const startMatch = text.match(/^\/start(?:@\w+)?(?:\s+([A-Za-z0-9_-]{20,}))?$/);
  if (startMatch) {
    const code = startMatch[1];
    if (!code) {
      await sendTelegramMessage(chatId, "Hi! I'm your Personal Command Centre assistant. Link me from your dashboard, then send a task in plain language.\n\nTry: Remind me to submit my assignment tomorrow at 6 PM.");
      return;
    }
    const linked = await linkAccount(code, fromId, chatId);
    await sendTelegramMessage(chatId, linked
      ? "Your Telegram account is now linked to your dashboard! Send me a task in plain language, or use /help."
      : "That linking code is invalid, expired, or already used. Generate a new Telegram link from your dashboard.");
    return;
  }

  const account = await getLinkedAccount(fromId, chatId);
  if (!account) {
    await sendTelegramMessage(chatId, "Your Telegram account isn't linked yet. Open your dashboard's Telegram page and tap Connect Telegram.");
    return;
  }

  const command = text.split(/\s+/)[0].toLowerCase().replace(/@\w+$/, "");
  if (command === "/help") {
    await sendTelegramMessage(chatId, "🤖 Personal Command Centre\n\nSend a task in plain language to create it after confirmation.\n\n/tasks — show open tasks\n/today — tasks due today\n/projects — list your projects\n/unlink — disconnect Telegram\n/help — show this help");
    return;
  }
  if (command === "/tasks") {
    await handleTaskList(chatId, account.user_id, false);
    return;
  }
  if (command === "/today") {
    await handleTaskList(chatId, account.user_id, true);
    return;
  }
  if (command === "/projects") {
    await handleProjects(chatId, account.user_id);
    return;
  }
  if (command === "/unlink") {
    const admin = createAdminClient();
    const { error } = await admin.from("telegram_links").delete().eq("user_id", account.user_id).eq("telegram_user_id", String(fromId));
    if (error) throw error;
    await sendTelegramMessage(chatId, "Telegram has been disconnected from your dashboard. You can reconnect anytime from dashboard settings.");
    return;
  }

  if (text.startsWith("/")) {
    await sendTelegramMessage(chatId, "I don't recognize that command. Use /help to see available commands.");
    return;
  }

  if (text.length > 1200) {
    await sendTelegramMessage(chatId, "Please keep task messages under 1,200 characters.");
    return;
  }

  await sendTelegramMessage(chatId, "Parsing your task…");
  try {
    await draftTask(text, chatId, account);
  } catch (error) {
    console.error("Telegram task parsing failed:", error instanceof Error ? error.message : error);
    await sendTelegramMessage(chatId, "I couldn't parse that task right now. Try a clearer message, or try again in a moment.");
  }
}

export async function POST(request: Request) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expectedSecret) {
    return NextResponse.json({ error: "Telegram webhook secret is not configured" }, { status: 500 });
  }
  if (!isValidSecret(request.headers.get("x-telegram-bot-api-secret-token"), expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const update = await request.json().catch(() => null);
  try {
    if (update?.callback_query) await handleCallback(update.callback_query as TelegramCallbackQuery);
    else if (update?.message) await handleMessage(update.message as TelegramMessage);
  } catch (error) {
    console.error("Telegram webhook processing failed:", error instanceof Error ? error.message : error);
    const chatId = update?.message?.chat?.id ?? update?.callback_query?.message?.chat?.id;
    if (chatId) {
      try { await sendTelegramMessage(chatId, "Something went wrong processing that request. Please try again."); } catch { /* Telegram unavailable */ }
    }
  }
  return NextResponse.json({ ok: true });
}
