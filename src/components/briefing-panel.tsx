"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCheck,
  FolderKanban,
  Inbox,
  MapPin,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import Themed from "@/components/themed";
import {
  parseBriefingText,
  type Briefing,
  type BriefingSource,
  type BriefingTask,
} from "@/lib/briefing/types";

const TZ = "Asia/Kolkata";

function formatStamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(date)
    .toLowerCase();
}

function shortDue(due: string) {
  return due.replace(/\s*IST$/, "");
}

function list<T>(value: T[] | undefined | null): T[] {
  return Array.isArray(value) ? value : [];
}

function TaskGroup({
  title,
  tone,
  tasks,
}: {
  title: string;
  tone: "overdue" | "today";
  tasks: BriefingTask[];
}) {
  if (!tasks.length) return null;
  return (
    <div className="btask-group" data-tone={tone}>
      <h4>
        {title} · {tasks.length}
      </h4>
      <ul>
        {tasks.map((task, index) => (
          <li className="btask" key={`${task.title}-${index}`}>
            <span className="pdot" data-p={task.priority ?? "low"} title={task.priority ?? "low"} />
            <div>
              <strong>{task.title}</strong>
              <span>{shortDue(task.due)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StructuredBriefing({ source, focus }: { source: BriefingSource; focus: string }) {
  const overdue = list(source.overdue);
  const dueToday = list(source.due_today);
  const events = list(source.calendar);
  const emails = list(source.emails);
  const projects = list(source.projects).filter((project) => project.open + project.done > 0);
  const counts = source.counts ?? {
    overdue: overdue.length,
    due_today: dueToday.length,
    open: overdue.length + dueToday.length,
    high_priority: 0,
  };
  const attention = counts.overdue + counts.due_today;

  const tallies = [
    { label: "Overdue", value: counts.overdue, tone: "rose" },
    { label: "Due today", value: counts.due_today, tone: "butter" },
    { label: "High priority", value: counts.high_priority, tone: "lavender" },
    { label: "Open in total", value: counts.open, tone: "sage" },
  ];

  return (
    <>
      <div className="briefing-summary">
        <div className="briefing-focus">
          <p className="briefing-focus-title">
            <Sparkles size={15} /> <Themed clean="Focus for today" pixel="Main quest" />
          </p>
          <p>
            {focus ||
              (attention === 0
                ? "Nothing is due today. A good day to get ahead on what's coming up."
                : `${attention} task${attention === 1 ? "" : "s"} need your attention today.`)}
          </p>
        </div>
        <dl className="briefing-tallies">
          {tallies.map((tally) => (
            <div key={tally.label} data-tone={tally.tone}>
              <dt>{tally.label}</dt>
              <dd>{tally.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="briefing-grid">
        <section className="bpanel bpanel-agenda">
          <div className="bpanel-head">
            <span className="bpanel-icon"><CalendarClock size={18} /></span>
            <h3>
              <Themed clean="Agenda" pixel="Schedule" />
            </h3>
            <span className="bpanel-count">
              {events.length ? `${events.length} event${events.length === 1 ? "" : "s"}` : ""}
            </span>
          </div>
          {events.length ? (
            <ul className="timeline">
              {events.map((event, index) => {
                const showEnd =
                  event.end_label &&
                  event.end_label !== event.start_label &&
                  event.start_label !== "All day";
                return (
                  <li key={`${event.title}-${index}`}>
                    <div className="timeline-time">
                      {event.start_label.toLowerCase()}
                      {showEnd ? <span>until {event.end_label.toLowerCase()}</span> : null}
                    </div>
                    <div className="timeline-body">
                      <strong>{event.title}</strong>
                      {event.location ? (
                        <span>
                          <MapPin size={12} /> {event.location}
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="bpanel-empty">{source.calendar_notice || "Your calendar is clear today."}</p>
          )}
          {events.length && source.calendar_notice ? (
            <p className="bpanel-note">{source.calendar_notice}</p>
          ) : null}
        </section>

        <section className="bpanel bpanel-tasks">
          <div className="bpanel-head">
            <span className="bpanel-icon"><CheckCheck size={18} /></span>
            <h3>
              <Themed clean="Tasks" pixel="Quests" />
            </h3>
          </div>
          {overdue.length || dueToday.length ? (
            <>
              <TaskGroup title="Overdue" tone="overdue" tasks={overdue} />
              <TaskGroup title="Due today" tone="today" tasks={dueToday} />
            </>
          ) : (
            <p className="bpanel-empty">No tasks due today. You&rsquo;re clear.</p>
          )}
        </section>

        <section className="bpanel bpanel-projects">
          <div className="bpanel-head">
            <span className="bpanel-icon"><FolderKanban size={18} /></span>
            <h3>
              <Themed clean="Projects" pixel="Builds" />
            </h3>
          </div>
          {projects.length ? (
            <ul>
              {projects.map((project) => {
                const total = project.open + project.done;
                const percent = Math.round((project.done / total) * 100);
                return (
                  <li className="bproject" key={project.name}>
                    <div className="bproject-top">
                      {project.name}
                      <span>
                        {project.done} of {total} done
                      </span>
                    </div>
                    <div
                      className="bar"
                      role="progressbar"
                      aria-valuenow={percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${project.name} progress`}
                    >
                      <i style={{ width: `${percent}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="bpanel-empty">No projects with tasks yet.</p>
          )}
        </section>

        <section className="bpanel bpanel-inbox">
          <div className="bpanel-head">
            <span className="bpanel-icon"><Inbox size={18} /></span>
            <h3>
              <Themed clean="Inbox" pixel="Mailbox" />
            </h3>
            <span className="bpanel-count">{emails.length ? `${emails.length} unread` : ""}</span>
          </div>
          {emails.length ? (
            <ul>
              {emails.map((mail, index) => (
                <li className="bmail" key={`${mail.subject}-${index}`}>
                  <span className="bmail-avatar" data-c={index % 4} aria-hidden="true">
                    {(mail.from || "?").trim().charAt(0).toUpperCase()}
                  </span>
                  <div className="bmail-main">
                    <div className="bmail-top">
                      <strong>{mail.from}</strong>
                      {mail.important ? <span className="bmail-flag">Important</span> : null}
                    </div>
                    <p className="bmail-subject">{mail.subject}</p>
                    {mail.summary ? <p className="bmail-summary">{mail.summary}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="bpanel-empty">No unread email worth your attention.</p>
          )}
        </section>
      </div>
    </>
  );
}

/** Older briefings have no structured data, so show their text as tidy sections. */
function TextBriefing({ content }: { content: string }) {
  const sections = parseBriefingText(content);
  const focus = sections.FOCUS?.join(" ") ?? "";
  const rest = (["TODAY", "CALENDAR", "PROJECTS", "INBOX"] as const).filter(
    (name) => sections[name]?.length
  );

  if (!focus && !rest.length) {
    return (
      <div className="briefing-grid">
        <section className="bpanel bpanel-text" style={{ gridColumn: "span 12" }}>
          <ul>
            {content
              .split("\n")
              .map((line) => line.trim())
              .filter(Boolean)
              .map((line, index) => (
                <li key={index}>{line}</li>
              ))}
          </ul>
        </section>
      </div>
    );
  }

  return (
    <>
      {focus ? (
        <div className="briefing-summary" style={{ gridTemplateColumns: "1fr" }}>
          <div className="briefing-focus">
            <p className="briefing-focus-title">
              <Sparkles size={15} /> <Themed clean="Focus for today" pixel="Main quest" />
            </p>
            <p>{focus}</p>
          </div>
        </div>
      ) : null}
      <div className="briefing-grid">
        {rest.map((name) => (
          <section className="bpanel bpanel-text" key={name}>
            <div className="bpanel-head">
              <h3>{name.charAt(0) + name.slice(1).toLowerCase()}</h3>
            </div>
            <ul>
              {sections[name]!.map((line, index) => (
                <li key={index}>{line}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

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
    load()
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load briefing."))
      .finally(() => setLoading(false));
  }, [load]);

  // Keep the lists current: reload when the tab regains focus and every few minutes.
  useEffect(() => {
    const reload = () => {
      if (document.visibilityState === "visible") load().catch(() => {});
    };
    document.addEventListener("visibilitychange", reload);
    const id = window.setInterval(reload, 3 * 60_000);
    return () => {
      document.removeEventListener("visibilitychange", reload);
      window.clearInterval(id);
    };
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
        briefing_date: new Date().toLocaleDateString("en-CA", { timeZone: TZ }),
        source_data: data.briefing.source_data ?? null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate briefing.");
    } finally {
      setRefreshing(false);
    }
  }

  const parsed = useMemo(() => (briefing ? parseBriefingText(briefing.content) : null), [briefing]);
  const structured =
    briefing?.source_data && typeof briefing.source_data === "object" && "counts" in briefing.source_data
      ? briefing.source_data
      : null;

  return (
    <div className="briefing">
      <div className="briefing-head">
        <h2>
          <Themed clean="Today’s briefing" pixel="Quest log" />
        </h2>
        {briefing ? (
          <div className="briefing-head-side">
            <span className="briefing-stamp">Summary from {formatStamp(briefing.generated_at)} · lists are live</span>
            <button type="button" className="briefing-refresh" onClick={refresh} disabled={refreshing}>
              <RefreshCw size={14} className={refreshing ? "spin" : ""} />
              {refreshing ? "Updating…" : "Refresh"}
            </button>
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="briefing-error" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <>
          <div className="skeleton" style={{ height: 150, borderRadius: 30 }} />
          <div className="briefing-grid">
            <div className="skeleton" style={{ height: 240, gridColumn: "span 7" }} />
            <div className="skeleton" style={{ height: 240, gridColumn: "span 5" }} />
          </div>
        </>
      ) : briefing ? (
        structured ? (
          <StructuredBriefing source={structured} focus={parsed?.FOCUS?.join(" ") ?? ""} />
        ) : (
          <TextBriefing content={briefing.content} />
        )
      ) : (
        <div className="briefing-empty">
          <span className="briefing-empty-icon">
            <Sparkles size={22} />
          </span>
          <div>
            <h3>Today&rsquo;s briefing isn&rsquo;t ready yet</h3>
            <p>It arrives automatically at 8:00 am IST. You can also generate it now.</p>
          </div>
          <button type="button" className="briefing-generate" onClick={refresh} disabled={refreshing}>
            <RefreshCw size={14} className={refreshing ? "spin" : ""} />
            {refreshing ? "Generating…" : "Generate now"}
          </button>
        </div>
      )}
    </div>
  );
}
