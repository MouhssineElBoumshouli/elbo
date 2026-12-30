// team-layer: opens a page the AI made (an .html file) in Elbo's own browser, beside the chat.
import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { AuthPreviewOperateScope } from "@t3tools/contracts/auth";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { resolveWorkspaceFilePath } from "@t3tools/shared/path";

import { useRef, useState } from "react";

import { openFileInPreview } from "~/browser/openFileInPreview";
import { usePreviewAvailable } from "~/browser/previewRuntime";
import { readThreadPreviewState } from "~/previewStateStore";
import { rightPanelHostRef } from "~/rightPanelStore";
import { assetEnvironment } from "~/state/assets";
import { useThreadShell } from "~/state/entities";
import { useEnvironmentHttpBaseUrl } from "~/state/environments";
import { previewEnvironment } from "~/state/preview";
import { useEnvironmentScope } from "~/state/session";
import { useAtomCommand } from "~/state/use-atom-command";
import { useAtomQueryRunner } from "~/state/use-atom-query-runner";

import { closePreviewSession } from "../../preview/closePreviewSession";
import { toastManager } from "../../ui/toast";

/** The tab each page was last opened in, so opening it again replaces that tab. */
const tabByPage = new Map<string, string>();

/** Null where this device has no browser to show a page in, and before the first message. `opening` is the page on its way. */
export function useOpenPage(threadRef: ScopedThreadRef, cwd: string) {
  const available = usePreviewAvailable(threadRef.environmentId);
  const allowed = useEnvironmentScope(threadRef.environmentId, AuthPreviewOperateScope);
  const httpBaseUrl = useEnvironmentHttpBaseUrl(threadRef.environmentId);
  const createAssetUrl = useAtomQueryRunner(assetEnvironment.createUrl, {
    reportFailure: false,
    refresh: true,
  });
  const openPreview = useAtomCommand(previewEnvironment.open, { reportFailure: false });
  const closePreview = useAtomCommand(previewEnvironment.close, { reportFailure: false });
  const busy = useRef(false);
  const [opening, setOpening] = useState<string | null>(null);
  // The server hands out a page's address by chat, and knows a chat from its first message on.
  const started = useThreadShell(threadRef) !== null;
  if (!available || !allowed || !httpBaseUrl || !started) return null;
  const open = async (path: string) => {
    const result = await openFileInPreview({
      threadRef,
      filePath: resolveWorkspaceFilePath(path, cwd),
      workspaceRoot: cwd,
      httpBaseUrl,
      createAssetUrl,
      openPreview,
    });
    if (result._tag === "Success") {
      // A side chat's page opens in the panel of the chat beside it.
      const host = rightPanelHostRef(threadRef);
      const page = `${scopedThreadKey(host)}:${resolveWorkspaceFilePath(path, cwd)}`;
      const { activeTabId, sessions } = readThreadPreviewState(host);
      const earlier = tabByPage.get(page);
      if (activeTabId !== null) tabByPage.set(page, activeTabId);
      const snapshot = earlier === undefined ? undefined : sessions[earlier];
      if (earlier !== undefined && earlier !== activeTabId && snapshot !== undefined) {
        await closePreviewSession({ closePreview, snapshot, tabId: earlier, threadRef: host });
      }
      return;
    }
    if (isAtomCommandInterrupted(result)) return;
    const error = squashAtomCommandFailure(result);
    toastManager.add({
      type: "error",
      title: "Could not open the page",
      description: error instanceof Error ? error.message : "Try again.",
    });
  };
  const openPage = async (path: string) => {
    if (busy.current) return;
    busy.current = true;
    setOpening(path);
    await open(path);
    busy.current = false;
    setOpening(null);
  };
  return { openPage, opening };
}
