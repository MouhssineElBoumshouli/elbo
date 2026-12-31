// team-layer: runs one team-flow command and turns a failure into a toast with the server's words.
import { useState } from "react";
import { toastIfFailed } from "../failureToast";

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
      toastIfFailed(failure, result as never);
      return null;
    }
    return (result as { readonly value: A }).value;
  };
  return { busy, call };
}
