// team-layer: what "Share" tells the person when something does not go in.
import { type TeamCombinedCheck, TeamShareError } from "@t3tools/contracts";
import * as Effect from "effect/Effect";

export const fail = (detail: string) => Effect.fail(new TeamShareError({ detail }));
export const asShareError = (error: { readonly detail: string }) =>
  new TeamShareError({ detail: error.detail });

export const secretWords = (files: ReadonlyArray<string>) =>
  `Not shared: ${files.slice(0, 3).join(", ")} may hold passwords or keys. Ask the AI to keep ${files.length === 1 ? "it" : "them"} out of the project, then share again.`;

export const checkWords = (check: TeamCombinedCheck) =>
  `Not shared yet: together, the two versions have ${check.errorCount === 1 ? "a problem" : `${check.errorCount} problems`} (${check.errors[0]?.message ?? "see the project's check"}). Ask the AI to fix it, then share again.`;
