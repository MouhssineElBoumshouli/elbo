import type { RuntimeMode } from "@t3tools/contracts/providerPolicy";
import { T, Var } from "gt-react";
import { ArrowRightIcon, ShieldCheck } from "lucide-react";
import { teamAccessLabel } from "./TeamPermissionList";

export function TurnPermissions({
  current,
  next,
  onUndo,
}: {
  readonly current: RuntimeMode | undefined;
  readonly next: RuntimeMode;
  readonly onUndo: (mode: RuntimeMode) => void;
}) {
  if (!current || current === next) return null;
  return (
    <div
      role="status"
      data-elbo-turn-permissions=""
      className="mx-1 mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-xl border border-border/80 bg-background/95 px-3 py-2 text-xs shadow-xs"
    >
      <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden />
      <span className="text-muted-foreground">
        <T>
          Running with{" "}
          <strong className="font-semibold text-foreground">
            <Var>{teamAccessLabel(current)}</Var>
          </strong>
        </T>
      </span>
      <ArrowRightIcon className="size-3.5 shrink-0 text-muted-foreground/70" aria-hidden />
      <span className="text-muted-foreground">
        <T>
          Next turn{" "}
          <strong className="font-semibold text-foreground">
            <Var>{teamAccessLabel(next)}</Var>
          </strong>
        </T>
      </span>
      <button
        type="button"
        onClick={() => onUndo(current)}
        className="ms-auto cursor-pointer rounded-md border border-border/70 px-2 py-0.5 font-medium text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <T>Undo</T>
      </button>
    </div>
  );
}
