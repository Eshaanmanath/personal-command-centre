"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";

type Briefing = { content: string; generated_at: string; briefing_date: string };

export default function BriefingPanel() {
  const [briefing, setBriefing] = useState<Briefing | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    const response = await fetch("/api/briefing/today", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not load briefing.");
    setBriefing(data.briefing ?? null);
  }, []);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load briefing."))
      .finally(() => setLoading(false));
  }, [load]);

  async function refresh() {
    setRefreshing(true);
    setError("");
    try {
      const response = await fetch("/api/briefing/generate", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not generate briefing.");
      setBriefing({
        content: data.briefing.content,
        generated_at: data.briefing.generated_at,
        briefing_date: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate briefing.");
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="briefing-body">
      <div className="briefing-actions">
        <span className="briefing-tag"><Sparkles size={14} /> Gemini · 8 AM IST</span>
        <button type="button" className="briefing-refresh" onClick={refresh} disabled={refreshing}>
          <RefreshCw size={14} className={refreshing ? "spin" : ""} />
          {refreshing ? "Generating…" : "Refresh briefing"}
        </button>
      </div>
      {loading ? (
        <div className="briefing-placeholder"><div className="briefing-icon"><RefreshCw size={20} /></div><div><strong>Loading today's briefing…</strong><p>Checking your saved daily summary.</p></div></div>
      ) : briefing ? (
        <div className="briefing-content">
          <p className="briefing-generated">Generated {new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }).format(new Date(briefing.generated_at))} IST · {briefing.briefing_date}</p>
          <div className="briefing-text">{briefing.content}</div>
        </div>
      ) : (
        <div className="briefing-placeholder"><div className="briefing-icon"><Sparkles size={20} /></div><div><strong>Your briefing hasn't been generated yet</strong><p>The scheduled briefing runs at 8:00 AM IST. You can generate today's one now.</p></div></div>
      )}
      {error && <p className="telegram-error">{error}</p>}
    </div>
  );
}
