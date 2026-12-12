// team-layer: the team flow without a terminal, for the web client (team/FINISH_LINE.md row 8).
import { createTeamOnboardingAtoms } from "@t3tools/client-runtime/state/teamOnboarding";

import { connectionAtomRuntime } from "../connection/runtime";

export const teamOnboarding = createTeamOnboardingAtoms(connectionAtomRuntime);
