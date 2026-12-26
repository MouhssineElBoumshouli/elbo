// Handlers for Elbo's own requests, registered as one group in ws.ts so upstream's handler lists
// stay untouched. Scopes are in RpcAuthorization (test: auth/ChatGptRpcScopes.test.ts).
import { WS_METHODS } from "@t3tools/contracts/rpc";
import * as Effect from "effect/Effect";
import type * as RpcGroup from "effect/rpc/RpcGroup";

import type { TeamWsRpcGroup } from "../ws.ts";
import * as TeamFeed from "./TeamFeed.ts";
import * as TeamChoices from "./TeamChoices.ts";
import * as TeamQuestions from "./TeamQuestions.ts";
import * as TeamNotes from "./TeamNotes.ts";
import * as TeamTasks from "./TeamTasks.ts";
import * as TeamReview from "./review/TeamReview.ts";
import { makeSkillsRpcHandlers } from "../skills/skillsRpc.ts";
import * as TeamMergeFix from "./TeamMergeFix.ts";
import * as TeamSetup from "./setup/TeamSetup.ts";
import * as TeamPlanning from "./planning/TeamPlanning.ts";
import * as TeamSortChats from "./sorting/TeamSortChats.ts";
import * as TeamProjectOverview from "./projects/TeamProjectOverview.ts";
import * as TeamCoordinators from "./projects/TeamCoordinators.ts";
import * as TeamShare from "./share/TeamShare.ts";
import * as TeamChatCopies from "./projects/TeamChatCopies.ts";
import * as TeamFreshChat from "./fresh/TeamFreshChat.ts";
import * as TeamPlanShared from "./planning/TeamPlanShared.ts";
import * as TeamFinishLine from "./planning/TeamFinishLine.ts";
import * as TeamOnboarding from "./onboarding/TeamOnboarding.ts";
import * as TeamLatest from "./onboarding/TeamLatest.ts";

export const TEAM_WS_RPC_TAGS = [
  WS_METHODS.subscribeTeamFeed,
  WS_METHODS.teamChoose,
  WS_METHODS.teamAnswer,
  WS_METHODS.teamNote,
  WS_METHODS.teamTask,
  WS_METHODS.teamReviewStart,
  WS_METHODS.teamReviewGet,
  WS_METHODS.teamReviewCancel,
  WS_METHODS.skillsList,
  WS_METHODS.skillsSave,
  WS_METHODS.teamMergeFix,
  WS_METHODS.teamSetupFacts,
  WS_METHODS.teamSetupChoose,
  WS_METHODS.teamSortChats,
  WS_METHODS.teamProjectOverview,
  WS_METHODS.teamSetCoordinator,
  WS_METHODS.teamShare,
  WS_METHODS.teamShareStage,
  WS_METHODS.teamSendChatCopy,
  WS_METHODS.teamChatCopies,
  WS_METHODS.teamOpenChatCopy,
  WS_METHODS.teamWriteFreshNote,
  WS_METHODS.teamPlanAsk,
  WS_METHODS.teamPlanStart,
  WS_METHODS.subscribeTeamPlan,
  WS_METHODS.teamPlanStop,
  WS_METHODS.teamPlanPreviewSave,
  WS_METHODS.teamPlanDecide,
  WS_METHODS.teamPlanRetry,
  WS_METHODS.teamPlanLatest,
  WS_METHODS.teamPlanAct,
  WS_METHODS.teamFinishLine,
  WS_METHODS.teamSaveForLater,
  WS_METHODS.teamSetShipped,
  WS_METHODS.teamMakePreview,
  WS_METHODS.teamMake,
  WS_METHODS.teamInvite,
  WS_METHODS.teamJoinable,
  WS_METHODS.teamJoin,
  WS_METHODS.teamLatest,
  WS_METHODS.teamGetLatest,
  WS_METHODS.teamPlanPushBack,
  WS_METHODS.teamPlanSave,
] as const;

type TeamWsHandlers = RpcGroup.HandlersFrom<RpcGroup.Rpcs<typeof TeamWsRpcGroup>>;

