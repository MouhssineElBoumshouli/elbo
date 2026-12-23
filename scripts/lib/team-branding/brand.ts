// team-layer: Elbo's name in shipped text. Upstream source keeps "T3 Code"; every build rewrites
// it with these rules (plugin.ts), so renames never edit an upstream file or conflict on a sync.

/** Ordered: longer phrases first, so "a T3 Code" becomes "an Elbo", not "a Elbo". */
export const BRAND_RULES: ReadonlyArray<readonly [string, string]> = [
  ["A T3 Code", "An Elbo"],
  ["a T3 Code", "an Elbo"],
  ["A T3 Connect", "An Elbo Connect"],
  ["a T3 Connect", "an Elbo Connect"],
  ["T3 Code", "Elbo"],
  ["T3 Connect", "Elbo Connect"],
  ["T3's browser", "the built-in browser"],
  ["T3 home folder", "data folder"],
  ["T3 home", "data folder"],
  ["pingdotgg/t3code", "MouhssineElBoumshouli/elbo"],
  ["`npx t3 ", "`elbo "],
  ["`t3 ", "`elbo "],
  // The CLI named in prose. Source spells a backtick inside a template as \`.
  ["`t3`", "`elbo`"],
  ["\\`t3\\`", "\\`elbo\\`"],
  ["or t3 pair", "or elbo pair"],
  ["restart t3 with", "restart elbo with"],
  ["Stop t3 on", "Stop elbo on"],
  ["installed t3 command", "installed elbo command"],
  ["add t3 to PATH", "add elbo to PATH"],
  ["Another t3 at", "Another elbo at"],
  ['command="t3 ', 'command="elbo '],
];

/** Text that must ship as written in one file: sent to a provider, or naming T3's own things. */
export interface BrandKeep {
  readonly file: string;
  readonly text: string;
  readonly reason: string;
}

export const BRAND_KEEP: ReadonlyArray<BrandKeep> = [
  {
    file: "packages/shared/src/teamIdentity.ts",
    text: '"T3 Code (Alpha)", "T3 Code (Dev)"',
    reason: "T3 Code's folders, so ours never match",
  },
  {
    file: "apps/desktop/src/app/DesktopUserData.ts",
    text: '"T3 Code (',
    reason: "upstream's legacy profile folders",
  },
  {
    file: "apps/desktop/src/app/DesktopLegacyLocalStorage.ts",
    text: '"T3 Code (Alpha)"',
    reason: "upstream's legacy profile folder",
  },
  {
    file: "apps/desktop/src/app/DesktopCliShim.ts",
    text: "Written by T3 Code",
    reason: "marker that finds shims already on disk",
  },
  {
    file: "apps/server/src/team/cliIdentity.ts",
    text: '"T3 Code"',
    reason: "rewrites upstream's CLI help to Elbo",
  },
  {
    file: "apps/server/src/team/cliIdentity.ts",
    text: '"a T3 Code"',
    reason: "rewrites upstream's CLI help to Elbo",
  },
  {
    file: "apps/server/src/triage/triagePrompt.ts",
    text: "T3 Code",
    reason: "triage is off in Elbo; its prompt is upstream's, agent-facing",
  },
  {
    file: "apps/server/src/triage/triagePrompt.ts",
    text: "T3 Connect tunnel log",
    reason: "triage is off in Elbo; its prompt is upstream's, agent-facing",
  },
  {
    file: "apps/server/src/provider/CodexProvider.ts",
    text: 'CODEX_CLIENT_NAME = "T3 Code"',
    reason: "Codex sends it to OpenAI as the originator",
  },
  {
    file: "apps/server/src/provider/CodexChatGptAuth.ts",
    text: 'agent_name_hint: "T3 Code"',
    reason: "sent to OpenAI's ChatGPT sign-in",
  },
  {
    file: "apps/server/src/provider/acp/AntigravityAcpSupport.ts",
    text: 'title: "T3 Code"',
    reason: "client identity sent to Antigravity",
  },
  {
    file: "packages/provider-muse/src/server/sdk.ts",
    text: 'title: "T3 Code"',
    reason: "client identity sent to Muse",
  },
  {
    file: "packages/source-control-github/src/shared/definition.ts",
    text: '"T3 Code for GitHub"',
    reason: "the registered GitHub app's name",
  },
  {
    file: "packages/provider-core/src/server/textGenerationPrompts.ts",
    text: "T3 Code thread",
    reason: "title prompts; the model never repeats it",
  },
  {
    file: "packages/contracts/src/t3ProjectFile.ts",
    text: "T3 Code",
    reason: "t3.json is T3 Code's file format",
  },
  {
    file: "packages/contracts/src/relay.ts",
    text: '"T3 Code Relay API"',
    reason: "T3 Connect's API; cloud is off in Elbo",
  },
  {
    file: "apps/server/src/cli/feedback.ts",
    text: "Send feedback about T3 Code to the T3 team",
    reason: "agent feedback goes to the T3 team; hidden in Elbo, which sends no usage data",
  },
  {
    file: "apps/server/src/feedback/FeedbackReport.ts",
    text: "Turn it on in T3 Code",
    reason: "agent feedback goes to the T3 team; hidden in Elbo, which sends no usage data",
  },
  {
    file: "apps/web/src/components/settings/LabsSettingsPanel.tsx",
    text: "a short report about T3 Code",
    reason: "agent feedback goes to the T3 team; hidden in Elbo, which sends no usage data",
  },
  {
    file: "apps/web/src/components/settings/LabsSettingsPanel.tsx",
    text: "report T3 Code problems",
    reason: "agent feedback goes to the T3 team; hidden in Elbo, which sends no usage data",
  },
];

