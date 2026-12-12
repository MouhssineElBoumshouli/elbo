// team-layer: Elbo's anonymous problem reports (team/FINISH_LINE.md). Opt-in, to Elbo's own
// PostHog project, and only what says where people get stuck: never messages, code, file or folder
// names, emails, account, repo or team names. Everything sent passes `scrubReport` first.

export const ELBO_POSTHOG_HOST = "https://eu.i.posthog.com";

/** The only events Elbo sends; upstream's usage events are dropped. */
const PROBLEM_REPORT_EVENTS = [
  "elbo.setup_checked",
  "elbo.setup_step_failed",
  "elbo.first_chat",
] as const;
export type ProblemReportEvent = (typeof PROBLEM_REPORT_EVENTS)[number];

export const isProblemReportEvent = (event: string): event is ProblemReportEvent =>
  (PROBLEM_REPORT_EVENTS as ReadonlyArray<string>).includes(event);

export type ProblemReportsChoice = "unset" | "on" | "off";

/** Sent only with a build key and a "yes"; a build without a key never sends. */
export const problemReportsActive = (input: {
  readonly key: string;
  readonly choice: ProblemReportsChoice;
}) => input.key.trim() !== "" && input.choice === "on";

/** Every field a report may hold; anything else is dropped, whatever its value. */
const ALLOWED_KEYS = new Set([
  "installId",
  "appVersion",
  "channel",
  "windowsVersion",
  "step",
  "errorKind",
  "ai",
  "agents",
  "claude",
  "codex",
  "antigravity",
  "installed",
  "signedIn",
  "succeeded",
  "crashKind",
  "stack",
]);

const MAX_TEXT = 2_000;

/** Removes file paths, URLs, credentials and emails from free text, such as a crash's stack. */
export function scrubText(text: string): string {
  return text
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/giu, "Bearer <token>")
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/gu, "<token>")
    .replace(
      /\b(?:sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{20,}|AIza[A-Za-z0-9_-]{20,})\b/gu,
      "<token>",
    )
    .replace(/\b(?:https?|ssh|git|file):\/\/\S+/giu, "<url>")
    .replace(/\b[A-Za-z0-9._-]+@[A-Za-z0-9.-]+:[^\s"'<>|]+/gu, "<url>")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu, "<email>")
    .replace(/\\\\[^\r\n"'<>|:*?]+/gu, "<path>")
    .replace(
      /\b[A-Za-z]:[\\/][^\r\n"'<>|:*?]+(?:(?:\.[A-Za-z0-9_-]+)|(?=[\r\n"'<>|:*?]|$))/gu,
      "<path>",
    )
    .replace(/\b[A-Za-z]:[\\/][^\s"'<>|:]*/gu, "<path>")
    .replace(
      /(^|[\s("'=:])(?:~\/|\/(?:Users|home|var|tmp|mnt|opt|etc|srv|root|Applications)\/)[^\r\n"'<>)]+/gu,
      "$1<path>",
    )
    .replace(/(^|[\s("'=:])~?\/[^\s"'<>)]*/gu, "$1<path>")
    .slice(0, MAX_TEXT);
}

/** A report as it may leave the computer: allowed keys only, every string scrubbed. */
export function scrubReport(value: unknown): unknown {
  if (typeof value === "string") return scrubText(value);
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.map(scrubReport);
  if (typeof value === "object" && value !== undefined) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => ALLOWED_KEYS.has(key))
        .map(([key, entry]) => [key, scrubReport(entry)]),
    );
  }
  return null;
}

/** The person's answer as settings.json holds it; "unset" when missing or unreadable. */
export function problemReportsChoiceFromSettings(text: string): ProblemReportsChoice {
  try {
    const value = (JSON.parse(text) as { elboProblemReports?: unknown }).elboProblemReports;
    return value === "on" || value === "off" ? value : "unset";
  } catch {
    return "unset";
  }
}

interface ProviderLike {
  readonly driver: string;
  readonly installed: boolean;
  readonly status: string;
  readonly auth: { readonly status: string };
  readonly message?: string | undefined;
}

const REPORTED_AIS = { claudeAgent: "claude", codex: "codex", antigravity: "antigravity" } as const;
type ReportedAi = (typeof REPORTED_AIS)[keyof typeof REPORTED_AIS];

const reportedAi = (driver: string): ReportedAi | undefined =>
  Object.hasOwn(REPORTED_AIS, driver)
    ? REPORTED_AIS[driver as keyof typeof REPORTED_AIS]
    : undefined;

/** The AI's report name; any other provider is "other". */
export const problemReportAi = (driver: string): ReportedAi | "other" =>
  reportedAi(driver) ?? "other";

/** Which of the three AIs are installed and signed in: yes or no, nothing else. */
export function setupSummary(providers: ReadonlyArray<ProviderLike>) {
  const summary: Record<ReportedAi, { installed: boolean; signedIn: boolean }> = {
    claude: { installed: false, signedIn: false },
    codex: { installed: false, signedIn: false },
    antigravity: { installed: false, signedIn: false },
  };
  for (const provider of providers) {
    const ai = reportedAi(provider.driver);
    if (ai === undefined) continue;
    summary[ai] = {
      installed: summary[ai].installed || provider.installed,
      signedIn: summary[ai].signedIn || provider.auth.status === "authenticated",
    };
  }
  return summary;
}

/** Installed AIs that still cannot start, with the kind of error only (never its text). */
export function setupFailures(
  providers: ReadonlyArray<ProviderLike>,
  kindOf: (message: string) => string,
) {
  return providers.flatMap((provider) => {
    const ai = reportedAi(provider.driver);
    if (ai === undefined || !provider.installed || provider.status !== "error") return [];
    if (provider.auth.status === "unauthenticated") return [];
    return [{ step: "start", ai, errorKind: kindOf(provider.message ?? "") }];
  });
}
