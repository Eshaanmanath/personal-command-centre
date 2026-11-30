import { NextResponse } from "next/server";
import { decryptToken } from "@/lib/gmail/crypto";
import {
  getGmailProfile,
  getMessageMetadata,
  GoogleApiError,
  GmailMessageMetadata,
  listGmailHistory,
  listInboxMessageIds,
  refreshGoogleAccessToken,
} from "@/lib/gmail/google";
import { getAuthenticatedUser } from "@/lib/gmail/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_CACHED_MESSAGES = 50;
const MESSAGE_FETCH_CONCURRENCY = 6;

type ConnectionRow = {
  refresh_token_encrypted: string;
  history_id: string | null;
};

type CachedMessage = {
  user_id: string;
  gmail_message_id: string;
  thread_id: string;
  from_name: string;
  from_email: string;
  to_email: string;
  subject: string;
  snippet: string;
  received_at: string;
  is_unread: boolean;
  is_important: boolean;
  label_ids: string[];
  updated_at: string;
};

function headerValue(message: GmailMessageMetadata, name: string): string {
  return (
    message.payload?.headers?.find(
      (header) => header.name.toLowerCase() === name.toLowerCase()
    )?.value ?? ""
  );
}

function parseAddress(value: string): { name: string; email: string } {
  const match = value.match(/^\s*"?([^"<]*)"?\s*<([^>]+)>\s*$/);
  if (match) {
    return {
      name: match[1].trim(),
      email: match[2].trim(),
    };
  }
  return { name: "", email: value.trim() };
}

function toCachedMessage(
  userId: string,
  message: GmailMessageMetadata
): CachedMessage {
  const sender = parseAddress(headerValue(message, "From"));
  const timestamp = Number(message.internalDate);
  const receivedAt = Number.isFinite(timestamp) && timestamp > 0
    ? new Date(timestamp).toISOString()
    : new Date().toISOString();
  const labels = message.labelIds ?? [];

  return {
    user_id: userId,
    gmail_message_id: message.id,
    thread_id: message.threadId,
    from_name: sender.name,
    from_email: sender.email,
    to_email: headerValue(message, "To"),
    subject: headerValue(message, "Subject") || "(No subject)",
    snippet: (message.snippet ?? "").slice(0, 1200),
    received_at: receivedAt,
    is_unread: labels.includes("UNREAD"),
    is_important: labels.includes("IMPORTANT"),
    label_ids: labels,
    updated_at: new Date().toISOString(),
  };
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  callback: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      results[index] = await callback(items[index]);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
  );
  return results;
}

async function fetchMessageRows(
  accessToken: string,
  userId: string,
  messageIds: string[]
): Promise<CachedMessage[]> {
  const uniqueIds = [...new Set(messageIds)];
  const rows = await mapWithConcurrency(
    uniqueIds,
    MESSAGE_FETCH_CONCURRENCY,
    async (id) => {
      try {
        const message = await getMessageMetadata(accessToken, id);
        return toCachedMessage(userId, message);
      } catch (error) {
        // A message can be deleted between history.list and messages.get.
        if (error instanceof GoogleApiError && error.status === 404) return null;
        throw error;
      }
    }
  );
  return rows.filter((row): row is CachedMessage => row !== null);
}

async function fullSync(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  accessToken: string
) {
  // Capture a history checkpoint before listing messages. Any mail arriving
  // during the initial list is then picked up by the next incremental sync.
  const profile = await getGmailProfile(accessToken);
  const ids = await listInboxMessageIds(accessToken, MAX_CACHED_MESSAGES);
  const rows = await fetchMessageRows(accessToken, userId, ids);

  const { error: clearError } = await admin
    .from("gmail_messages")
    .delete()
    .eq("user_id", userId);
  if (clearError) throw clearError;

  if (rows.length > 0) {
    const { error: saveError } = await admin
      .from("gmail_messages")
      .upsert(rows, { onConflict: "user_id,gmail_message_id" });
    if (saveError) throw saveError;
  }
  await pruneCachedMessages(admin, userId);

  const syncedAt = new Date().toISOString();
  const { error: updateError } = await admin
    .from("gmail_connections")
    .update({ history_id: profile.historyId, last_synced_at: syncedAt, updated_at: syncedAt })
    .eq("user_id", userId);
  if (updateError) throw updateError;

  return {
    mode: "full" as const,
    syncedCount: rows.length,
    changedCount: rows.length,
    removedCount: 0,
    lastSyncedAt: syncedAt,
  };
}

