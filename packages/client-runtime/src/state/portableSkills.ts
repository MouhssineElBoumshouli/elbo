// team-layer: portable SKILL.md skills (list and save), shared by web and mobile.
import { WS_METHODS } from "@t3tools/contracts/rpc";
import type * as Atom from "effect/reactivity/Atom";

import type { EnvironmentRegistry } from "../connection/registry.ts";
import { createEnvironmentRpcCommand } from "./runtime.ts";

export function createPortableSkillsAtoms<R, E>(
  runtime: Atom.AtomRuntime<EnvironmentRegistry | R, E>,
) {
  return {
    list: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:skills:list",
      tag: WS_METHODS.skillsList,
    }),
    save: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:skills:save",
      tag: WS_METHODS.skillsSave,
    }),
  };
}
