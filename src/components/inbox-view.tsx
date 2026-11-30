"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Inbox,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Unplug,
} from "lucide-react";

type GmailStatus = {
  connected: boolean;
  email: string | null;
  lastSyncedAt: string | null;
  unreadCount: number;
  messageCount: number;
  setupNeeded?: boolean;
};

type GmailMessage = {
  id: string;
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
};

const EMPTY_STATUS: GmailStatus = {
  connected: false,
  email: null,
  lastSyncedAt: null,
  unreadCount: 0,
  messageCount: 0,
};

function readableOAuthError(code: string): string {
  switch (code) {
    case "config":
      return "Gmail OAuth isn't configured yet. Add the Google credentials and server secrets from the setup guide.";
    case "denied":
      return "Google access was cancelled. You can connect Gmail whenever you're ready.";
    case "state":
      return "The Google sign-in session expired or didn't match. Please try connecting again.";
    case "callback":
      return "Google couldn't finish connecting Gmail. Check the OAuth redirect URI and server logs, then try again.";
    default:
      return "Couldn't start Google sign-in. Check the Gmail OAuth configuration.";
  }
}

function formatMessageDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  return sameDay
    ? date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function formatLastSynced(value: string | null): string {
  if (!value) return "Not synced yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Last sync unavailable";
  return `Last synced ${date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

export default function InboxView() {
  const [status, setStatus] = useState<GmailStatus>(EMPTY_STATUS);
  const [messages, setMessages] = useState<GmailMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const statusResponse = await fetch("/api/gmail/status", { cache: "no-store" });
      const statusResult = await statusResponse.json();
      if (!statusResponse.ok) {
        throw new Error(statusResult.error ?? "Couldn't load Gmail status.");
      }

      const nextStatus = statusResult as GmailStatus;
      setStatus(nextStatus);

      if (!nextStatus.connected) {
        setMessages([]);
        if (nextStatus.setupNeeded) {
          setNotice("Finish the Supabase migration and server environment setup in M3-GMAIL-SETUP.md before connecting Gmail.");
        }
        return;
      }

      const messagesResponse = await fetch("/api/gmail/messages", {
        cache: "no-store",
      });
      const messagesResult = await messagesResponse.json();
      if (!messagesResponse.ok) {
        throw new Error(messagesResult.error ?? "Couldn't load your emails.");
      }

      setMessages((messagesResult.messages ?? []) as GmailMessage[]);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong while loading Gmail."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const justConnected = params.get("gmail_connected") === "1";
    const oauthError = params.get("gmail_error");

    if (justConnected || oauthError) {
      window.history.replaceState({}, "", "/dashboard/inbox");
    }

    void loadInbox().then(() => {
      if (justConnected) {
        setNotice("Gmail connected. Run your first sync to load the inbox.");
      } else if (oauthError) {
        setError(readableOAuthError(oauthError));
      }
    });
  }, [loadInbox]);

  async function syncGmail() {
    setSyncing(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/gmail/sync", { method: "POST" });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Gmail sync failed.");
      }

      const description = result.mode === "full" ? "Initial sync complete" : "Gmail synced";
      setNotice(
        `${description}. ${result.syncedCount} inbox message${result.syncedCount === 1 ? "" : "s"} refreshed.`
      );
      await loadInbox();
    } catch (caughtError) {
      setError(
        caughtError instanceof Error ? caughtError.message : "Gmail sync failed."
      );
    } finally {
      setSyncing(false);
    }
  }

  async function disconnectGmail() {
    const confirmed = window.confirm(
      "Disconnect Gmail and delete the cached email data from this dashboard? Your actual Gmail messages will not be deleted."
    );
    if (!confirmed) return;

    setDisconnecting(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/gmail/disconnect", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Couldn't disconnect Gmail.");
      }
      setNotice("Gmail disconnected. Cached messages were removed from the dashboard.");
      setStatus(EMPTY_STATUS);
      setMessages([]);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error ? caughtError.message : "Couldn't disconnect Gmail."
      );
    } finally {
      setDisconnecting(false);
    }
  }

  const filteredMessages = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return messages;
    return messages.filter((message) =>
      [message.from_name, message.from_email, message.subject, message.snippet]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [messages, search]);

  return (
    <div className="inbox-page">
      <section className="page-heading inbox-page-heading">
        <div>
          <p className="eyebrow">YOUR COMMUNICATIONS</p>
          <h1>Inbox</h1>
          <p className="muted">
            A focused view of your latest Gmail messages.
          </p>
        </div>
        {status.connected && (
          <div className="inbox-unread-chip">
            <Mail size={15} />
            {status.unreadCount} unread
          </div>
        )}
      </section>

      {error && (
        <div className="inbox-alert inbox-alert-error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="inbox-alert inbox-alert-success" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="inbox-loading">
          <Loader2 size={20} className="inbox-spin" />
          Loading inbox…
        </div>
      ) : !status.connected ? (
        <section className="inbox-connect-card">
          <div className="inbox-connect-icon"><Mail size={25} /></div>
          <div className="inbox-connect-copy">
            <h2>Connect your Gmail</h2>
            <p>
              Authorize read-only access to sync your latest inbox messages. Your
              dashboard never sends, edits, or deletes emails.
            </p>
            <div className="inbox-privacy-note">
              <ShieldCheck size={15} />
              Read-only access · Tokens encrypted before storage
            </div>
          </div>
          <a className="inbox-primary-button" href="/api/gmail/connect">
            <Mail size={16} /> Connect Gmail
          </a>
        </section>
      ) : (
        <>
          <section className="inbox-connection-card">
            <div className="inbox-connected-indicator"><span /> Connected</div>
            <div className="inbox-account-details">
              <strong>{status.email}</strong>
              <span>{formatLastSynced(status.lastSyncedAt)}</span>
            </div>
            <div className="inbox-connection-actions">
              <button
                type="button"
                className="inbox-secondary-button"
                onClick={syncGmail}
                disabled={syncing}
              >
                {syncing ? <Loader2 size={15} className="inbox-spin" /> : <RefreshCw size={15} />}
                {syncing ? "Syncing…" : "Sync now"}
              </button>
              <button
                type="button"
                className="inbox-quiet-button"
                onClick={disconnectGmail}
                disabled={disconnecting}
              >
                {disconnecting ? <Loader2 size={15} className="inbox-spin" /> : <Unplug size={15} />}
                Disconnect
              </button>
            </div>
          </section>

          <section className="inbox-list-card">
            <div className="inbox-list-toolbar">
              <div>
                <h2>Recent messages</h2>
                <p>{status.messageCount} cached · showing up to 50 latest inbox messages</p>
              </div>
              <label className="inbox-search">
                <Search size={16} />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search sender or subject"
                  aria-label="Search inbox"
                />
              </label>
            </div>

            {messages.length === 0 ? (
              <div className="inbox-empty-state">
                <Inbox size={27} />
                <strong>Your inbox is connected</strong>
                <p>Sync Gmail to bring your latest messages into the dashboard.</p>
                <button
                  type="button"
                  className="inbox-secondary-button"
                  onClick={syncGmail}
                  disabled={syncing}
                >
                  <RefreshCw size={15} /> Sync Gmail
                </button>
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="inbox-empty-state compact">
                <Search size={23} />
                <strong>No matching messages</strong>
                <p>Try a different sender, subject, or keyword.</p>
              </div>
            ) : (
              <div className="inbox-message-list">
                {filteredMessages.map((message) => (
                  <a
                    className={`inbox-message-row ${message.is_unread ? "unread" : ""}`}
                    href={`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(message.gmail_message_id)}`}
                    target="_blank"
                    rel="noreferrer"
                    key={message.gmail_message_id}
                  >
                    <div className="inbox-message-unread-dot">
                      {message.is_unread ? <span /> : null}
                    </div>
                    <div className="inbox-message-main">
                      <div className="inbox-message-topline">
                        <strong className="inbox-message-sender">
                          {message.from_name || message.from_email || "Unknown sender"}
                        </strong>
                        <time dateTime={message.received_at}>
                          {formatMessageDate(message.received_at)}
                        </time>
                      </div>
                      <div className="inbox-message-subject-line">
                        <span className="inbox-message-subject">{message.subject}</span>
                        {message.is_important && (
                          <span className="inbox-important-tag"><Star size={11} fill="currentColor" /> Important</span>
                        )}
                      </div>
                      <p className="inbox-message-snippet">{message.snippet || "No preview available."}</p>
                    </div>
                    <ExternalLink size={15} className="inbox-message-open-icon" />
                  </a>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
