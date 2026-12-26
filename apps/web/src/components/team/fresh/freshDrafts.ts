// team-layer: the "Fresh start" notes being written or corrected, one per chat, so closing the window
// or looking at another chat does not lose the person's changes.
import * as Atom from "effect/reactivity/Atom";

import { appAtomRegistry } from "~/rpc/atomRegistry";

export interface FreshDraft {
  readonly note: string;
  /** No AI could write it, so it only quotes the last messages. */
  readonly quoted: boolean;
  /** The chat's latest run when the note was written. */
  readonly runKey: string;
}

export const freshDraftsAtom = Atom.make<Readonly<Record<string, FreshDraft>>>({}).pipe(
  Atom.keepAlive,
);

export function setFreshDraft(threadKey: string, draft: FreshDraft | null) {
  const { [threadKey]: _, ...others } = appAtomRegistry.get(freshDraftsAtom);
  appAtomRegistry.set(freshDraftsAtom, draft === null ? others : { ...others, [threadKey]: draft });
}
