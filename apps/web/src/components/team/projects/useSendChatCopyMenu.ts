// team-layer: "Send a copy to…" in a chat's menus (PROJECTS_PLAN.md slice 3): the chat header's
// menu, the command palette and the sidebar's right-click menu all add these items.
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";

import { appAtomRegistry } from "~/rpc/atomRegistry";
import { readTeamFeedTeams } from "~/state/teamFeed";
import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";

import { toastManager } from "../../ui/toast";
import {
  copyRecipients,
  isSendCopyMenuId,
  pickedRecipient,
  type SendCopyMenuId,
  sendCopyMenuItems,
} from "./sendChatCopyMenu.logic";

export function useSendChatCopyMenu() {
  const sendChatCopy = useAtomCommand(teamPlanning.sendChatCopy, { reportFailure: false });

  const recipientsOf = (threadRef: ScopedThreadRef, projectId: ProjectId) =>
    copyRecipients(readTeamFeedTeams(appAtomRegistry, threadRef.environmentId), projectId);

  const items = (threadRef: ScopedThreadRef, projectId: ProjectId) =>
    sendCopyMenuItems(recipientsOf(threadRef, projectId));

  const run = async (id: SendCopyMenuId, threadRef: ScopedThreadRef, projectId: ProjectId) => {
    const recipient = pickedRecipient(id, recipientsOf(threadRef, projectId));
    if (recipient === null) return;
    const result = await sendChatCopy({
      environmentId: threadRef.environmentId,
      input: { threadId: threadRef.threadId, to: recipient.memberId },
    });
    if (result._tag !== "Failure") {
      toastManager.add({
        type: "success",
        title: `Copy sent to ${recipient.displayName}. They'll get a note about it.`,
      });
      return;
    }
    if (isAtomCommandInterrupted(result)) return;
    const error = squashAtomCommandFailure(result);
    toastManager.add({
      type: "error",
      title: "The copy was not sent",
      description: error instanceof Error ? error.message : "Try again.",
    });
  };

  return { items, handles: isSendCopyMenuId, run };
}
