import { createClient } from "@/lib/supabase/server";
import OverviewClockWeather from "@/components/overview-clock-weather";
import HeroGreeting from "@/components/hero-greeting";
import { getGreeting } from "@/lib/greeting";
import BriefingPanel from "@/components/briefing-panel";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import Link from "next/link";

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

  const stats = [
    { label: "Open tasks", value: openTasks, note: "Still to do", tone: "rose", href: "/dashboard/tasks" },
    { label: "Due today", value: dueToday, note: "Deadlines today", tone: "butter", href: "/dashboard/tasks" },
    { label: "Upcoming", value: upcoming, note: "Future deadlines", tone: "lavender", href: "/dashboard/calendar" },
    {
      label: "Unread emails",
      value: unreadEmailCount === null ? "—" : unreadEmailCount,
      note: gmailConnection?.google_email ?? "Connect Gmail to track unread",
      tone: "sage",
      href: "/dashboard/inbox",
    },
  ];

  return (
    <div className="dashboard-page">
      <section className="home-hero">
        <HeroGreeting initial={getGreeting(now)} />
        <OverviewClockWeather />
      </section>

      <nav className="pulse" aria-label="Task and inbox summary">
        {stats.map(({ label, value, note, tone, href }) => (
          <Link className="pulse-item" data-tone={tone} href={href} key={label}>
            <span className="pulse-label">{label}</span>
            <strong className="pulse-value">{value}</strong>
            <span className="pulse-note">{note}</span>
          </Link>
        ))}
      </nav>

      <BriefingPanel />
    </div>
  );
}
