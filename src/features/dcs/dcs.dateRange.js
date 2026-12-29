// Date range for the DC list. Days are India days (Asia/Kolkata), whatever the
// computer's own time zone, and a range always has both ends.
//
// The server filters on createdAt and reads a plain "YYYY-MM-DD" as a UTC day
// (05:30 to 05:30 IST), so the range is sent as full IST timestamps instead:
// the start of the first day and the last millisecond of the last day.

const IST_TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET = "+05:30";

const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: IST_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today in India as "YYYY-MM-DD". */
export function todayIst(now = new Date()) {
  return dayFormatter.format(now);
}

/** "YYYY-MM-DD" moved by a number of days (calendar arithmetic, no time zone involved). */
export function addDays(day, days) {
  const [year, month, date] = day.split("-").map(Number);
  const moved = new Date(Date.UTC(year, month - 1, date + days));
  return moved.toISOString().slice(0, 10);
}

export const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "");

/** What the DC page starts with on every visit: one day, today, 00:00 to 23:59:59.999 IST. */
export function defaultDateRange() {
  const today = todayIst();
  return { from: today, to: today };
}

/**
 * Keeps a range valid: both days set, no day after today, and from on or before to.
 * An emptied or invalid day falls back to its previous value.
 */
export function normalizeRange(next, previous, today = todayIst()) {
  let from = isDay(next.from) ? next.from : previous.from;
  let to = isDay(next.to) ? next.to : previous.to;
  if (from > today) from = today;
  if (to > today) to = today;
  if (from > to) {
    // Keep the day the user just changed and move the other one to meet it.
    if (next.from !== previous.from) to = from;
    else from = to;
  }
  return { from, to };
}

/** The query the DC list API gets for a range. */
export function rangeToQuery({ from, to }) {
  return {
    startDate: `${from}T00:00:00.000${IST_OFFSET}`,
    endDate: `${to}T23:59:59.999${IST_OFFSET}`,
  };
}

const shortDay = (day) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const longDay = (day) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );

/** The range as words that fit in a sentence: "today", "on 26 Dec 2026", "between 20 Dec and 26 Dec 2026". */
export function rangePhrase({ from, to }, today = todayIst()) {
  if (from === to && from === today) return "today";
  if (from === to && from === addDays(today, -1)) return "yesterday";
  if (from === to) return `on ${longDay(from)}`;
  return `between ${from.slice(0, 4) === to.slice(0, 4) ? shortDay(from) : longDay(from)} and ${longDay(to)}`;
}
