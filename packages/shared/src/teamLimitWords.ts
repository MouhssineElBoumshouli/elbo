// team-layer: one wording for usage limits on every AI: "68% left · resets Fri 9:00", and
// "checked 2 min ago". Google's and OpenAI's own pages show what is left and a reset day, so a
// person comparing them sees the same thing. Locale and time zone come in, so tests pin them.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export interface TeamTimeOptions {
  readonly locale?: string | undefined;
  readonly timeZone?: string | undefined;
}

const dayKey = (ms: number, options: TeamTimeOptions) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: options.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ms);

const clock = (ms: number, options: TeamTimeOptions) =>
  new Intl.DateTimeFormat(options.locale, {
    timeZone: options.timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(ms);

/**
 * "resets in 40 min" within the hour, "resets today 14:00", "resets tomorrow 9:00",
 * "resets Fri 9:00" within the week, then "resets Dec 18".
 */
export function teamResetPhrase(resetsAt: number, now: number, options: TeamTimeOptions = {}) {
  const ms = resetsAt - now;
  if (ms <= MINUTE) return "resets now";
  if (ms < HOUR) return `resets in ${Math.ceil(ms / MINUTE)} min`;
  const time = clock(resetsAt, options);
  if (dayKey(resetsAt, options) === dayKey(now, options)) return `resets today ${time}`;
  if (dayKey(resetsAt, options) === dayKey(now + DAY, options)) return `resets tomorrow ${time}`;
  if (ms < 6 * DAY) {
    const weekday = new Intl.DateTimeFormat(options.locale, {
      timeZone: options.timeZone,
      weekday: "short",
    }).format(resetsAt);
    return `resets ${weekday} ${time}`;
  }
  const date = new Intl.DateTimeFormat(options.locale, {
    timeZone: options.timeZone,
    month: "short",
    day: "numeric",
  }).format(resetsAt);
  return `resets ${date}`;
}

/** "68% left · resets Fri 9:00"; just "68% left" when no reset is known. */
export function teamLimitLine(
  remainingPercent: number,
  resetsAt: number | null,
  now: number,
  options: TeamTimeOptions = {},
) {
  const left = `${Math.round(remainingPercent)}% left`;
  return resetsAt === null || !Number.isFinite(resetsAt)
    ? left
    : `${left} · ${teamResetPhrase(resetsAt, now, options)}`;
}

/** "checked just now", "checked 2 min ago", "checked 3 h ago", "checked 2 days ago". */
export function teamCheckedAgo(checkedAt: number, now: number) {
  if (!Number.isFinite(checkedAt) || !Number.isFinite(now)) return "";
  const ms = Math.max(0, now - checkedAt);
  if (ms < MINUTE) return "checked just now";
  if (ms < HOUR) return `checked ${Math.floor(ms / MINUTE)} min ago`;
  if (ms < DAY) return `checked ${Math.floor(ms / HOUR)} h ago`;
  const days = Math.floor(ms / DAY);
  return `checked ${days} ${days === 1 ? "day" : "days"} ago`;
}