async function incrementalSync(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  accessToken: string,
  startHistoryId: string
) {
  const changedIds = new Set<string>();
  const deletedIds = new Set<string>();
  let pageToken: string | undefined;
  let latestHistoryId = startHistoryId;
  let pageCount = 0;

  do {
    const page = await listGmailHistory(accessToken, startHistoryId, pageToken);
    latestHistoryId = page.historyId || latestHistoryId;

    for (const event of page.history ?? []) {
      for (const item of event.messagesAdded ?? []) changedIds.add(item.message.id);
      for (const item of event.labelsAdded ?? []) changedIds.add(item.message.id);
      for (const item of event.labelsRemoved ?? []) changedIds.add(item.message.id);
      for (const item of event.messagesDeleted ?? []) deletedIds.add(item.message.id);
    }

    pageToken = page.nextPageToken;
    pageCount += 1;
    if (pageCount >= 20 && pageToken) {
      throw new Error(
        "There are many Gmail changes waiting to sync. Please run Sync again to continue."
      );
    }
  } while (pageToken);

  const rows = await fetchMessageRows(accessToken, userId, [...changedIds]);
  const currentInboxRows = rows.filter((row) => row.label_ids.includes("INBOX"));
  const noLongerInboxIds = rows
    .filter((row) => !row.label_ids.includes("INBOX"))
    .map((row) => row.gmail_message_id);
  const idsToDelete = [...new Set([...deletedIds, ...noLongerInboxIds])];

  if (currentInboxRows.length > 0) {
    const { error } = await admin
      .from("gmail_messages")
      .upsert(currentInboxRows, { onConflict: "user_id,gmail_message_id" });
    if (error) throw error;
  }

  if (idsToDelete.length > 0) {
    const { error } = await admin
      .from("gmail_messages")
      .delete()
      .eq("user_id", userId)
      .in("gmail_message_id", idsToDelete);
    if (error) throw error;
  }
  await pruneCachedMessages(admin, userId);

  const syncedAt = new Date().toISOString();
  const { error: updateError } = await admin
    .from("gmail_connections")
    .update({ history_id: latestHistoryId, last_synced_at: syncedAt, updated_at: syncedAt })
    .eq("user_id", userId);
  if (updateError) throw updateError;

  return {
    mode: "incremental" as const,
    syncedCount: currentInboxRows.length,
    changedCount: changedIds.size,
    removedCount: idsToDelete.length,
    lastSyncedAt: syncedAt,
  };
}

async function pruneCachedMessages(
  admin: ReturnType<typeof createAdminClient>,
  userId: string
) {
  const { data, error } = await admin
    .from("gmail_messages")
    .select("gmail_message_id")
    .eq("user_id", userId)
    .order("received_at", { ascending: false })
    .range(MAX_CACHED_MESSAGES, MAX_CACHED_MESSAGES + 999);
  if (error) throw error;

  const staleIds = (data ?? []).map((row) => row.gmail_message_id as string);
  if (staleIds.length === 0) return;

  const { error: deleteError } = await admin
    .from("gmail_messages")
    .delete()
    .eq("user_id", userId)
    .in("gmail_message_id", staleIds);
  if (deleteError) throw deleteError;
}

export async function POST() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const { data: connectionData, error: connectionError } = await admin
      .from("gmail_connections")
      .select("refresh_token_encrypted, history_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (connectionError) throw connectionError;
    const connection = connectionData as ConnectionRow | null;
    if (!connection) {
      return NextResponse.json(
        { error: "Connect a Gmail account before syncing." },
        { status: 409 }
      );
    }

    const refreshToken = decryptToken(connection.refresh_token_encrypted);
    let accessToken: string;

    try {
      const refreshed = await refreshGoogleAccessToken(refreshToken);
      accessToken = refreshed.access_token;
    } catch (error) {
      if (error instanceof GoogleApiError && error.status === 400) {
        return NextResponse.json(
          {
            error:
              "Your Google authorization has expired or was revoked. Disconnect and connect Gmail again.",
            reconnectRequired: true,
          },
          { status: 401 }
        );
      }
      throw error;
    }

    let result;
    if (!connection.history_id) {
      result = await fullSync(admin, user.id, accessToken);
    } else {
      try {
        result = await incrementalSync(
          admin,
          user.id,
          accessToken,
          connection.history_id
        );
      } catch (error) {
        if (error instanceof GoogleApiError && error.status === 404) {
          // Gmail history IDs expire; Google's documented recovery is a full sync.
          result = await fullSync(admin, user.id, accessToken);
        } else {
          throw error;
        }
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Gmail sync failed:", error);
    const message =
      error instanceof Error ? error.message : "Gmail sync failed unexpectedly.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
