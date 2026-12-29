import { describe, expect, it } from "vite-plus/test";

import { readStopTargets, strangersReason } from "./stopCommand.ts";

const targets = (partial: Partial<ReturnType<typeof readStopTargets>>) => ({
  pids: [],
  ports: [],
  names: [],
  unclear: false,
  ...partial,
});

describe("readStopTargets", () => {
  it.each([
    // The command that closed a person's own app on 2026-12-29.
    [
      '$c = Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue; if ($c) { $c | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force; "stopped pid $($_.OwningProcess)" } } else { "no listener on 8765" }',
      { ports: [8765] },
    ],
    ["kill $(lsof -ti:3000)", { ports: [3000] }],
    ["lsof -ti tcp:3000 | xargs -r kill -9", { ports: [3000] }],
    ["npx kill-port 3000 5173", { ports: [3000, 5173] }],
    ["fuser -k 4310/tcp", { ports: [4310] }],
    ["kill -9 4242 4243", { pids: [4242, 4243] }],
    ["taskkill //PID 4242 //F", { pids: [4242] }],
    ['cmd /c "taskkill /IM node.exe /F"', { names: ["node.exe"] }],
    ["Stop-Process -Id 4242,4243 -Force", { pids: [4242, 4243] }],
    ["Get-Process node | Stop-Process", { names: ["node"] }],
    ['cd app && pkill -f "node server.js"', { names: ["server.js"] }],
    ["kill $(cat server.pid)", { unclear: true }],
  ])("reads what %s stops", (command, expected) => {
    expect(readStopTargets(command)).toEqual(targets(expected));
  });

  it.each([
    "npm run dev",
    "grep -rn 'taskkill' src",
    'git commit -m "kill the old flow"',
    "node server.js & sleep 2; kill $!",
    "node server.js & SRV=$!; sleep 2; kill -9 $SRV",
    "kill -0 4242",
    "netstat -ano | findstr 8765",
  ])("leaves %s alone", (command) => {
    expect(readStopTargets(command)).toBeUndefined();
  });
});

describe("strangersReason", () => {
  const own = { pid: 1, name: "python.exe", threadId: "chat-1" };
  const app = { pid: 2, name: "AutoStock.exe", threadId: null };

  it("lets a chat stop what it started, and what is not running", () => {
    expect(strangersReason([own], "chat-1", false)).toBeUndefined();
    expect(strangersReason([], "chat-1", false)).toBeUndefined();
  });

  it("names the person's program, and another chat's", () => {
    expect(strangersReason([own, app], "chat-1", false)).toContain("close AutoStock.exe, which");
    expect(strangersReason([own], "chat-2", false)).toContain("python.exe");
  });

  it("asks when it cannot tell", () => {
    expect(strangersReason([], "chat-1", true)).toContain("cannot tell which one");
  });
});
