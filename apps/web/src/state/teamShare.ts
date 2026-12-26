// team-layer: where a chat stands with "Share", asked again each time its AI starts or stops
// and when a file is saved in this window.
import { createEnvironmentRpcQueryAtomFamily } from "@t3tools/client-runtime/state/runtime";
import { WS_METHODS } from "@t3tools/contracts/rpc";
import * as Atom from "effect/reactivity/Atom";

import { connectionAtomRuntime } from "../connection/runtime";
import { appAtomRegistry } from "../rpc/atomRegistry";
import { environmentThreadShells } from "./threads";

const fileSaves = Atom.make(0);

export const noteFileSaved = () => appAtomRegistry.update(fileSaves, (count) => count + 1);

const runState = Atom.family((key: string) => {
  const [environmentId, threadId] = JSON.parse(key);
  return Atom.make((get) => {
    const shell = get(environmentThreadShells.threadShellAtom({ environmentId, threadId }));
    const asks = shell?.hasPendingApprovals || shell?.hasPendingUserInput ? "asks" : "";
    return `${shell?.latestRun?.runId ?? ""} ${shell?.latestRun?.status ?? ""} ${asks} ${get(fileSaves)}`;
  });
});

export const teamShareStage = createEnvironmentRpcQueryAtomFamily(connectionAtomRuntime, {
  label: "web:team-share-stage",
  tag: WS_METHODS.teamShareStage,
  staleTimeMs: 0,
  refreshTrigger: ({ environmentId, input }) =>
    runState(JSON.stringify([environmentId, input.threadId])),
});
