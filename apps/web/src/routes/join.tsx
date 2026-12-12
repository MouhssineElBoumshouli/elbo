// team-layer: "Join a team" (team/FINISH_LINE.md row 8).
import { createFileRoute, redirect } from "@tanstack/react-router";

import { JoinTeamPage } from "../components/team/onboarding/JoinTeamPage";
import { usePrimaryEnvironmentId } from "../state/environments";

export const Route = createFileRoute("/join")({
  beforeLoad: async ({ context }) => {
    if (
      context.authGateState.status !== "authenticated" &&
      context.authGateState.status !== "hosted-static"
    ) {
      throw redirect({ to: "/pair", replace: true });
    }
  },
  component: JoinRouteView,
});

function JoinRouteView() {
  const environmentId = usePrimaryEnvironmentId();
  if (environmentId === null) {
    return <p className="p-6 text-sm text-muted-foreground">Connect to your computer first.</p>;
  }
  return <JoinTeamPage environmentId={environmentId} />;
}