export const teamWsHandlers = Effect.gen(function* () {
  const teamFeed = yield* TeamFeed.TeamFeed;
  const teamChoices = yield* TeamChoices.TeamChoices;
  const teamQuestions = yield* TeamQuestions.TeamQuestions;
  const teamNotes = yield* TeamNotes.TeamNotes;
  const teamTasks = yield* TeamTasks.TeamTasks;
  const teamReview = yield* TeamReview.TeamReview;
  const skillsRpc = yield* makeSkillsRpcHandlers();
  const teamMergeFix = yield* TeamMergeFix.TeamMergeFix;
  const teamSetup = yield* TeamSetup.TeamSetup;
  const teamSortChats = yield* TeamSortChats.TeamSortChats;
  const teamProjectOverview = yield* TeamProjectOverview.TeamProjectOverview;
  const teamCoordinators = yield* TeamCoordinators.TeamCoordinators;
  const teamShare = yield* TeamShare.TeamShare;
  const teamChatCopies = yield* TeamChatCopies.TeamChatCopies;
  const teamFreshChat = yield* TeamFreshChat.TeamFreshChat;
  const teamPlanning = yield* TeamPlanning.TeamPlanning;
  const teamPlanShared = yield* TeamPlanShared.TeamPlanShared;
  const teamFinishLine = yield* TeamFinishLine.TeamFinishLine;
  const teamOnboarding = yield* TeamOnboarding.TeamOnboarding;
  const teamLatest = yield* TeamLatest.TeamLatest;
  return {
    [WS_METHODS.subscribeTeamFeed]: (_input) => teamFeed.subscribe,
    [WS_METHODS.teamChoose]: (input) => teamChoices.choose(input),
    [WS_METHODS.teamAnswer]: (input) => teamQuestions.answer(input),
    [WS_METHODS.teamNote]: (input) => teamNotes.act(input),
    [WS_METHODS.teamTask]: (input) => teamTasks.act(input),
    [WS_METHODS.teamReviewStart]: (input) => teamReview.start(input),
    [WS_METHODS.teamReviewGet]: (input) => teamReview.get(input),
    [WS_METHODS.teamReviewCancel]: (input) => teamReview.cancel(input),
    [WS_METHODS.skillsList]: skillsRpc.list,
    [WS_METHODS.skillsSave]: skillsRpc.save,
    [WS_METHODS.teamMergeFix]: (input) => teamMergeFix.act(input),
    [WS_METHODS.teamSetupFacts]: (input) => teamSetup.facts(input),
    [WS_METHODS.teamSetupChoose]: (input) => teamSetup.choose(input),
    [WS_METHODS.teamSortChats]: (input) => teamSortChats.suggest(input),
    [WS_METHODS.teamProjectOverview]: (input) => teamProjectOverview.read(input),
    [WS_METHODS.teamSetCoordinator]: (input) => teamCoordinators.set(input),
    [WS_METHODS.teamShare]: (input) => teamShare.act(input),
    [WS_METHODS.teamShareStage]: (input) => teamShare.stage(input.threadId),
    [WS_METHODS.teamSendChatCopy]: (input) => teamChatCopies.send(input),
    [WS_METHODS.teamChatCopies]: (input) => teamChatCopies.list(input),
    [WS_METHODS.teamOpenChatCopy]: (input) => teamChatCopies.open(input),
    [WS_METHODS.teamWriteFreshNote]: (input) => teamFreshChat.writeNote(input),
    [WS_METHODS.teamPlanAsk]: (input) => teamPlanning.ask(input),
    [WS_METHODS.teamPlanStart]: (input) => teamPlanning.start(input),
    [WS_METHODS.subscribeTeamPlan]: (input) => teamPlanning.subscribe(input),
    [WS_METHODS.teamPlanStop]: (input) => teamPlanning.stop(input),
    [WS_METHODS.teamPlanPreviewSave]: (input) => teamPlanning.previewSave(input),
    [WS_METHODS.teamPlanDecide]: (input) => teamPlanning.decide(input),
    [WS_METHODS.teamPlanRetry]: (input) => teamPlanning.retry(input),
    [WS_METHODS.teamPlanLatest]: (input) => teamPlanning.latest(input),
    [WS_METHODS.teamPlanAct]: (input) => teamPlanShared.act(input),
    [WS_METHODS.teamFinishLine]: (input) => teamFinishLine.state(input.projectId),
    [WS_METHODS.teamSaveForLater]: (input) => teamFinishLine.saveForLater(input),
    [WS_METHODS.teamSetShipped]: (input) => teamFinishLine.setShipped(input),
    [WS_METHODS.teamMakePreview]: (input) => teamOnboarding.previewMake(input.projectId),
    [WS_METHODS.teamMake]: (input) => teamOnboarding.make(input.projectId),
    [WS_METHODS.teamInvite]: (input) => teamOnboarding.invite(input),
    [WS_METHODS.teamJoinable]: () => teamOnboarding.joinable,
    [WS_METHODS.teamJoin]: (input) => teamOnboarding.join(input),
    [WS_METHODS.teamLatest]: (input) => teamLatest.check(input.projectId),
    [WS_METHODS.teamGetLatest]: (input) => teamLatest.get(input.projectId),
    [WS_METHODS.teamPlanPushBack]: (input) => teamPlanShared.pushBack(input),
    [WS_METHODS.teamPlanSave]: (input) => teamPlanning.save(input),
  } satisfies TeamWsHandlers;
});
