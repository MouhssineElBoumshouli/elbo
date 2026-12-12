// team-layer: under each AI on Welcome, one plain line on what it needs (a paid plan, a free
// account, a key), and OpenCode's title as a person without a paid plan looks for it.
import { teamAgentPlanLine } from "@t3tools/shared/teamAgentPlans";

export function TeamAgentPlanLine(props: { readonly driver: string }) {
  const line = teamAgentPlanLine(props.driver);
  if (line === null) return null;
  return (
    <div className="text-xs leading-relaxed text-muted-foreground" data-team-agent-plan>
      {line}
    </div>
  );
}
