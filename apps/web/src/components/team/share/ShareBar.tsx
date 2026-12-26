// team-layer: "Share" above the composer: this chat's change, and whether everyone has it.
import { useAtomValue } from "@effect/atom-react";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { TeamShareInput, TeamShareView } from "@t3tools/contracts/teamShare";
import { useEffect, useState } from "react";

import { Button } from "~/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "~/components/ui/menu";
import { toastManager } from "~/components/ui/toast";
import { subscribeDocumentReturn } from "~/lib/documentActivity";
import { useEnvironmentQuery } from "~/state/query";
import { teamFeed } from "~/state/teamFeed";
import { teamShareStage } from "~/state/teamShare";
import { useAtomCommand } from "~/state/use-atom-command";
import { shareBarWords, withoutTitle } from "./shareBarWords";

type ShareAction = TeamShareInput["_tag"];

const FAILED_TITLE: Record<ShareAction, string> = {
  share: "Not shared",
  confirm: "Not shared",
  stop: "Your version was not put back",
  undo: "Not undone",
};

export function ShareBar(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly onTellAgent: () => void;
}) {
  const { environmentId, threadId } = props;
  const stage = useEnvironmentQuery(teamShareStage({ environmentId, input: { threadId } }));
  const run = useAtomCommand(teamFeed.share, { reportFailure: false });
  const allowed = useAtomValue(teamFeed.share.permissionAtom(environmentId));
  const [pending, setPending] = useState<ShareAction | null>(null);
  // The person may have changed the files in another app.
  const refresh = stage.refresh;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- others may have shared while this window was away
  useEffect(() => subscribeDocumentReturn(refresh), [refresh]);
  if (stage.data === null || !allowed) return null;

  const lost = stage.data._tag === "QuickLook" && (stage.data.lost?.length ?? 0) > 0;
  const act = (action: ShareAction) => {
    setPending(action);
    const input: TeamShareInput =
      action === "confirm" && lost
        ? { _tag: action, threadId, withoutLost: true }
        : { _tag: action, threadId };
    void run({ environmentId, input }).then((result) => {
      setPending(null);
      stage.refresh();
      if (result._tag !== "Failure" || isAtomCommandInterrupted(result)) return;
      const error = squashAtomCommandFailure(result);
      toastManager.add({
        type: "error",
        title: FAILED_TITLE[action],
        description:
          error instanceof Error ? withoutTitle(error.message, FAILED_TITLE[action]) : "Try again.",
      });
    });
  };
  return (
    <ShareBarView view={stage.data} pending={pending} onAct={act} onTellAgent={props.onTellAgent} />
  );
}

export function ShareBarView(props: {
  readonly view: TeamShareView;
  readonly pending: ShareAction | null;
  readonly onAct: (action: ShareAction) => void;
  readonly onTellAgent: () => void;
}) {
  const words = shareBarWords(props.view);
  const [toldAt, setToldAt] = useState<TeamShareView | null>(null);
  if (words === null) return null;
  return (
    <section
      aria-label="Share this change"
      data-team-share={props.view._tag}
      className="mx-1 mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-border/80 bg-background/95 px-3 py-2 text-xs shadow-xs"
    >
      <div role="status" className="min-w-0 flex-1 basis-56">
        <p className="font-semibold text-foreground">{words.title}</p>
        <p className="text-muted-foreground">
          {toldAt === props.view
            ? "Write what is wrong in the message box below and send it."
            : words.detail}
        </p>
      </div>
      <div className="ms-auto flex items-center gap-2">
        <ShareBarActions
          {...props}
          onTellAgent={() => {
            setToldAt(props.view);
            props.onTellAgent();
          }}
        />
      </div>
    </section>
  );
}

function ShareBarActions(props: Parameters<typeof ShareBarView>[0]) {
  const { view, pending, onAct } = props;
  const busy = pending !== null;
  const lost = view._tag === "QuickLook" && (view.lost?.length ?? 0) > 0;
  switch (view._tag) {
    case "Nothing":
      return null;
    case "Unshared":
      return (
        <Button size="compact" disabled={busy} onClick={() => onAct("share")}>
          {pending === "share" ? "Sharing…" : "Share"}
        </Button>
      );
    case "Fitting":
      return (
        <Button size="compact" variant="outline" disabled={busy} onClick={() => onAct("stop")}>
          {pending === "stop" ? "Stopping…" : "Cancel"}
        </Button>
      );
    case "QuickLook":
      return (
        <>
          <Menu>
            <MenuTrigger render={<Button size="compact" variant="outline" disabled={busy} />}>
              Something's wrong
            </MenuTrigger>
            <MenuPopup align="end">
              <MenuItem onClick={props.onTellAgent}>Tell the AI what's wrong</MenuItem>
              <MenuItem onClick={() => onAct("stop")}>Go back to my version</MenuItem>
            </MenuPopup>
          </Menu>
          {view.finished ? (
            <Button
              size="compact"
              variant={lost ? "outline" : "default"}
              disabled={busy}
              onClick={() => onAct("confirm")}
            >
              {pending === "confirm"
                ? "Checking…"
                : lost
                  ? "Share without it"
                  : "Looks good, share"}
            </Button>
          ) : null}
        </>
      );
    case "Shared":
      return (
        <Button size="compact" variant="outline" disabled={busy} onClick={() => onAct("undo")}>
          {pending === "undo" ? "Undoing…" : "Undo"}
        </Button>
      );
  }
}
