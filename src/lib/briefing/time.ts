export function getIndiaDayRange(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const day = `${get("year")}-${get("month")}-${get("day")}`;
  const start = new Date(`${day}T00:00:00+05:30`);
  return {
    day,
    start: start.toISOString(),
    end: new Date(start.getTime() + 24 * 60 * 60 * 1000).toISOString(),
  };
}

export function getIndiaTomorrowDate(now = new Date()) {
  const range = getIndiaDayRange(now);
  const tomorrow = new Date(new Date(range.start).getTime() + 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(tomorrow);
}

export function getTomorrowDueAt(time: string | null, now = new Date()) {
  const date = getIndiaTomorrowDate(now);
  const clock = time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : "23:59";
  return new Date(`${date}T${clock}:00+05:30`).toISOString();
}

export function getIndiaClock(value: string | null) {
  if (!value) return "23:59";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "23:59";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function getDueAtForIndiaDate(date: string, time: string | null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Invalid target date.");
  const clock = time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : "23:59";
  const value = new Date(`${date}T${clock}:00+05:30`);
  if (Number.isNaN(value.getTime())) throw new Error("Invalid target date/time.");
  return value.toISOString();
}
