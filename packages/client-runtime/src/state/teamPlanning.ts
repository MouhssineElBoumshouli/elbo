/**
 * Planning a project on the client (fork-only, team/PLANNING_FEATURE_PLAN.md slice 4): start a
 * plan, follow its progress, stop it, decide on its decisions (slice 5), and preview then save it.
 */
import { WS_METHODS } from "@t3tools/contracts/rpc";
import type * as Atom from "effect/reactivity/Atom";

import type { EnvironmentRegistry } from "../connection/registry.ts";
import {
  createEnvironmentRpcCommand,
  createEnvironmentRpcQueryAtomFamily,
  createEnvironmentRpcSubscriptionAtomFamily,
} from "./runtime.ts";

export function createTeamPlanningAtoms<R, E>(
  runtime: Atom.AtomRuntime<EnvironmentRegistry | R, E>,
) {
  return {
    /** Where each chat would go in the sidebar's profiles; saves nothing. */
    sortChats: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:sort-chats",
      tag: WS_METHODS.teamSortChats,
    }),
    /** A team project's goal, instructions and decisions, for its page. */
    projectOverview: createEnvironmentRpcQueryAtomFamily(runtime, {
      label: "environment-data:team:project-overview",
      tag: WS_METHODS.teamProjectOverview,
      // The files change outside the app (a pull, a teammate's decision), so each visit reads them.
      staleTimeMs: 0,
    }),
    /** Makes a chat the project's coordinator on this computer (PROJECTS_PLAN.md slice 2). */
    setCoordinator: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:set-coordinator",
      tag: WS_METHODS.teamSetCoordinator,
    }),
    /** Sends a copy of a chat's text to one teammate (PROJECTS_PLAN.md slice 3). */
    sendChatCopy: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:send-chat-copy",
      tag: WS_METHODS.teamSendChatCopy,
    }),
    /** Copies teammates sent to this person in a project's team, newest first. */
    chatCopies: createEnvironmentRpcQueryAtomFamily(runtime, {
      label: "environment-data:team:chat-copies",
      tag: WS_METHODS.teamChatCopies,
      // Copies arrive with the team state's sync, which this page does not follow.
      staleTimeMs: 0,
    }),
    /** Ties a draft chat to a copy, so its AI knows the copied chat. */
    openChatCopy: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:open-chat-copy",
      tag: WS_METHODS.teamOpenChatCopy,
    }),
    /** A short note about a long chat, for "Fresh start". Saves nothing. */
    writeFreshNote: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:write-fresh-note",
      tag: WS_METHODS.teamWriteFreshNote,
    }),
    /** The next question before a plan, or null once the AI knows enough. */
    ask: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:plan-ask",
      tag: WS_METHODS.teamPlanAsk,
    }),
    start: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:plan-start",
      tag: WS_METHODS.teamPlanStart,
    }),
    /** A run's progress, ending with its plan, its error, or "stopped". */
    run: createEnvironmentRpcSubscriptionAtomFamily(runtime, {
      label: "environment-data:team:plan-run",
      tag: WS_METHODS.subscribeTeamPlan,
    }),
    stop: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:plan-stop",
      tag: WS_METHODS.teamPlanStop,
    }),
    previewSave: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:plan-preview-save",
      tag: WS_METHODS.teamPlanPreviewSave,
    }),
    save: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:plan-save",
      tag: WS_METHODS.teamPlanSave,
    }),
    /** Agree to a decision, pick another option, or push back; returns the run's new state. */
    decide: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:plan-decide",
      tag: WS_METHODS.teamPlanDecide,
    }),
    /** Starts an interrupted run or decision answer again. */
    retry: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:plan-retry",
      tag: WS_METHODS.teamPlanRetry,
    }),
    /** A vote, or the decider's step, on a shared decision. */
    act: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:plan-act",
      tag: WS_METHODS.teamPlanAct,
    }),
    /** A teammate's push-back on a shared decision, answered on their own AI. */
    pushBackShared: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:plan-push-back",
      tag: WS_METHODS.teamPlanPushBack,
    }),
    /** Ideas saved for later and whether the version shipped (the finish line). */
    finishLine: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:finish-line",
      tag: WS_METHODS.teamFinishLine,
    }),
    saveForLater: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:save-for-later",
      tag: WS_METHODS.teamSaveForLater,
    }),
    setShipped: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:set-shipped",
      tag: WS_METHODS.teamSetShipped,
    }),
    latest: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:team:plan-latest",
      tag: WS_METHODS.teamPlanLatest,
    }),
  };
}
