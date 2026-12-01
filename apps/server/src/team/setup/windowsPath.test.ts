import { assert, describe, it } from "@effect/vitest";

import {
  expandWindowsVariables,
  mergeWindowsPath,
  parseRegQueryPath,
  windowsAgentFolders,
} from "./windowsPath.ts";

describe("Windows PATH after an install", () => {
  it("reads the registry's Path value, plain or expandable", () => {
    const user =
      "\r\nHKEY_CURRENT_USER\\Environment\r\n    Path    REG_EXPAND_SZ    %USERPROFILE%\\AppData\\Local\\Microsoft\\WindowsApps;C:\\Users\\sara\\AppData\\Local\\Programs\\OpenAI\\Codex\\bin\r\n\r\n";
    assert.strictEqual(
      parseRegQueryPath(user),
      "%USERPROFILE%\\AppData\\Local\\Microsoft\\WindowsApps;C:\\Users\\sara\\AppData\\Local\\Programs\\OpenAI\\Codex\\bin",
    );
    assert.isNull(
      parseRegQueryPath(
        "ERROR: The system was unable to find the specified registry key or value.\r\n",
      ),
    );
  });

  it("adds the new user PATH and the agents' folders, keeping what was there", () => {
    const env = { USERPROFILE: "C:\\Users\\sara", LOCALAPPDATA: "C:\\Users\\sara\\AppData\\Local" };
    const merged = mergeWindowsPath({
      current: "C:\\Windows\\system32;C:\\Users\\sara\\.local\\bin\\",
      user: expandWindowsVariables("%localappdata%\\Programs\\OpenAI\\Codex\\bin;%NOPE%\\x", env),
      system: "C:\\Windows\\System32",
      folders: windowsAgentFolders(env),
    });
    assert.deepStrictEqual(merged.split(";"), [
      "C:\\Windows\\system32",
      "C:\\Users\\sara\\.local\\bin\\",
      "C:\\Users\\sara\\AppData\\Local\\Programs\\OpenAI\\Codex\\bin",
      "%NOPE%\\x",
    ]);
  });
});
