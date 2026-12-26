// team-layer: the "This chat is getting long" notice above the message box, and its window. The
// same chat goes on in a new AI session, so Undo, Share and the chat's own files keep working;
// a second chat on the same files would break them.
import { useAtomValue } from "@effect/atom-react";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import type { RuntimeMode } from "@t3tools/contracts/providerPolicy";
import { freshStartMessage } from "@t3tools/shared/teamFreshMessage";
import * as Atom from "effect/reactivity/Atom";
import { NotebookPenIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { useNowMinute } from "~/hooks/useNowMinute";
import { newMessageId } from "~/lib/utils";
import { appAtomRegistry } from "~/rpc/atomRegistry";
import { useEnvironmentQuery } from "~/state/query";
import { teamShareStage } from "~/state/teamShare";
import { threadEnvironment } from "~/state/threads";
import { useOrchestrationCommand } from "~/state/use-orchestration-command";

import { DEFAULT_INTERACTION_MODE } from "../../../types";
import type { ComposerBannerStackItem } from "../../chat/ComposerBannerStack";
import { disarmFreshSession } from "../../chat/freshSessionArms";
import { Button } from "../../ui/button";
import { failureText } from "../planning/planFailure";
import { freshDraftsAtom, setFreshDraft } from "./freshDrafts";
import { FreshStartDialog } from "./FreshStartDialog";
import { type ChatSize, freshStartWords, offersFreshStart } from "./freshStart.logic";

/** Each chat's size when the person said "Not now", until the app restarts. */
const putOffAtom = Atom.make<Readonly<Record<string, number>>>({}).pipe(Atom.keepAlive);

export function useFreshStart(input: {
  readonly threadRef: ScopedThreadRef | null;
  readonly threadKey: string;
  readonly size: ChatSize | null;
  /** Nothing is running, waiting for an answer, queued, or more urgent. */
  readonly available: boolean;
  /** The chat's latest run. */
  readonly runKey: string;
  readonly runtimeMode: RuntimeMode;
  /** What the message box would send with. */
  readonly readModelSelection: () => ModelSelection | undefined;
  /** Set in tests; the running minute otherwise. */
  readonly nowMs?: number;
}): { readonly item: ComposerBannerStackItem | null; readonly dialog: ReactNode } {
  const { threadRef, threadKey, size } = input;
  const nowMinute = useNowMinute();
  const putOffAt = useAtomValue(putOffAtom)[threadKey];
  const [openFor, setOpenFor] = useState<string | null>(null);
  const startTurn = useOrchestrationCommand(threadEnvironment.startTurn, { reportFailure: false });
  const offered = input.available && size !== null && offersFreshStart(size, putOffAt);
  const shareQuery = useEnvironmentQuery(
    offered && threadRef !== null
      ? teamShareStage({
          environmentId: threadRef.environmentId,
          input: { threadId: threadRef.threadId },
        })
      : null,
  );
  const share = shareQuery.data;
  // The AI that puts two people's work together still needs what it knows.
  const sharing =
    offered &&
    ((share === null && shareQuery.error === null) ||
      share?._tag === "Fitting" ||
      share?._tag === "QuickLook");
  const draft = useAtomValue(freshDraftsAtom)[threadKey] ?? null;

  const start = async (ref: ScopedThreadRef, note: string) => {
    const modelSelection = input.readModelSelection();
    const result = await startTurn({
      environmentId: ref.environmentId,
      input: {
        threadId: ref.threadId,
        message: {
          messageId: newMessageId(),
          role: "user",
          text: freshStartMessage(note, ref.threadId),
          attachments: [],
        },
        runtimeMode: input.runtimeMode,
        ...(modelSelection === undefined ? {} : { modelSelection }),
        interactionMode: DEFAULT_INTERACTION_MODE,
        dispatchMode: "start",
        freshContext: true,
      },
    });
    if (result._tag === "Failure") return failureText(result);
    disarmFreshSession(threadKey);
    setFreshDraft(threadKey, null);
    return null;
  };

  const dialog =
    threadRef !== null && openFor === threadKey ? (
      <FreshStartDialog
        key={threadKey}
        environmentId={threadRef.environmentId}
        threadId={threadRef.threadId}
        draft={draft}
        onDraft={(next) => setFreshDraft(threadKey, next)}
        runKey={input.runKey}
        busy={!input.available || sharing}
        onStart={(note) => start(threadRef, note)}
        onClose={() => setOpenFor((open) => (open === threadKey ? null : open))}
      />
    ) : null;
  if (!offered || sharing) return { item: null, dialog };

  const open = () => {
    if (draft !== null && draft.runKey !== input.runKey) setFreshDraft(threadKey, null);
    setOpenFor(threadKey);
  };
  const words = freshStartWords(size, input.nowMs ?? Date.parse(`${nowMinute}:00.000Z`));
  const putOff = () =>
    appAtomRegistry.set(putOffAtom, {
      ...appAtomRegistry.get(putOffAtom),
      [threadKey]: size.usedTokens,
    });
  return {
    dialog,
    item: {
      id: `fresh-start:${threadKey}`,
      variant: "info",
      icon: <NotebookPenIcon />,
      title: words.title,
      description: words.detail,
      actions: (
        <Button size="xs" variant="outline" onClick={open}>
          Fresh start
        </Button>
      ),
      dismissLabel: "Not now",
      onDismiss: putOff,
    },
  };
}
