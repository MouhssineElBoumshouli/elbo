// team-layer: says that a click did not work. Commands made with `reportFailure: false` stay quiet,
// so whoever runs one from a button calls this with its result.
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";

import { toastManager } from "../ui/toast";

export const failureText = (result: { readonly _tag: "Failure" } & object) => {
  const error = squashAtomCommandFailure(result as never);
  return error instanceof Error ? error.message : "Try again.";
};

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
