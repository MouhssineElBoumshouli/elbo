// team-layer: "Save as skill" on an assistant response.
import { useAtomValue } from "@effect/atom-react";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { T, useGT } from "gt-react";
import { BookmarkPlusIcon } from "lucide-react";
import { useState } from "react";

import { useThreadShell } from "~/state/entities";
import { portableSkills } from "~/state/portableSkills";

import { useIsRealProject } from "../team/useIsRealProject";
import { Button } from "../ui/button";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { SaveSkillDialog } from "./SaveSkillDialog";
import { suggestSkillName } from "./skillDraft";
import { useSavePortableSkill } from "./useSavePortableSkill";

export function SaveAsSkillButton({
  threadRef,
  text,
}: {
  readonly threadRef: ScopedThreadRef;
  readonly text: string;
}) {
  const gt = useGT();
  const [open, setOpen] = useState(false);
  const allowed = useAtomValue(portableSkills.save.permissionAtom(threadRef.environmentId));
  const threadProjectId = useThreadShell(threadRef)?.projectId;
  const isReal = useIsRealProject(threadRef.environmentId, threadProjectId);
  const projectId = isReal && threadProjectId !== undefined ? threadProjectId : null;
  const onSave = useSavePortableSkill(threadRef.environmentId, projectId);
  if (!allowed) return null;
  const firstLine =
    text
      .trim()
      .split("\n", 1)[0]
      ?.replace(/^#+\s*/, "") ?? "";

  return (
    <>
      <SharedTooltipTrigger
        render={
          <Button
            type="button"
            size="icon-xs"
            variant="ghost-muted"
            aria-label={gt`Save as skill`}
            onClick={() => setOpen(true)}
          />
        }
        label={
          <>
            <T>Save as skill</T>
          </>
        }
      >
        <BookmarkPlusIcon className="size-3" />
      </SharedTooltipTrigger>
      <SaveSkillDialog
        open={open}
        onOpenChange={setOpen}
        teamAvailable={projectId !== null}
        initialName={suggestSkillName(firstLine)}
        initialDescription={firstLine.slice(0, 160)}
        initialBody={text}
        onSave={onSave}
      />
    </>
  );
}
