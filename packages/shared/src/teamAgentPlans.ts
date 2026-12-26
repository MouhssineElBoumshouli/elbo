// team-layer: what each AI needs to work, in one plain line, for Welcome and Check my setup.
import type { ServerProvider } from "@t3tools/contracts/server";

/** OpenCode's row title: what a person without a paid plan looks for. */
export const TEAM_OPENCODE_TITLE = "Free or other models (OpenCode)";

export const teamAgentTitle = (driver: string): string | null =>
  driver === "opencode" ? TEAM_OPENCODE_TITLE : null;

// Sources, read 2026-12-10: claude.com/pricing (Claude Code: Free "No", Pro and up "Yes");
// help.openai.com "Using Codex with your ChatGPT plan" (Free and Go included, limits by plan);
// antigravity.google/pricing and /docs/plans (Free: weekly quota, Gemini 4 Hydrogen only);
// opencode.ai/docs/zen (free models "for a limited time", data may improve the model).
const PLAN_LINES: Readonly<Record<string, string>> = {
  claudeAgent: "Needs a paid Claude plan (Pro or higher).",
  codex: "Works with ChatGPT's free plan, with limits and a smaller model.",
  antigravity: "Works with a free Google account, with a weekly limit and one model.",
  opencode:
    "Free models are available for a limited time and may use your code to improve the model. DeepSeek, Kimi and others work with your own key and cost a little per use. Ollama runs models on your own computer (needs a strong PC).",
};

export const teamAgentPlanLine = (driver: string): string | null => PLAN_LINES[driver] ?? null;

export const TEAM_CLAUDE_FREE_PLAN_MESSAGE =
  "You're signed in to Claude on the Free plan, and Claude's coding tool needs Pro or higher. Try Codex on ChatGPT's free plan, or the free models.";

/** Claude signs a Free account in, but Claude Code is not part of that plan. */
export function teamPlanLacksCoding(provider: Pick<ServerProvider, "driver" | "auth">): boolean {
  if (provider.driver !== "claudeAgent") return false;
  const type = provider.auth.type?.toLowerCase().replace(/[\s_-]+/gu, "") ?? "";
  return type === "free" || type === "claudefree" || type === "claudefreesubscription";
}
