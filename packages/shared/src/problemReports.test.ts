import { describe, expect, it } from "vite-plus/test";

import {
  problemReportsActive,
  scrubReport,
  scrubText,
  setupFailures,
  setupSummary,
} from "./problemReports.ts";

/** Anything that could name a person, a project or a place on disk. */
const LEAKS = [
  "C:\\Users\\sara\\code\\club-shop\\src\\index.ts",
  "c:/users/sara/AppData/Local/Programs/OpenAI/Codex/bin/codex.exe",
  "\\\\wsl.localhost\\Ubuntu\\home\\sara\\team-demo",
  "/home/sara/code/team-demo30/.team/plan.md",
  "/Users/sara/Library/Application Support/Elbo",
  "~/code/club-shop",
  "file:///home/sara/x.txt",
  "https://github.com/sara/club-shop",
  "sara.el-amrani+elbo@school.example.edu",
];

describe("problem reports", () => {
  it("never sends without a build key, nor before the person says yes", () => {
    expect(problemReportsActive({ key: "", choice: "on" })).toBe(false);
    expect(problemReportsActive({ key: "phc_x", choice: "unset" })).toBe(false);
    expect(problemReportsActive({ key: "phc_x", choice: "off" })).toBe(false);
    expect(problemReportsActive({ key: "phc_x", choice: "on" })).toBe(true);
  });

  it("removes every path, URL and email from text", () => {
    for (const leak of LEAKS) {
      const scrubbed = scrubText(`Error: ENOENT at ${leak} (line 3)`);
      expect(scrubbed, leak).not.toMatch(/sara|club-shop|team-demo|school/iu);
      expect(scrubbed).toMatch(/<(path|url|email)>/u);
    }
    expect(scrubText("TypeError: x is not a function")).toBe("TypeError: x is not a function");
  });

  it("removes paths with spaces, SSH git URLs, Bearer tokens, JWTs and API keys", () => {
    const secrets = [
      "C:\\Users\\John Doe\\My Projects\\secret-app\\index.ts",
      "/Users/John Doe/My Projects/secret-app/index.ts",
      "ssh://git@github.com/acme/private-repo.git",
      "git@github.com:acme/private-repo.git",
      "Authorization: Bearer super_secret_token_123456",
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc123def456",
      "sk-proj-abc123def4567890",
      "ghp_abcdefghijklmnopqrstuvwxyz123456",
    ];
    for (const secret of secrets) {
      const scrubbed = scrubText(`Failed: ${secret}`);
      expect(scrubbed, secret).not.toMatch(
        /John Doe|secret-app|private-repo|super_secret_token|eyJhbGci|sk-proj-|ghp_/u,
      );
      expect(scrubbed).toMatch(/<(path|url|token)>/u);
    }
  });

  it("drops every field that is not on the list, at any depth", () => {
    const sent = scrubReport({
      step: "install",
      ai: "codex",
      errorKind: "notInstalled",
      message: "Send the club shop plan to Sara",
      teamName: "Demo team",
      repo: "sara/club-shop",
      agents: { claude: { installed: true, signedIn: false, email: "sara@school.example.edu" } },
      stack: `at run (${LEAKS[3]}:12:5)`,
    });
    expect(sent).toEqual({
      step: "install",
      ai: "codex",
      errorKind: "notInstalled",
      agents: { claude: { installed: true, signedIn: false } },
      stack: "at run (<path>)",
    });
    expect(JSON.stringify(sent)).not.toMatch(/sara|club|Demo team|school/iu);
  });

  it("reports the three AIs as yes or no, and a failing one by its kind only", () => {
    const providers = [
      { driver: "claudeAgent", installed: true, status: "warning", auth: { status: "unknown" } },
      {
        driver: "codex",
        installed: true,
        status: "error",
        auth: { status: "unknown" },
        message: "spawn C:\\Users\\sara\\codex.exe EACCES",
      },
      { driver: "opencode", installed: true, status: "ready", auth: { status: "authenticated" } },
    ];
    expect(setupSummary(providers)).toEqual({
      claude: { installed: true, signedIn: false },
      codex: { installed: true, signedIn: false },
      antigravity: { installed: false, signedIn: false },
    });
    expect(setupFailures(providers, () => "notAllowed")).toEqual([
      { step: "start", ai: "codex", errorKind: "notAllowed" },
    ]);
  });
});
