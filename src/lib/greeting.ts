const TZ = "Asia/Kolkata";

/** Greeting for the current India time. 10 pm to 5 am gets the night line. */
export function getGreeting(date: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ,
      hour: "2-digit",
      hourCycle: "h23",
    }).format(date)
  );

  if (hour >= 22 || hour < 5) return "Still up?";
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}
