import { WS_METHODS } from "@t3tools/contracts/rpc";
import type * as Atom from "effect/reactivity/Atom";
import type { EnvironmentRegistry } from "../connection/registry.ts";
import { createEnvironmentRpcCommand } from "./runtime.ts";
export function createTeamReviewAtoms<R, E>(runtime: Atom.AtomRuntime<EnvironmentRegistry | R, E>) {
  return {
    start: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:review-start",
      tag: WS_METHODS.teamReviewStart,
    }),
    get: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:review-get",
      tag: WS_METHODS.teamReviewGet,
    }),
    cancel: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:review-cancel",
      tag: WS_METHODS.teamReviewCancel,
    }),
  };
}
