/**
 * The team layer on a running server (fork-only, team/V2_PORT_PLAN.md): one
 * `team-layer:` line in `server.ts` adds it.
 *
 * Gives the server the team state (`TeamService`), each chat's cards, the
 * warning card's hold (`TeamChoices`), the team feed, "Ask" and notes for
 * `ws.ts` and the team tools, and starts the background work: the briefing resolver, the
 * guard, claim release, automatic notes, the stale-view line, waits, questions (and answers to
 * chats' questions),
 * pushed branches, merge checks and fixes, the warm-up and card cleanup.
 *
 * @module teamServerLayer
 */
import * as Layer from "effect/Layer";

import { TeamBriefingLive } from "../mcp/toolkits/team/briefing.ts";
import * as GitTeamService from "./state/GitTeamService.ts";
import { TeamAutoNotesLive } from "./TeamAutoNotes.ts";
import * as TeamCards from "./TeamCards.ts";
import * as TeamCardsCleanup from "./TeamCardsCleanup.ts";
import * as TeamChoices from "./TeamChoices.ts";
import { TeamClaimAutoReleaseLive } from "./TeamClaimAutoRelease.ts";
import * as TeamFeed from "./TeamFeed.ts";
import * as TeamCombineCheck from "./TeamCombineCheck.ts";
import * as TeamMergeCheck from "./TeamMergeCheck.ts";
import * as TeamReview from "./review/TeamReview.ts"; // team-layer
import * as TeamMergeFix from "./TeamMergeFix.ts";
import { TeamGuardLive } from "./TeamGuard.ts";
import { TeamPushedBranchesLive } from "./TeamPushedBranches.ts";
import * as TeamNotes from "./TeamNotes.ts";
import { TeamTaskProgressLive } from "./TeamTaskProgress.ts";
import * as TeamTasks from "./TeamTasks.ts";
import * as TeamQuestions from "./TeamQuestions.ts";
import { TeamStaleViewLive } from "./TeamStaleView.ts";
import { TeamWaitLive } from "./TeamWait.ts";
import * as TeamWarmup from "./TeamWarmup.ts";
import * as TeamSetup from "./setup/TeamSetup.ts";
import { ProblemReportEventsLive } from "./setup/ProblemReportEvents.ts";
import * as ProgramGuard from "./programGuard/ProgramGuard.ts";
import * as TeamPlanSave from "./planning/planSaveService.ts";
import * as TeamPlanning from "./planning/TeamPlanning.ts";
import * as TeamPlanShared from "./planning/TeamPlanShared.ts";
import * as TeamFinishLine from "./planning/TeamFinishLine.ts";
import * as TeamPlanPublish from "./planning/TeamPlanPublish.ts";
import * as TeamSortChats from "./sorting/TeamSortChats.ts";
import * as TeamProjectOverview from "./projects/TeamProjectOverview.ts";
import * as TeamCoordinators from "./projects/TeamCoordinators.ts";
import * as TeamShare from "./share/TeamShare.ts";
import * as TeamChatCopies from "./projects/TeamChatCopies.ts";
import * as TeamOpenedCopies from "./projects/TeamOpenedCopies.ts";
import * as TeamFreshChat from "./fresh/TeamFreshChat.ts";
import * as TeamChatQuestions from "./projects/TeamChatQuestions.ts";
import * as TeamOnboarding from "./onboarding/TeamOnboarding.ts";
import * as TeamLatest from "./onboarding/TeamLatest.ts";

export const layer = Layer.mergeAll(
  TeamBriefingLive,
  TeamClaimAutoReleaseLive,
  TeamAutoNotesLive,
  TeamGuardLive,
  ProgramGuard.layer,
  TeamStaleViewLive,
  TeamWaitLive,
  TeamPushedBranchesLive,
  TeamTaskProgressLive,
  TeamCardsCleanup.layer,
  TeamWarmup.layer,
  TeamFeed.layer,
  TeamPlanning.layer,
  TeamSortChats.layer,
  TeamProjectOverview.layer,
  TeamChatCopies.layer,
  TeamFreshChat.layer,
  TeamShare.layer,
  TeamChatQuestions.TeamChatQuestionsDeliveryLive,
  ProblemReportEventsLive,
).pipe(
  Layer.provideMerge(TeamChatQuestions.layer),
  Layer.provideMerge(TeamCoordinators.layer),
  Layer.provideMerge(TeamOpenedCopies.layer),
  Layer.provideMerge(TeamSetup.layer),
  Layer.provideMerge(TeamReview.layer),
  Layer.provideMerge(TeamMergeFix.layer),
  Layer.provideMerge(TeamCombineCheck.layer),
  Layer.provideMerge(TeamMergeCheck.layer),
  Layer.provideMerge(TeamQuestions.layer),
  Layer.provideMerge(TeamNotes.layer),
  Layer.provideMerge(TeamTasks.layer),
  Layer.provideMerge(TeamChoices.layer),
  Layer.provideMerge(TeamCards.layer),
  Layer.provideMerge(TeamPlanShared.layer),
  Layer.provideMerge(TeamPlanPublish.layer),
  Layer.provideMerge(TeamFinishLine.layer),
  Layer.provideMerge(TeamOnboarding.layer),
  Layer.provideMerge(TeamLatest.layer),
  Layer.provideMerge(TeamPlanSave.layer),
  Layer.provideMerge(GitTeamService.layer),
);
