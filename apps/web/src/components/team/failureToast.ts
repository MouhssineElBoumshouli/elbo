// team-layer: says that a click did not work. Commands made with `reportFailure: false` stay quiet,
// so whoever runs one from a button calls this with its result.
import { isAtomCommandInterrupted } from "@t3tools/client-runtime/state/runtime";

import { toastManager } from "../ui/toast";
import { failureText } from "./planning/planFailure";

/** True when the command failed. A command the person cut short says nothing. */
export function toastIfFailed(
  title: string,
  result: Parameters<typeof isAtomCommandInterrupted>[0] | { readonly _tag: "Success" },
): boolean {
  if (result._tag === "Success") return false;
  if (!isAtomCommandInterrupted(result)) {
    toastManager.add({ type: "error", title, description: failureText(result) });
  }
  return true;
}
