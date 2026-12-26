// team-layer: the project page's Coordinator card (PROJECTS_PLAN.md slice 2): start the chat that
// starts a chat for each part and reports where everything stands, or open it.
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { useNavigate } from "@tanstack/react-router";

import { useNewThreadHandler } from "~/hooks/useHandleNewThread";
import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";

import { Badge } from "../../ui/badge";
import { Button } from "../../ui/button";
import { toastManager } from "../../ui/toast";
import { Muted, Section } from "../TeamHomeParts";
import { type CoordinatorState, coordinatorState, type ProjectChat } from "./coordinatorState";
import type { ProjectOverviewState } from "./useProjectOverview";

const FIRST_MESSAGE = "Where does each part of the project stand, and what should we start next?";

const STATUS_BADGE = {
  Working: "info",
  "Needs you": "warning",
  Ready: "outline",
} as const;

function CoordinatorCardView(props: {
  readonly state: CoordinatorState;
  readonly onStart: () => void;
  readonly onOpen: (threadId: string) => void;
}) {
  const { state } = props;
  if (state.kind === "none") {
    return (
      <Section
        title="Coordinator"
        action={
          <Button size="xs" variant="outline" onClick={props.onStart}>
            Start the coordinator
          </Button>
        }
      >
        <Muted>
          A coordinator chat keeps the parts moving: it starts a chat for each part and tells you
          where everything stands.
        </Muted>
      </Section>
    );
  }
  return (
    <Section
      title="Coordinator"
      action={
        <Button size="xs" variant="outline" onClick={() => props.onOpen(state.chat.id)}>
          Open coordinator
        </Button>
      }
    >
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <span className="min-w-0 truncate text-foreground">{state.chat.title}</span>
        <Badge variant={STATUS_BADGE[state.status]}>{state.status}</Badge>
      </div>
    </Section>
  );
}

export function CoordinatorCard(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
  /** Null for a solo project: it has no coordinator. */
  readonly overview: ProjectOverviewState | null;
  readonly chats: ReadonlyMap<string, ProjectChat>;
}) {
  const { environmentId, projectId, overview } = props;
  const navigate = useNavigate();
  const newThread = useNewThreadHandler();
  const setCoordinator = useAtomCommand(teamPlanning.setCoordinator, { reportFailure: false });
  if (overview?.kind !== "ready") return null;

  const start = async () => {
    const opened = await newThread(
      { environmentId, projectId },
      { branch: null, worktreePath: null, prompt: FIRST_MESSAGE },
    );
    if (opened === null) return;
    // The draft's id becomes the chat's id once its first message is sent.
    const result = await setCoordinator({
      environmentId,
      input: { projectId, threadId: opened.threadId },
    });
    if (result._tag !== "Failure" || isAtomCommandInterrupted(result)) return;
    const error = squashAtomCommandFailure(result);
    toastManager.add({
      type: "error",
      title: "The coordinator was not saved",
      description: error instanceof Error ? error.message : "Try again.",
    });
  };

  return (
    <CoordinatorCardView
      state={coordinatorState(overview.overview.coordinatorThreadId, props.chats)}
      onStart={() => void start()}
      onOpen={(threadId) =>
        void navigate({ to: "/$environmentId/$threadId", params: { environmentId, threadId } })
      }
    />
  );
}
