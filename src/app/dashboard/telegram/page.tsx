"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, MessageCircle, RefreshCw, ShieldCheck, Unlink } from "lucide-react";

type TelegramStatus = { linked: boolean; linked_at: string | null };

export default function TelegramSettingsPage() {
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [telegramUrl, setTelegramUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refreshStatus = useCallback(async () => {
    setError("");
    const response = await fetch("/api/telegram/link", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load Telegram status.");
    setStatus(data);
  }, []);

  useEffect(() => {
    refreshStatus().catch((err) => setError(err instanceof Error ? err.message : "Unable to load status."));
  }, [refreshStatus]);

  async function generateLink() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/telegram/link", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not generate link.");
      setTelegramUrl(data.telegram_url);
      setNotice("Link generated. Open Telegram and press Start to finish linking.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate link.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Disconnect Telegram from your dashboard?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/telegram/link", { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not disconnect Telegram.");
      setStatus({ linked: false, linked_at: null });
      setTelegramUrl("");
      setNotice("Telegram has been disconnected.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disconnect Telegram.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dashboard-page telegram-settings-page">
      <section className="page-heading">
        <div>
          <p className="eyebrow">PERSONAL ASSISTANT</p>
          <h1>Telegram</h1>
          <p className="muted">Capture tasks and receive daily morning and evening briefings in Telegram.</p>
        </div>
      </section>

      <section className="content-card telegram-connect-card">
        <div className="telegram-card-heading">
          <div className="telegram-icon"><MessageCircle size={22} /></div>
          <div>
            <h2>@pershq_bot</h2>
            <p className="muted">Personal Command Centre bot</p>
          </div>
          <span className={`telegram-status ${status?.linked ? "is-linked" : ""}`}>
            {status === null ? "Checking…" : status.linked ? "Connected" : "Not connected"}
          </span>
        </div>

        <div className="telegram-security-note">
          <ShieldCheck size={18} />
          <p>Only the Telegram account you link can access your tasks and projects. Task creation requires your confirmation.</p>
        </div>

        {status?.linked ? (
          <div className="telegram-connected-state">
            <p><CheckCircle2 size={17} /> Your Telegram account is linked.</p>
            <p className="muted">Open <a href="https://t.me/pershq_bot" target="_blank" rel="noreferrer">@pershq_bot</a> and send <code>/help</code> to see commands.</p>
            <button className="telegram-secondary-button" type="button" onClick={refreshStatus} disabled={busy}>
              <RefreshCw size={15} /> Refresh status
            </button>
            <button className="telegram-danger-button" type="button" onClick={disconnect} disabled={busy}>
              <Unlink size={15} /> Disconnect
            </button>
          </div>
        ) : (
          <div className="telegram-connect-actions">
            <button className="inbox-primary-button" type="button" onClick={generateLink} disabled={busy}>
              {busy ? "Generating…" : "Generate Telegram link"}
            </button>
            {telegramUrl && (
              <>
                <a className="telegram-open-link" href={telegramUrl} target="_blank" rel="noreferrer">
                  Open Telegram <ExternalLink size={15} />
                </a>
                <button className="telegram-secondary-button" type="button" onClick={() => refreshStatus().catch((err) => setError(err instanceof Error ? err.message : "Unable to refresh status."))} disabled={busy}>
                  <RefreshCw size={15} /> Check connection
                </button>
              </>
            )}
            <p className="muted">The one-time link expires in 10 minutes. After opening it, press Start in Telegram.</p>
          </div>
        )}

        {notice && <p className="telegram-notice">{notice}</p>}
        {error && <p className="telegram-error">{error}</p>}
      </section>

      <section className="content-card telegram-help-card">
        <h2>Available bot commands</h2>
        <div className="telegram-command-list">
          <p><code>/tasks</code><span>Show open tasks</span></p>
          <p><code>/today</code><span>Show tasks due today</span></p>
          <p><code>/projects</code><span>List your projects</span></p>
          <p><code>/help</code><span>Show bot help</span></p>
          <p><code>/unlink</code><span>Disconnect from Telegram</span></p>
        </div>
        <p className="muted">You can also send a task naturally, for example: “Finish mini project tomorrow at 6 PM.” The bot will show you a draft and ask before adding it.</p>
      </section>
    </div>
  );
}
