import { assert, it } from "@effect/vitest";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as Effect from "effect/Effect";
import { resolveDesktopCapability } from "./DesktopCapability.ts";

const provider = {
  providerInstanceId: ProviderInstanceId.make("codex"),
  driverKind: "codex",
  canRunChildTask: true,
};
const defaults = {
  providers: [provider],
  runtimeMode: "approval-required",
  platform: "win32",
  homeDir: "C:/home",
  fs: {
    readFile: () => Promise.resolve("[mcp_servers.codex-computer-use]"),
    readdir: () => Promise.resolve(["v1"]),
    stat: () => Promise.reject(new Error("missing")),
  },
} as const;
it.effect("Windows config selects an eligible Codex instance and respects consent", () =>
  Effect.gen(function* () {
    const result = yield* resolveDesktopCapability(defaults);
    assert.isTrue(result.available);
    assert.equal(result.providerInstanceId, provider.providerInstanceId);
    assert.isTrue(result.requiresConsent);
    const full = yield* resolveDesktopCapability({
      ...defaults,
      runtimeMode: "full-access",
      fs: {
        ...defaults.fs,
        readFile: () => Promise.resolve('[mcp_servers.sky]\ncommand="@oai/sky"'),
      },
    });
    assert.isTrue(full.available);
    assert.isFalse(full.requiresConsent);
  }),
);
it.effect("Windows requires a runtime binary when configuration is unreadable", () =>
  Effect.gen(function* () {
    const fs = { ...defaults.fs, readFile: () => Promise.reject(new Error("denied")) };
    assert.isFalse((yield* resolveDesktopCapability({ ...defaults, fs })).available);
    for (const localAppData of ["C:/custom", ""]) {
      const root = localAppData || "C:/home/AppData/Local";
      const result = yield* resolveDesktopCapability({
        ...defaults,
        localAppData,
        fs: {
          ...fs,
          stat: (path: string) =>
            Promise.resolve({
              isFile: () =>
                path.replaceAll("\\", "/") ===
                root + "/OpenAI/Codex/runtimes/cua_node/v1/bin/node_repl.exe",
            }),
        },
      });
      assert.isTrue(result.available);
    }
  }),
);
it.effect("macOS ignores comments and disabled plugins", () =>
  Effect.gen(function* () {
    for (const enabled of [true, false]) {
      const result = yield* resolveDesktopCapability({
        ...defaults,
        platform: "darwin",
        fs: {
          ...defaults.fs,
          readFile: () =>
            Promise.resolve(
              `# codex-computer-use\n[plugins."computer-use@openai-bundled"]\nenabled=${enabled}`,
            ),
        },
      });
      assert.equal(result.available, enabled);
    }
  }),
);
it.effect("disabled, ineligible, missing and non-Codex providers cannot operate", () =>
  Effect.gen(function* () {
    for (const providers of [
      [],
      [{ ...provider, enabled: false }],
      [{ ...provider, canRunChildTask: false }],
      [{ ...provider, driverKind: "claude" }],
    ]) {
      const result = yield* resolveDesktopCapability({ ...defaults, providers });
      assert.isFalse(result.available);
      assert.include(result.reason, "Codex");
    }
    assert.isFalse((yield* resolveDesktopCapability({ ...defaults, platform: "linux" })).available);
  }),
);
it.effect("only real feature, MCP server and plugin entries count", () =>
  Effect.gen(function* () {
    const read = (text: string) => ({ ...defaults.fs, readFile: () => Promise.resolve(text) });
    for (const [platform, text, expected] of [
      ["darwin", '[projects."/Users/x/computer-use-demo"]\ntrust_level = "trusted"', false],
      ["win32", '[projects."C:\\\\src\\\\codex-computer-use"]\ntrust_level = "trusted"', false],
      ["darwin", 'model = "computer-use-preview"', false],
      ["darwin", "[features]\ncomputer_use = false", false],
      ["darwin", "[features]\ncomputer_use = true", true],
      ["darwin", '[mcp_servers.gui]\ncommand = "npx"\nargs = ["computer-use-mcp"]', true],
      ["darwin", '[mcp_servers.gui]\nenabled = false\nargs = ["computer-use-mcp"]', false],
    ] as const) {
      const result = yield* resolveDesktopCapability({ ...defaults, platform, fs: read(text) });
      assert.equal(result.available, expected, text);
    }
  }),
);
it.effect("WSL explains that desktop control belongs to the Windows host", () =>
  Effect.gen(function* () {
    const result = yield* resolveDesktopCapability({ ...defaults, platform: "linux", wsl: true });
    assert.isFalse(result.available);
    assert.equal(result.reason, "Desktop computer use runs on the Windows host, not inside WSL.");
  }),
);
