// team-layer: "Version 1 is done" on Team home (Part D), once every task of the saved plan is done.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "../ui/button";
import { useFinishLine } from "./planning/useFinishLine";
import { versionCard } from "./planning/versionDone.logic";

export function TeamVersionDone(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
}) {
  const { environmentId, projectId } = props;
  const finishLine = useFinishLine(environmentId, projectId);
  const [notYet, setNotYet] = useState(false);
  const navigate = useNavigate();
  const card = versionCard(finishLine.state, notYet);
  if (card === null) return null;
  if (card === "shipped") {
    return (
      <p className="text-sm text-muted-foreground" data-team-version="shipped">
        Version 1 shipped on {finishLine.state?.shippedOn}.{" "}
        <Button
          size="xs"
          variant="ghost"
          disabled={finishLine.busy}
          onClick={() => void finishLine.setShipped(false)}
        >
          Not shipped yet
        </Button>
      </p>
    );
  }
  const later = finishLine.state?.ideas.length ?? 0;
  return (
    <section
      className="flex flex-col gap-2 rounded-xl border border-success/40 bg-success/8 px-4 py-3"
      data-team-version="done"
    >
      <h2 className="text-base font-medium">Version 1 is done</h2>
      <p className="text-sm text-muted-foreground">
        Every task in the plan is done. Check each "Done when" in .team/plan.md, then ship it.
        {later > 0 ? ` ${later} ${later === 1 ? "idea is" : "ideas are"} saved for later.` : ""}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={finishLine.busy}
          onClick={() => void finishLine.setShipped(true)}
        >
          Ship it
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void navigate({ to: "/plan", search: { environmentId, projectId } })}
        >
          Plan the next part
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setNotYet(true)}>
          Not yet
        </Button>
      </div>
    </section>
  );
}
