// team-layer: a chat that failed because its AI is not installed, signed out or not allowed to run
// (team/FINISH_LINE.md, first run): plain words, and the Check my setup row that fixes it.
import type { FailureKind } from "@t3tools/shared/limitFailure";

/** The program's own name: the card is about the coding program, not the account. */
const PROGRAM_NAMES: Readonly<Record<string, string>> = {
  codex: "Codex",
  claudeAgent: "Claude",
  antigravity: "Antigravity (Google)",
};

export type SetupProblemKind = Extract<
  FailureKind["kind"],
  "notInstalled" | "signedOut" | "notAllowed"
>;

export const isSetupProblem = (kind: FailureKind["kind"]): kind is SetupProblemKind =>
  kind === "notInstalled" || kind === "signedOut" || kind === "notAllowed";

export function setupProblemWords(
  kind: SetupProblemKind,
  driver: string,
): { readonly title: string; readonly description: string } {
  const ai = PROGRAM_NAMES[driver] ?? "This AI";
  switch (kind) {
    case "notInstalled":
      return {
        title: `${ai} is not installed on this computer`,
        description: `This chat needs ${ai}'s coding program. Fix it installs it for you; no restart needed.`,
      };
    case "signedOut":
      return {
        title: `${ai} is signed out`,
        description: `Sign in to ${ai} once with your own plan, then send your message again.`,
      };
    case "notAllowed":
      return {
        title: `This computer did not let ${ai} run`,
        description: `Windows or a school or work policy blocked ${ai}'s program. Fix it shows what to do.`,
      };
  }
}

/** Check my setup's row for a provider, so "Fix it" opens straight at it. */
export const setupRowFor = (instanceId: string) => `provider:${instanceId}`;
