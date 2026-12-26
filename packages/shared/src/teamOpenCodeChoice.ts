// team-layer: "Free or other models (OpenCode)": a free model, or a pay-per-use key, picked on
// Welcome and in Check my setup without a terminal.
import type {
  ProviderInstanceConfig,
  ProviderInstanceEnvironmentVariable,
} from "@t3tools/contracts/providerInstance";
import type { ServerProviderModel } from "@t3tools/contracts/server";

/** Pay-per-use services set up by key. OpenCode reads each key from its environment variable. */
export const TEAM_OPENCODE_KEYED = [
  {
    id: "deepseek",
    label: "DeepSeek",
    envVar: "DEEPSEEK_API_KEY",
    keyPage: "platform.deepseek.com",
  },
  {
    id: "moonshotai",
    label: "Kimi (Moonshot)",
    envVar: "MOONSHOT_API_KEY",
    keyPage: "platform.moonshot.ai",
  },
] as const;

export type TeamOpenCodeKeyed = (typeof TEAM_OPENCODE_KEYED)[number];

/** OpenCode Zen's free models: `opencode/<id>-free`, and the free stealth model Big Pickle. */
const isTeamFreeModel = (slug: string) =>
  slug.startsWith("opencode/") && (slug.endsWith("-free") || slug === "opencode/big-pickle");

/** Free models, Big Pickle first: it answered with no account on the Windows first-run job. */
export const teamFreeModels = (models: ReadonlyArray<ServerProviderModel>) => {
  const free = models.filter((model) => isTeamFreeModel(model.slug));
  return [
    ...free.filter((model) => model.slug === "opencode/big-pickle"),
    ...free.filter((model) => model.slug !== "opencode/big-pickle"),
  ];
};

export const teamModelsOf = (models: ReadonlyArray<ServerProviderModel>, providerId: string) =>
  models.filter((model) => model.slug.startsWith(`${providerId}/`));

/** Whether a key for this service is saved on the instance (its value never reaches the client). */
export const hasTeamKey = (
  instance: ProviderInstanceConfig | undefined,
  keyed: Pick<TeamOpenCodeKeyed, "envVar">,
) => (instance?.environment ?? []).some((variable) => variable.name === keyed.envVar);

/**
 * The instance with this key saved as a sensitive variable, so the server keeps it in its secret
 * store and settings only hold a reference. An empty key removes it.
 */
export function withTeamKey(
  instance: ProviderInstanceConfig,
  keyed: Pick<TeamOpenCodeKeyed, "envVar">,
  key: string,
): ProviderInstanceConfig {
  const others = (instance.environment ?? []).filter((variable) => variable.name !== keyed.envVar);
  const trimmed = key.trim();
  const added: ReadonlyArray<ProviderInstanceEnvironmentVariable> =
    trimmed === "" ? [] : [{ name: keyed.envVar, value: trimmed, sensitive: true }];
  return { ...instance, environment: [...others, ...added] };
}
