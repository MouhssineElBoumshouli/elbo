/**
 * team-layer: what the agent saw when it used its own work like the person would, as the
 * `check_report` tool records it and a chat's card draws it.
 */
import * as Predicate from "effect/Predicate";

export const CHECK_REPORT_TOOL_NAME = "check_report";
export const CHECK_REPORT_LIMITS = { items: 8, what: 80, note: 200, picture: 1024 } as const;

export const CHECK_RESULTS = ["works", "broken", "not_checked"] as const;
export type CheckResult = (typeof CHECK_RESULTS)[number];

export interface CheckItem {
  readonly what: string;
  readonly result: CheckResult;
  readonly note?: string | undefined;
  /** Absolute path of the picture Elbo's browser saved. */
  readonly picture?: string | undefined;
}

export interface CheckReport {
  readonly items: ReadonlyArray<CheckItem>;
}

const text = (value: unknown, max: number) =>
  typeof value === "string" && value.trim() !== "" && value.length <= max ? value : undefined;

const isResult = (value: unknown): value is CheckResult =>
  CHECK_RESULTS.some((result) => result === value);

function readItem(value: unknown): CheckItem | undefined {
  if (!Predicate.isObject(value)) return undefined;
  const item = value as { readonly [key: string]: unknown };
  const what = text(item.what, CHECK_REPORT_LIMITS.what);
  if (what === undefined || !isResult(item.result)) return undefined;
  const note = text(item.note, CHECK_REPORT_LIMITS.note);
  const picture = text(item.picture, CHECK_REPORT_LIMITS.picture);
  return {
    what,
    result: item.result,
    ...(note === undefined ? {} : { note }),
    ...(picture === undefined ? {} : { picture }),
  };
}

/** All or nothing: a card that lost a "broken" line would read as good news. */
export function readCheckReport(value: unknown): CheckReport | undefined {
  if (!Predicate.isObject(value)) return undefined;
  const raw = (value as { readonly items?: unknown }).items;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > CHECK_REPORT_LIMITS.items) {
    return undefined;
  }
  const items = raw.map(readItem);
  return items.every((item) => item !== undefined) ? { items } : undefined;
}

/** The card's lines: agents often list the phone try among the items too, and it needs saying once. */
export function cardItems(
  items: ReadonlyArray<CheckItem>,
  phone: CheckItem,
): ReadonlyArray<CheckItem> {
  const name = ({ what }: CheckItem) => what.trim().toLowerCase();
  const said = items.some((item) => item.result === phone.result && name(item) === name(phone));
  return said ? items : [...items, phone];
}

/** What Elbo's browser knows about a picture it took; empty for one from before a restart. */
export interface PictureFacts {
  readonly takenAt?: number | undefined;
  readonly screenWidth?: number | undefined;
  readonly faults?: ReadonlyArray<string> | undefined;
  /** True once the agent was told to fix them: it may then leave one, and has to admit it. */
  readonly askedToFix?: boolean | undefined;
}

export interface LastChange {
  readonly file: string;
  readonly at: number;
}

const WIDEST_PHONE = 500;

/** Why the report cannot be shown yet, for the agent to fix; null when it can. */
export function checkReportProblem(
  { items, phone }: CheckReport & { readonly phone: CheckItem },
  factsOf: (picture: string) => PictureFacts | undefined,
  lastChange?: LastChange,
): string | null {
  const all = [...items, phone];
  const admitsFault = all.some(({ result }) => result === "broken");
  for (const { what, result, picture } of all) {
    const facts = picture === undefined ? undefined : factsOf(picture);
    if (picture !== undefined && facts === undefined) {
      return `The picture for "${what}" was not taken by Elbo's browser. Pass a file name: a picture from try_page, or the screenshotPath of preview_snapshot with save=true.`;
    }
    if (result === "works" && facts === undefined) {
      return `"${what}" says it works but has no picture. Try it with try_page and pass its picture, or report it as not_checked.`;
    }
    if (result === "works" && lastChange && facts?.takenAt && lastChange.at > facts.takenAt) {
      return `${lastChange.file} changed after the picture for "${what}". Run try_page again and use its new pictures.`;
    }
    if (facts?.faults?.length && !(facts.askedToFix && admitsFault)) {
      return `The picture for "${what}" shows a fault: ${facts.faults.join(" ")} Someone using what you were asked for would run into it, so fix it and take a new picture. Only when it has nothing to do with the request, add it as its own "broken" line.`;
    }
  }
  const phoneWidth = phone.picture === undefined ? undefined : factsOf(phone.picture)?.screenWidth;
  if (phoneWidth !== undefined && phoneWidth > WIDEST_PHONE) {
    return `The picture for "${phone.what}" is ${phoneWidth} wide, not a phone. Pass the phone picture from try_page, or report it as not_checked.`;
  }
  return null;
}
