// team-layer: what "Share" tells the person when something does not go in.
import type { TeamCombinedCheck } from "@t3tools/contracts/teamMerging";
import { TeamShareError } from "@t3tools/contracts/teamShare";
import * as Effect from "effect/Effect";

export const fail = (detail: string) => Effect.fail(new TeamShareError({ detail }));
export const asShareError = (error: { readonly detail: string }) =>
  new TeamShareError({ detail: error.detail });

export const secretWords = (files: ReadonlyArray<string>) =>
  `Not shared: ${files.slice(0, 3).join(", ")} may hold passwords or keys. Ask the AI to take the secret out of the project, then share again.`;

export const commitHoldsSecrets = (files: ReadonlyArray<string>) =>
  `Nothing was saved: ${files.slice(0, 3).join(", ")} may hold passwords or keys. Ask the AI to keep the secret out of Git, then try again.`;

export const lostWords = (files: ReadonlyArray<string>) =>
  `Not shared: what others changed in ${files.slice(0, 3).join(", ")} is missing from the combined version. Ask the AI to put it back, then share again.`;

export const checkWords = (check: TeamCombinedCheck) =>
  `Not shared yet: together, the two versions have ${check.errorCount === 1 ? "a problem" : `${check.errorCount} problems`} (${check.errors[0]?.message ?? "see the project's check"}). Ask the AI to fix it, then share again.`;
