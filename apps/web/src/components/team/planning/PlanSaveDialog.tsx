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

const FILE_STATUS: Record<TeamPlanSavePreview["files"][number]["status"], string> = {
  new: "new",
  changed: "changes",
  unchanged: "same",
};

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
}) {
  const { preview } = props;
  const writes =
    preview.files.some((file) => file.status !== "unchanged") ||
    preview.rules.added.length + preview.rules.removed.length > 0 ||
    preview.tasks.some((task) => task.action !== "keep");
  return (
    <Dialog open onOpenChange={(open) => !open && !props.saving && props.onClose()}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{preview.saved ? "Plan saved" : "Save the plan"}</DialogTitle>
          <DialogDescription>
            {preview.saved
              ? `Saved in ${preview.folder}. Agents read the decisions and code rules from now on.`
              : writes
                ? `This is everything that will be written in ${preview.folder}. Nothing is written until you save.`
                : "This plan is already saved; saving again changes nothing."}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="flex flex-col gap-4 text-sm">
            <section aria-label="Files">
              <h3 className="mb-1 font-medium">Files</h3>
              <ul className="space-y-0.5">
                {preview.files.map((file) => (
                  <li key={file.path} className="flex gap-2">
                    <span className="w-16 shrink-0 text-muted-foreground">
                      {FILE_STATUS[file.status]}
                    </span>
                    <code className="truncate">{file.path}</code>
                    <span className="truncate text-muted-foreground">{file.detail}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section aria-label="Code rules">
              <h3 className="mb-1 font-medium">Code rules every agent follows</h3>
              {preview.rules.added.length + preview.rules.removed.length === 0 ? (
                <p className="text-muted-foreground">No change.</p>
              ) : (
                <ul className="space-y-0.5">
                  {preview.rules.added.map((rule) => (
                    <li key={`add:${rule}`}>+ {rule}</li>
                  ))}
                  {preview.rules.removed.map((rule) => (
                    <li key={`remove:${rule}`} className="text-muted-foreground line-through">
                      {rule}
                    </li>
                  ))}
                </ul>
              )}
              {preview.held.length > 0 ? (
                <ul className="mt-1 space-y-0.5 text-warning-foreground">
                  {preview.held.map((entry) => (
                    <li key={`held:${entry.rule}`}>
                      Not written: {entry.rule} It says the opposite of your line "{entry.line}" in
                      AGENTS.md or CLAUDE.md. Push back on decision {entry.number}, or change that
                      line, then save again.
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
            {preview.kept.length > 0 ? (
              <section aria-label="Earlier decisions">
                <h3 className="mb-1 font-medium">Earlier decisions that stay active</h3>
                <ul className="space-y-0.5 text-muted-foreground">
                  {preview.kept.map((entry) => (
                    <li key={entry.number}>
                      {entry.number} {entry.title}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section aria-label="Tasks">
              <h3 className="mb-1 font-medium">
                Tasks ({preview.tasks.filter((task) => task.action !== "remove").length})
              </h3>
              <ul className="space-y-0.5">
                {preview.tasks.map((task) => (
                  <li key={task.title} className="flex gap-2">
                    <span className="w-16 shrink-0 text-muted-foreground">
                      {TASK_ACTION[task.action]}
                    </span>
                    <span className="min-w-0">
                      {task.title}
                      <span className="text-muted-foreground">
                        {task.owner ? ` · ${task.owner}` : ""}
                        {task.paths.length > 0 ? ` · ${task.paths.join(", ")}` : ""}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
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
              Tell AI tools about this plan (AGENTS.md / CLAUDE.md)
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
                Saving also uploads only these files for your team, as one version:{" "}
                <span className="font-mono">{preview.share.paths.join(", ")}</span>. Your other
                changes stay on this computer.
              </p>
            )}
          </div>
        )}
        <DialogFooter>
          {preview.saved ? (
            <Button onClick={props.onClose}>Done</Button>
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
