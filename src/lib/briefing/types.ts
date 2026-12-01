export type BriefingTask = {
  title: string;
  priority: string | null;
  due: string;
};

export type BriefingEvent = {
  title: string;
  start: string;
  end: string;
  location: string;
  start_label: string;
  end_label: string;
};

export type BriefingEmail = {
  subject: string;
  from: string;
  summary: string;
  important: boolean;
};

export type BriefingSource = {
  date?: string;
  counts?: { overdue: number; due_today: number; open: number; high_priority: number };
  overdue?: BriefingTask[];
  due_today?: BriefingTask[];
  high_priority?: BriefingTask[];
  projects?: Array<{ name: string; open: number; done: number }>;
  emails?: BriefingEmail[];
  calendar?: BriefingEvent[];
  calendar_notice?: string;
};

export type Briefing = {
  content: string;
  generated_at: string;
  briefing_date: string;
  source_data?: BriefingSource | null;
};

const SECTION_NAMES = ["TODAY", "CALENDAR", "PROJECTS", "INBOX", "FOCUS"] as const;
export type SectionName = (typeof SECTION_NAMES)[number];

function clean(line: string) {
  return line
    .replace(/\*\*/g, "")
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "")
    .trim();
}

/** Splits the Gemini plain-text briefing into its named sections. */
export function parseBriefingText(content: string): Partial<Record<SectionName, string[]>> {
  const result: Partial<Record<SectionName, string[]>> = {};
  let current: SectionName | null = null;
  const header = new RegExp(`^\\W*(${SECTION_NAMES.join("|")})\\W*?(?::\\s*(.*))?$`, "i");

  for (const raw of content.split("\n")) {
    const trimmed = raw.replace(/\*\*/g, "").trim();
    if (!trimmed) continue;
    const match = header.exec(trimmed);
    if (match) {
      current = match[1].toUpperCase() as SectionName;
      result[current] = result[current] ?? [];
      if (match[2]) result[current]!.push(clean(match[2]));
      continue;
    }
    if (current) result[current]!.push(clean(raw));
  }
  return result;
}