export function keepTextsFor(file: string): ReadonlyArray<string> {
  return BRAND_KEEP.filter((entry) => entry.file === file).map((entry) => entry.text);
}

const HELD = /\u0000(\d+)\u0000/g;

export function brandText(text: string, keep: ReadonlyArray<string> = []): string {
  const held: string[] = [];
  let out = text;
  for (const kept of keep) {
    if (!out.includes(kept)) continue;
    out = out.split(kept).join(`\u0000${held.length}\u0000`);
    held.push(kept);
  }
  for (const [from, to] of BRAND_RULES) {
    if (out.includes(from)) out = out.split(from).join(to);
  }
  return held.length === 0 ? out : out.replace(HELD, (_, index: string) => held[Number(index)]!);
}

/** A catalog source entry: an ICU string, or GT's JSX form (strings, objects, arrays). */
export type CatalogEntry = string | number | boolean | null | CatalogEntry[] | CatalogObject;
interface CatalogObject {
  readonly [key: string]: CatalogEntry;
}

/** Brands only the text of a JSX entry; its tag and variable keys stay as GT wrote them. */
export function brandEntry(entry: CatalogEntry): CatalogEntry {
  if (typeof entry === "string") return brandText(entry);
  if (Array.isArray(entry)) return entry.map(brandEntry);
  if (entry === null || typeof entry !== "object") return entry;
  return Object.fromEntries(
    Object.entries(entry).map(([key, value]) => [key, key === "c" ? brandEntry(value) : value]),
  );
}

/** GT's hash of an entry in one of its data formats. */
export type HashEntry = (entry: CatalogEntry, dataFormat: string) => string;

// GT keys an entry by its English and its data format, and the catalog does not store the format,
// so it is found by matching the key. Entries with a context match none and are not rekeyed.
const DATA_FORMATS = ["MESSAGE_TREE", "JSX", "ICU"];

export function entryFormat(key: string, source: CatalogEntry, hash: HashEntry) {
  return DATA_FORMATS.find((format) => hash(source, format) === key);
}

/**
 * Catalog keys hash the English text, and the build changed that text, so each branded string
 * moves to the hash of its branded English, with its translation branded too.
 */
export function rekeyCatalog(
  english: Readonly<Record<string, CatalogEntry>>,
  catalog: Readonly<Record<string, CatalogEntry>>,
  hash: HashEntry,
): Record<string, CatalogEntry> {
  const out: Record<string, CatalogEntry> = { ...catalog };
  for (const [key, source] of Object.entries(english)) {
    const translated = catalog[key];
    if (translated === undefined) continue;
    const branded = brandEntry(source);
    if (JSON.stringify(branded) === JSON.stringify(source)) continue;
    const format = entryFormat(key, source, hash);
    if (format === undefined) continue;
    delete out[key];
    out[hash(branded, format)] = brandEntry(translated);
  }
  return out;
}
