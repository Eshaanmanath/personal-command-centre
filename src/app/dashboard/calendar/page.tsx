import { CalendarDays, ExternalLink } from "lucide-react";

export const dynamic = "force-dynamic";

export default function CalendarPage() {
  const embedUrl = process.env.GOOGLE_CALENDAR_EMBED_URL?.trim();
  const validEmbed = embedUrl && /^https:\/\/calendar\.google\.com\/calendar\/embed\?/.test(embedUrl);

  return (
    <div className="dashboard-page">
      <section className="page-heading">
        <div>
          <p className="eyebrow">SCHEDULE</p>
          <h1>Calendar</h1>
          <p className="muted">Your Google Calendar, inside your Command Centre.</p>
        </div>
        <a className="calendar-open-link" href="https://calendar.google.com/calendar/u/0/r" target="_blank" rel="noreferrer">
          Open Google Calendar <ExternalLink size={15} />
        </a>
      </section>
      <section className="content-card calendar-embed-card">
        {validEmbed ? (
          <iframe
            src={embedUrl}
            title="Google Calendar"
            className="google-calendar-frame"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <div className="calendar-setup-empty">
            <CalendarDays size={28} />
            <h2>Connect your calendar view</h2>
            <p>Add your Google Calendar embed URL to <code>GOOGLE_CALENDAR_EMBED_URL</code> in your server environment.</p>
            <p>In Google Calendar, open Settings → your calendar → Integrate calendar → copy the private embed URL. Keep the calendar private; don't enable public access just for this dashboard.</p>
          </div>
        )}
      </section>
    </div>
  );
}
