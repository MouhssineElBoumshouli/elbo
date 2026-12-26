// oxlint-disable effecttsgo/node-builtin-import -- a plain test that reads tracked files.
// team-layer: shipped text says Elbo, never "T3 Code", "T3 Connect" or "T3 home". Upstream source
// keeps T3's names and every build brands them (lib/team-branding/); this checks the branded text, so
// a name the rules miss fails here. Fix it with a rule in brand.ts, or, only when the text must
// ship as written, a BRAND_KEEP entry with the reason.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import { describe, expect, it } from "vite-plus/test";

import { BRAND_KEEP, brandText, keepTextsFor } from "./lib/team-branding/brand.ts";

const ROOT = NodePath.resolve(import.meta.dirname, "..");
const SCOPES = ["apps/desktop/src", "apps/web/src", "apps/server/src", "packages"];
const T3_NAMES = /T3 Code|T3 Connect|T3 home/;
// Links to upstream's repo send people to T3 Code's guides, tracker and releases.
const UPSTREAM_LINK = /pingdotgg\/t3code/;
const SKIP_PATH =
  /(\.test\.|\.testkit\.|\/test\/|\/testkit\/|fixture|\/__fixtures__\/|^packages\/provider-testing\/)/;

// README is not built, so nothing brands it; it names T3 Code only as the fork's origin.
const README_ALLOWED = [
  "T3 Code",
  "unofficial fork based on the [T3 Code](https://github.com/pingdotgg/t3code)",
];

// Every build that ships text runs the plugin. Without it the branded text below is a fiction.
const BUILDS: ReadonlyArray<{ file: string; call: string }> = [
  { file: "apps/web/vite.config.ts", call: "teamBranding(), // team-layer" },
  { file: "apps/server/vite.config.ts", call: "teamBranding(), // team-layer" },
  { file: "apps/desktop/vite.config.ts", call: "pack: withTeamBranding([" },
];

const stripComment = (line: string): string => {
  const trimmed = line.trimStart();
  if (/^(\/\/|\*|\/\*|\{\/\*)/.test(trimmed)) return "";
  const inline = line.search(/(^|[^:"'`])\/\/\s|\{\/\*/);
  return inline === -1 ? line : line.slice(0, inline);
};

function sourceFiles(): string[] {
  return NodeChildProcess.execFileSync("git", ["ls-files", "--", ...SCOPES], {
    cwd: ROOT,
    encoding: "utf8",
  })
    .split("\n")
    .filter((file) => /\.(ts|tsx)$/.test(file) && !SKIP_PATH.test(file));
}

/** Lines as the build ships them: branded, with the file's kept text left as written. */
function shippedLines(pattern: RegExp): Array<{ file: string; line: string }> {
  const hits: Array<{ file: string; line: string }> = [];
  for (const file of sourceFiles()) {
    const raw = NodeFS.readFileSync(NodePath.join(ROOT, file), "utf8");
    if (!pattern.test(raw)) continue;
    const keep = keepTextsFor(file);
    for (const line of brandText(raw, keep).split("\n")) {
      const visible = stripComment(line);
      if (!pattern.test(visible)) continue;
      if (keep.some((kept) => visible.includes(kept))) continue;
      hits.push({ file, line: line.trim() });
    }
  }
  return hits;
}

function readmeLines(pattern: RegExp): string[] {
  return NodeFS.readFileSync(NodePath.join(ROOT, "README.md"), "utf8")
    .split("\n")
    .filter((line) => pattern.test(line) && !README_ALLOWED.some((text) => line.includes(text)));
}

describe("Elbo name guard", () => {
  it("ships no T3 name outside the kept text", () => {
    expect(shippedLines(T3_NAMES)).toEqual([]);
    expect(readmeLines(T3_NAMES)).toEqual([]);
  });

  it("ships no link to pingdotgg/t3code outside the kept text", () => {
    expect(shippedLines(UPSTREAM_LINK)).toEqual([]);
    expect(readmeLines(UPSTREAM_LINK)).toEqual([]);
  });

  it("keeps the kept list short: every entry still matches its file", () => {
    const stale = BRAND_KEEP.filter((entry) => {
      const path = NodePath.join(ROOT, entry.file);
      return !NodeFS.existsSync(path) || !NodeFS.readFileSync(path, "utf8").includes(entry.text);
    });
    expect(stale).toEqual([]);
  });

  it("brands every shipped build", () => {
    const unwired = BUILDS.filter(
      (build) => !NodeFS.readFileSync(NodePath.join(ROOT, build.file), "utf8").includes(build.call),
    );
    expect(unwired).toEqual([]);
  });
});
