// team-layer: the words a failed planning command shows in a toast.
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";

export const failureText = (result: { readonly _tag: "Failure" } & object) => {
  const error = squashAtomCommandFailure(result as never);
  return error instanceof Error ? error.message : "Try again.";
};
