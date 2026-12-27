// team-layer: what "Save the plan" writes, folded away. Someone saving a plan wants to see their
// tasks; the files are there for whoever wants to check them.
import type { TeamPlanSavePreview } from "@t3tools/contracts/teamPlanning";
import { ChevronRightIcon } from "lucide-react";

import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../../ui/collapsible";

const FILE_STATUS: Record<TeamPlanSavePreview["files"][number]["status"], string> = {
  new: "new",
  changed: "changes",
  unchanged: "same",
};

export function PlanSaveFiles(props: { readonly preview: TeamPlanSavePreview }) {
  const { preview } = props;
  const count = preview.files.length;
  return (
    <Collapsible>
      <CollapsibleTrigger className="group -mx-1.5 flex items-center gap-1 rounded-md px-1.5 py-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <ChevronRightIcon className="size-4 transition-transform duration-150 group-data-[panel-open]:rotate-90 motion-reduce:transition-none" />
        {count === 1 ? "The file behind it" : `The ${count} files behind it`}
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div className="flex flex-col gap-2 pt-1 pl-5">
          <p className="break-words text-muted-foreground">In {preview.folder}</p>
          <ul className="space-y-0.5">
            {preview.files.map((file) => (
              <li key={file.path} className="flex gap-2">
                <span className="w-14 shrink-0 text-muted-foreground">
                  {FILE_STATUS[file.status]}
                </span>
                <span className="min-w-0">
                  <code className="break-all">{file.path}</code>
                  <span className="text-muted-foreground"> {file.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </CollapsiblePanel>
    </Collapsible>
  );
}
