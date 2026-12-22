import { ProjectWriteFileError } from "@t3tools/contracts";
import {
  type AtomCommandResult,
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import * as Schema from "effect/Schema";

import { toastManager } from "~/components/ui/toast";

const isWriteError = Schema.is(ProjectWriteFileError);

export function isFileChangedFailure(result: AtomCommandResult<unknown, unknown>): boolean {
  if (result._tag !== "Failure" || isAtomCommandInterrupted(result)) return false;
  const error = squashAtomCommandFailure(result);
  return isWriteError(error) && error.failure === "changed_on_disk";
}

/** Stays until the person picks a side; closing it keeps their text unsaved. Returns a dismisser. */
export function showFileChangedToast(options: {
  readonly relativePath: string;
  readonly onKeepMine: () => void;
  readonly onLoadTheirs: () => void;
  readonly onDismissed: () => void;
}): () => void {
  const name = options.relativePath.split("/").at(-1) ?? options.relativePath;
  const choose = (action: () => void) => () => {
    toastManager.close(toastId);
    action();
  };
  const toastId = toastManager.add({
    type: "warning",
    title: `${name} changed while you were editing`,
    description:
      "An AI or another app changed this file. Your text is not saved yet, so nothing is lost.",
    timeout: 0,
    onRemove: options.onDismissed,
    actionProps: { children: "Load the new version", onClick: choose(options.onLoadTheirs) },
    data: {
      fullDescription: true,
      actionLayout: "stacked-end",
      actionVariant: "outline",
      secondaryActionProps: { children: "Keep mine", onClick: choose(options.onKeepMine) },
      secondaryActionVariant: "outline",
    },
  });
  return () => toastManager.close(toastId);
}
