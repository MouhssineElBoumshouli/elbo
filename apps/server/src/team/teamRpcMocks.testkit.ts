import * as Layer from "effect/Layer";

import * as TeamChoices from "./TeamChoices.ts";
import * as TeamFeed from "./TeamFeed.ts";
import * as TeamReview from "./review/TeamReview.ts"; // team-layer
import * as TeamMergeFix from "./TeamMergeFix.ts";
import * as TeamNotes from "./TeamNotes.ts";
import * as TeamTasks from "./TeamTasks.ts";
import * as TeamQuestions from "./TeamQuestions.ts";
import * as TeamLatest from "./onboarding/TeamLatest.ts";
import * as TeamOnboarding from "./onboarding/TeamOnboarding.ts";
import * as TeamFinishLine from "./planning/TeamFinishLine.ts";
import * as TeamPlanning from "./planning/TeamPlanning.ts";
import * as TeamPlanShared from "./planning/TeamPlanShared.ts";
import * as TeamProjectOverview from "./projects/TeamProjectOverview.ts";
import * as TeamCoordinators from "./projects/TeamCoordinators.ts";
import * as TeamShare from "./share/TeamShare.ts";
import * as TeamChatCopies from "./projects/TeamChatCopies.ts";
import * as TeamFreshChat from "./fresh/TeamFreshChat.ts";
import * as TeamSortChats from "./sorting/TeamSortChats.ts";
import * as TeamSetup from "./setup/TeamSetup.ts";

/** Empty stand-ins for the services the team RPC handlers in `ws.ts` need. */
export const layerTeamRpcMocks = Layer.mergeAll(
  Layer.mock(TeamFeed.TeamFeed)({}),
  Layer.mock(TeamChoices.TeamChoices)({}),
  Layer.mock(TeamQuestions.TeamQuestions)({}),
  Layer.mock(TeamNotes.TeamNotes)({}),
  Layer.mock(TeamTasks.TeamTasks)({}),
  Layer.mock(TeamReview.TeamReview)({}),
  Layer.mock(TeamMergeFix.TeamMergeFix)({}),
  Layer.mock(TeamSetup.TeamSetup)({}),
  Layer.mock(TeamPlanning.TeamPlanning)({}),
  Layer.mock(TeamSortChats.TeamSortChats)({}),
  Layer.mock(TeamProjectOverview.TeamProjectOverview)({}),
  Layer.mock(TeamCoordinators.TeamCoordinators)({}),
  Layer.mock(TeamShare.TeamShare)({}),
  Layer.mock(TeamChatCopies.TeamChatCopies)({}),
  Layer.mock(TeamFreshChat.TeamFreshChat)({}),
  Layer.mock(TeamPlanShared.TeamPlanShared)({}),
  Layer.mock(TeamFinishLine.TeamFinishLine)({}),
  Layer.mock(TeamOnboarding.TeamOnboarding)({}),
  Layer.mock(TeamLatest.TeamLatest)({}),
);
