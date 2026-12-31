// team-layer: `.team/later.md` on the plan page (Part D): ideas for after this version, kept out of
// the build. "Plan the next part" shows them here to pick from.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";

import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { useKeptText } from "../useKeptText";
import { useFinishLine } from "./useFinishLine";

export function PlanLater(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
}) {
  const finishLine = useFinishLine(props.environmentId, props.projectId);
  const [idea, setIdea] = useKeptText(`later:${props.projectId}`);
  const ideas = finishLine.state?.ideas ?? [];

  return (
    <section
      className="flex flex-col gap-2 rounded-xl border border-border/70 p-4"
      aria-label="Saved for later"
    >
      <h2 className="text-sm font-medium">Saved for later</h2>
      <p className="text-xs text-muted-foreground">
        Ideas for after this version. Nobody builds them now.
      </p>
      {ideas.length > 0 ? (
        <ul className="list-disc space-y-0.5 ps-5 text-sm">
          {ideas.map((saved) => (
            <li key={saved}>{saved}</li>
          ))}
        </ul>
      ) : null}
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void finishLine.saveForLater(idea).then((saved) => {
            if (saved) setIdea("");
          });
        }}
      >
        <Input
          className="min-w-0 flex-1"
          aria-label="An idea for later"
          placeholder="An idea for later"
          value={idea}
          onChange={(event) => setIdea(event.target.value)}
        />
        <Button type="submit" variant="outline" disabled={finishLine.busy || idea.trim() === ""}>
          Save for later
        </Button>
      </form>
    </section>
  );
}
