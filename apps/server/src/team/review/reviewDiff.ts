export interface Change {
  path: string;
  line: number;
  base: number;
  added: boolean;
  text: string;
  symbol: string | undefined;
  contract: string | undefined;
}

const symbolOf = (text: string) =>
  text.match(/\b(?:function|def|fn|class|interface|type|func(?:\s+\([^)]*\))?)\s+(\w+)/)?.[1] ??
  text.match(/\bconst\s+(\w+)\s*=.*=>/)?.[1];
const exported = (text: string) =>
  text.match(
    /^\s*(?:export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:function|class|type|interface|const|enum)|pub\s+(?:fn|struct|enum|trait)|func(?=\s+[A-Z]))\s+(\w+)/,
  )?.[1];

export function parseDiff(raw: string, budget = 12000) {
  const changes: Change[] = [];
  const files = new Set<string>();
  let path = "",
    replacement: number | undefined,
    old = 0,
    next = 0,
    active = false,
    symbol: string | undefined,
    iface: string | undefined;
  for (const row of raw.split("\n")) {
    if (row.startsWith("diff --git ")) {
      path = row.slice(row.lastIndexOf(" b/") + 3);
      files.add(path);
      active = false;
      continue;
    }
    if (!active && row.startsWith("+++ b/")) {
      path = row.slice(6).split("\t")[0] ?? path;
      files.add(path);
      continue;
    }
    const h = row.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,\d+)? @@(.*)/);
    if (h) {
      old = Number(h[1]) + (h[2] === "0" ? 1 : 0);
      replacement = undefined;
      next = Number(h[3]);
      active = true;
      symbol = symbolOf(h[4] ?? "");
      iface = h[4]?.includes("interface ") ? exported(h[4]) : undefined;
      continue;
    }
    if (!active || !/^[-+ ]/.test(row)) continue;
    const text = row.slice(1),
      added = row.startsWith("+");
    if (row.startsWith("-")) replacement ??= old;
    if (row.startsWith(" ")) replacement = undefined;
    symbol = symbolOf(text) ?? symbol;
    if (/export interface /.test(text)) iface = exported(text);
    if (!row.startsWith(" "))
      changes.push({
        path,
        line: Math.max(1, added ? next : old),
        base: added ? (replacement ?? old) : old,
        added,
        text,
        symbol,
        contract: exported(text) ?? iface,
      });
    if (/^\s*}/.test(text)) iface = undefined;
    if (!added) old++;
    if (!row.startsWith("-")) next++;
  }
  const signatures = new Map<string, Set<boolean>>();
  function key(c: Change) {
    return JSON.stringify([c.path, c.contract, c.text.split(/\s*\)\s*\{/)[0]?.trim()]);
  }
  for (const c of changes)
    if (c.contract) {
      const k = key(c);
      const sides = signatures.get(k) ?? new Set<boolean>();
      sides.add(c.added);
      signatures.set(k, sides);
    }
  for (const c of changes)
    if (c.contract && signatures.get(key(c))?.size === 2) c.contract = undefined;
  const snippet = raw.slice(0, Math.max(0, budget));
  return { files, changes, snippet, truncated: snippet.length < raw.length };
}
export type Diff = ReturnType<typeof parseDiff>;
