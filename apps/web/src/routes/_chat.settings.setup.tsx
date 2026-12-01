// team-layer: Check my setup (team/WINDOWS_RELEASE_PLAN.md section 4a). `row` is the row a chat's
// "Fix it" opens at.
import { createFileRoute } from "@tanstack/react-router";

import { TeamSetupSettingsPanel } from "../components/team/setup/TeamSetupSettingsPanel";

export const Route = createFileRoute("/_chat/settings/setup")({
  validateSearch: (search: Record<string, unknown>): { row?: string } =>
    typeof search.row === "string" ? { row: search.row } : {},
  component: TeamSetupSettingsPanel,
});
