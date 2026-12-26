import type { ProviderInstanceConfig } from "@t3tools/contracts/providerInstance";
import type { ServerProviderModel } from "@t3tools/contracts/server";
import { ProviderDriverKind } from "@t3tools/contracts/providerInstance";
import { describe, expect, it } from "vite-plus/test";

import {
  TEAM_OPENCODE_KEYED,
  hasTeamKey,
  teamFreeModels,
  teamModelsOf,
  withTeamKey,
} from "./teamOpenCodeChoice.ts";

const model = (slug: string): ServerProviderModel => ({
  slug,
  name: slug,
  isCustom: false,
  capabilities: null,
});

// The model list OpenCode 2.5.1 gave on the Windows first-run job, with DeepSeek and Kimi keys set.
const MODELS = [
  "deepseek/deepseek-flash",
  "moonshotai-cn/kimi-k3",
  "moonshotai/kimi-k3",
  "opencode/deepseek-v4.1-flash-free",
  "opencode/big-pickle",
  "opencode/gpt-6.1-sol",
  "opencode/iceman-free",
].map(model);

const [deepseek] = TEAM_OPENCODE_KEYED;

describe("teamOpenCodeChoice", () => {
  it("offers only the free Zen models, Big Pickle first", () => {
    expect(teamFreeModels(MODELS).map((entry) => entry.slug)).toEqual([
      "opencode/big-pickle",
      "opencode/deepseek-v4.1-flash-free",
      "opencode/iceman-free",
    ]);
  });

  it("finds a keyed service's models by its provider id", () => {
    expect(teamModelsOf(MODELS, "moonshotai").map((entry) => entry.slug)).toEqual([
      "moonshotai/kimi-k3",
    ]);
  });

  it("saves a key as a sensitive variable, replaces it, and removes it when empty", () => {
    const instance: ProviderInstanceConfig = {
      driver: ProviderDriverKind.make("opencode"),
      environment: [{ name: "OTHER", value: "1", sensitive: false }],
    };
    const saved = withTeamKey(instance, deepseek, "  sk-one ");
    expect(saved.environment).toEqual([
      { name: "OTHER", value: "1", sensitive: false },
      { name: "DEEPSEEK_API_KEY", value: "sk-one", sensitive: true },
    ]);
    expect(hasTeamKey(saved, deepseek)).toBe(true);
    expect(withTeamKey(saved, deepseek, "sk-two").environment?.at(-1)?.value).toBe("sk-two");
    expect(hasTeamKey(withTeamKey(saved, deepseek, ""), deepseek)).toBe(false);
  });
});
