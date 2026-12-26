// team-layer: the save call behind SaveSkillDialog, with the server's refusal as text.
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";

import { portableSkills } from "~/state/portableSkills";
import { useAtomCommand } from "~/state/use-atom-command";

import type { SkillDraft } from "./skillDraft";

function failureText(failure: unknown): string {
  if (typeof failure === "object" && failure !== null && "detail" in failure) {
    return String(failure.detail);
  }
  return failure instanceof Error ? failure.message : String(failure);
}

export function useSavePortableSkill(environmentId: EnvironmentId, projectId: ProjectId | null) {
  const save = useAtomCommand(portableSkills.save, { reportFailure: false });
  return (draft: SkillDraft): Promise<string | null> =>
    save({
      environmentId,
      input: { ...draft, ...(projectId === null ? {} : { projectId }) },
    }).then((reply) =>
      reply._tag === "Failure" ? failureText(squashAtomCommandFailure(reply)) : null,
    );
}
