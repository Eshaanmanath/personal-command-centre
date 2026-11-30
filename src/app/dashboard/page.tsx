import { createClient } from "@/lib/supabase/server";
import OverviewClockWeather from "@/components/overview-clock-weather";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import {
  CheckSquare,
  CalendarDays,
  Mail,
  Clock3,
} from "lucide-react";

function getIndiaDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
  };
}

function getGreeting(date: Date) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hourCycle: "h23",
    })
      .format(date)
  );

  if (hour < 12) return "Good morning.";
  if (hour < 17) return "Good afternoon.";
  return "Good evening.";
}

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const now = new Date();
  const dateParts = getIndiaDateParts(now);

  const todayStart = new Date(
    `${dateParts.year}-${dateParts.month}-${dateParts.day}T00:00:00+05:30`
  );

  const tomorrowStart = new Date(
    todayStart.getTime() + 24 * 60 * 60 * 1000
  );

  const { data: tasks, error } = await supabase
    .from("tasks")
    .select("id, status, due_at")
    .eq("user_id", user.id)
    .neq("status", "cancelled");

  if (error) {
    throw new Error("Unable to load dashboard task statistics.");
  }

  const taskList = tasks ?? [];

  let gmailConnection: { google_email: string; last_synced_at: string | null } | null = null;
  let unreadEmailCount: number | null = null;

  // Gmail is optional until its server credentials and database migration are set up.
  if (isAdminConfigured()) {
    const admin = createAdminClient();
    const { data, error: gmailConnectionError } = await admin
      .from("gmail_connections")
      .select("google_email, last_synced_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (gmailConnectionError) {
      throw new Error("Unable to load Gmail connection status. Check the Gmail database migration.");
    }
    gmailConnection = data;

    if (gmailConnection) {
      const { count, error: unreadError } = await admin
        .from("gmail_messages")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_unread", true);

      if (unreadError) {
        throw new Error("Unable to load unread email statistics.");
      }
      unreadEmailCount = count ?? 0;
    }
  }

  const openTasks = taskList.filter(
    (task) => task.status === "todo" || task.status === "in_progress"
  ).length;

  const dueToday = taskList.filter((task) => {
    if (!task.due_at || task.status === "done") return false;

    const due = new Date(task.due_at);

    return due >= todayStart && due < tomorrowStart;
  }).length;

  const upcoming = taskList.filter((task) => {
    if (!task.due_at || task.status === "done") return false;

    return new Date(task.due_at) >= tomorrowStart;
  }).length;

  const dateLabel = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "long",
  }).format(now);

  const stats = [
    {
      label: "Open tasks",
      value: openTasks,
      note: "Tasks to complete",
      icon: CheckSquare,
    },
    {
      label: "Due today",
      value: dueToday,
      note: "Today's deadlines",
      icon: Clock3,
    },
    {
      label: "Upcoming",
      value: upcoming,
      note: "Future deadlines",
      icon: CalendarDays,
    },
    {
      label: "Unread emails",
      value: unreadEmailCount === null ? "—" : unreadEmailCount,
      note: gmailConnection?.google_email ?? "Connect Gmail to track unread",
      icon: Mail,
    },
  ];

  return (
    <div className="dashboard-page">
      <section className="page-heading">
        <div>
          <p className="eyebrow">YOUR OVERVIEW</p>
          <h1>{getGreeting(now)}</h1>
          <p className="muted">
            A clear view of what matters today.
          </p>
        </div>

        <div className="date-chip">{dateLabel}</div>
      </section>

      <OverviewClockWeather />

      <section className="stats-grid">
        {stats.map(({ label, value, note, icon: Icon }) => (
          <article className="stat-card" key={label}>
            <div className="stat-card-top">
              <span>{label}</span>
              <Icon size={18} />
            </div>

            <strong className="stat-value">{value}</strong>
            <span className="stat-note">{note}</span>
          </article>
        ))}
      </section>

      <section className="briefing-card">
        <div className="section-heading">
          <div>
            <p className="eyebrow">DAILY BRIEFING</p>
            <h2>Your day, at a glance</h2>
          </div>

          <span className="briefing-tag">AI · Gemini</span>
        </div>

        <div className="briefing-placeholder">
          <div className="briefing-icon">
            <Clock3 size={20} />
          </div>

          <div>
            <strong>Your briefing will appear here</strong>
            <p>
              Your daily AI briefing is scheduled for 8:00 AM IST.
              It will summarize tasks, deadlines, and synced email.
            </p>
          </div>
        </div>
      </section>

      <section className="bottom-grid">
        <article className="content-card">
          <div className="section-heading">
            <h2>Today’s tasks</h2>
            <span className="muted">{openTasks} open</span>
          </div>

          <p className="empty-state">
            Your task list is connected. Open the Tasks section to manage
            your tasks.
          </p>
        </article>

        <article className="content-card">
          <div className="section-heading">
            <h2>Upcoming</h2>
            <span className="muted">{upcoming} scheduled</span>
          </div>

          <p className="empty-state">
            {upcoming === 0
              ? "No future deadlines scheduled."
              : `You have ${upcoming} task${upcoming === 1 ? "" : "s"} with future deadlines.`}
          </p>
        </article>
      </section>
    </div>
  );
}