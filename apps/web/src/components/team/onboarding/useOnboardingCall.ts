// team-layer: runs one team-flow command and turns a failure into a toast with the server's words.
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { useState } from "react";

import { toastManager } from "../../ui/toast";

export function useOnboardingCall() {
  const [busy, setBusy] = useState(false);
  const call = async <A>(
    run: () => Promise<
      { readonly _tag: "Success"; readonly value: A } | ({ readonly _tag: "Failure" } & object)
    >,
    failure: string,
  ): Promise<A | null> => {
    setBusy(true);
    const result = await run();
    setBusy(false);
    if (result._tag === "Failure") {
      const error = squashAtomCommandFailure(result as never);
      toastManager.add({
        type: "error",
        title: failure,
        description: error instanceof Error ? error.message : "Try again.",
      });
      return null;
    }
    return (result as { readonly value: A }).value;
  };
  return { busy, call };
}
