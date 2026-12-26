/**
 * The team flow without a terminal on the client (fork-only, team/FINISH_LINE.md row 8): make a
 * team project, invite a teammate, and join a team from GitHub.
 */
import { WS_METHODS } from "@t3tools/contracts/rpc";
import type * as Atom from "effect/reactivity/Atom";

import type { EnvironmentRegistry } from "../connection/registry.ts";
import { createEnvironmentRpcCommand } from "./runtime.ts";

export function createTeamOnboardingAtoms<R, E>(
  runtime: Atom.AtomRuntime<EnvironmentRegistry | R, E>,
) {
  return {
    previewMake: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:make-preview",
      tag: WS_METHODS.teamMakePreview,
    }),
    make: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:make",
      tag: WS_METHODS.teamMake,
    }),
    invite: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:invite",
      tag: WS_METHODS.teamInvite,
    }),
    joinable: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:joinable",
      tag: WS_METHODS.teamJoinable,
    }),
    /** Newer shared team files on GitHub, and whether "Get it" can pull them in. */
    latest: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:latest",
      tag: WS_METHODS.teamLatest,
    }),
    getLatest: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:get-latest",
      tag: WS_METHODS.teamGetLatest,
    }),
    join: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:join",
      tag: WS_METHODS.teamJoin,
    }),
  };
}
