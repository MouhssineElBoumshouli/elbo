// team-layer: "Save the plan": shows exactly what will be written, writes only after the person
// confirms, then says where it went (team/PLANNING_FEATURE_PLAN.md section 7, slice 4).
import type { TeamPlanSavePreview } from "@t3tools/contracts/teamPlanning";

import { Button } from "../../ui/button";
import { Checkbox } from "../../ui/checkbox";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../ui/dialog";
import { PlanSaveFiles } from "./PlanSaveFiles";

const TASK_ACTION: Record<TeamPlanSavePreview["tasks"][number]["action"], string> = {
  create: "new",
  update: "changes",
  keep: "same",
  remove: "removed",
};

export function PlanSaveDialog(props: {
  readonly preview: TeamPlanSavePreview;
  readonly saving: boolean;
  readonly tellAgents: boolean;
  readonly onTellAgents: (tell: boolean) => void;
  /** Team projects: share for votes instead of deciding alone. */
  readonly share: boolean | null;
  /** Decisions nobody settled yet: only those are voted on. */
  readonly openDecisions: number;
  readonly onShare: (share: boolean) => void;
  readonly onSave: () => void;
  readonly onClose: () => void;
  readonly onOpenTasks: () => void;
}) {
  const { preview } = props;
  const taskCount = preview.tasks.filter((task) => task.action !== "remove").length;
  const mixed = new Set(preview.tasks.map((task) => task.action)).size > 1;
  const severalOwners = new Set(preview.tasks.map((task) => task.owner)).size > 1;
  const rulesChange = preview.rules.added.length + preview.rules.removed.length > 0;
  const writes =
    preview.files.some((file) => file.status !== "unchanged") ||
    rulesChange ||
    preview.tasks.some((task) => task.action !== "keep");
  return (
    <Dialog open onOpenChange={(open) => !open && !props.saving && props.onClose()}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{preview.saved ? "Plan saved" : "Save the plan"}</DialogTitle>
          <DialogDescription>
            {preview.saved
              ? props.tellAgents
                ? "Every new chat in this project follows it from now on."
                : "Its tasks are on the project's page."
              : writes
                ? "These become the tasks of this project. Nothing is saved until you say so."
                : "This plan is already saved. Saving again changes nothing."}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="flex flex-col gap-4 text-sm">
            <section aria-label="Tasks">
              <h3 className="mb-1.5 font-medium">
                {taskCount === 1 ? "1 task" : `${taskCount} tasks`}
              </h3>
              <ul className="space-y-1.5">
                {preview.tasks.map((task) => (
                  <li key={task.title} className="flex items-baseline gap-2">
                    <span className="min-w-0 grow">
                      {task.title}
                      {severalOwners && task.owner ? (
                        <span className="text-muted-foreground"> · {task.owner}</span>
                      ) : null}
                    </span>
                    {mixed ? (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {TASK_ACTION[task.action]}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
            {rulesChange || preview.held.length > 0 ? (
              <section aria-label="Rules for the AI">
                <h3 className="mb-1.5 font-medium">Rules the AI will follow</h3>
                <ul className="space-y-1">
                  {preview.rules.added.map((rule) => (
                    <li key={`add:${rule}`}>{rule}</li>
                  ))}
                  {preview.rules.removed.map((rule) => (
                    <li key={`remove:${rule}`} className="text-muted-foreground line-through">
                      {rule}
                    </li>
                  ))}
                  {preview.held.map((entry) => (
                    <li key={`held:${entry.rule}`} className="text-warning-foreground">
                      Not saved: {entry.rule} It says the opposite of your line "{entry.line}" in
                      AGENTS.md or CLAUDE.md. Push back on decision {entry.number}, or change that
                      line, then save again.
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {preview.kept.length > 0 ? (
              <section aria-label="Earlier decisions">
                <h3 className="mb-1.5 font-medium">Earlier decisions that still count</h3>
                <ul className="space-y-1 text-muted-foreground">
                  {preview.kept.map((entry) => (
                    <li key={entry.number}>{entry.title}</li>
                  ))}
                </ul>
              </section>
            ) : null}
            <PlanSaveFiles preview={preview} />
          </div>
        </DialogPanel>
        {preview.saved ? null : (
          <div className="px-6 pb-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={props.tellAgents}
                disabled={props.saving}
                onCheckedChange={props.onTellAgents}
              />
              Tell the AI about this plan, so every chat follows it
            </label>
            {props.share === null ? null : (
              <label className="mt-1 flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={props.share}
                  disabled={props.saving}
                  onCheckedChange={props.onShare}
                />
                {props.openDecisions === 0
                  ? "Share with the team: everyone gets the plan, its decisions and its tasks"
                  : "Share with the team: everyone can vote on the decisions still open, and you decide"}
              </label>
            )}
            {preview.share === null ? null : preview.share.blocked !== null ? (
              <p className="mt-1 text-xs text-warning-foreground" data-share-blocked>
                {preview.share.blocked}
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground" data-share-files>
                Saving also shares the plan with your team. Your other changes stay on this
                computer.
              </p>
            )}
          </div>
        )}
        <DialogFooter>
          {preview.saved ? (
            <>
              <Button variant="outline" onClick={props.onClose}>
                Close
              </Button>
              <Button onClick={props.onOpenTasks}>See the tasks</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={props.onClose}>
                Cancel
              </Button>
              <Button
                disabled={props.saving || !writes || (preview.share?.blocked ?? null) !== null}
                onClick={props.onSave}
              >
                {props.saving ? "Saving…" : "Save the plan"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
