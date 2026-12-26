// team-layer: the skills library: team, personal and provider skills, and "New skill".
import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { ServerProviderSkill } from "@t3tools/contracts/server";
import { T, useGT } from "gt-react";
import { LockIcon, PlusIcon, SearchIcon } from "lucide-react";
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";

import { portableSkills } from "~/state/portableSkills";
import { useAtomCommand } from "~/state/use-atom-command";

import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { SaveSkillDialog } from "./SaveSkillDialog";
import { groupSkills } from "./skillDraft";
import { useSavePortableSkill } from "./useSavePortableSkill";

export interface SkillsManagerDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId | null;
}

/** Mounted only while open, so the library is fetched fresh each time. */
export function SkillsManagerDialog(props: SkillsManagerDialogProps) {
  return props.open ? (
    <SkillsManagerBody key={JSON.stringify([props.environmentId, props.projectId])} {...props} />
  ) : null;
}

type LoadState =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | { readonly status: "ready"; readonly skills: ReadonlyArray<ServerProviderSkill> };

function SkillsManagerBody({ onOpenChange, environmentId, projectId }: SkillsManagerDialogProps) {
  const gt = useGT();
  const list = useAtomCommand(portableSkills.list);
  const canSave = useAtomValue(portableSkills.save.permissionAtom(environmentId));
  const onSave = useSavePortableSkill(environmentId, projectId);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const load = (signal?: AbortSignal) =>
    list({ environmentId, input: projectId === null ? {} : { projectId } }, { signal }).then(
      (reply) => {
        if (signal?.aborted) return;
        setState(
          reply._tag === "Failure"
            ? { status: "failed" }
            : { status: "ready", skills: reply.value.skills },
        );
      },
    );

  const loadOnOpen = useEffectEvent(load);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Fetches the library from the server while the dialog is open.
  useEffect(() => {
    const controller = new AbortController();
    void loadOnOpen(controller.signal);
    return () => controller.abort();
  }, []);

  const groups = groupSkills(state.status === "ready" ? state.skills : [], query);

  return (
    <>
      <Dialog open onOpenChange={(next) => (next ? undefined : onOpenChange(false))}>
        <DialogPopup className="max-w-2xl" data-skills-manager="">
          <DialogHeader>
            <DialogTitle>
              <T>Skills</T>
            </DialogTitle>
            <DialogDescription>
              <T>
                Team skills live in this project's .team/skills folder and travel with git. Personal
                skills live in ~/.elbo/skills on this computer. To change or delete one, ask an AI
                in a chat, or open its folder.
              </T>
            </DialogDescription>
          </DialogHeader>
          <DialogPanel>
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <SearchIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <Input
                  type="search"
                  aria-label={gt`Search skills`}
                  placeholder={gt`Search skills`}
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                />
                {canSave ? (
                  <Button size="sm" onClick={() => setCreating(true)}>
                    <PlusIcon className="size-3.5" />
                    <T>New skill</T>
                  </Button>
                ) : null}
              </div>

              {state.status === "loading" ? (
                <p className="text-muted-foreground text-sm">
                  <T>Loading skills…</T>
                </p>
              ) : state.status === "failed" ? (
                <p role="alert" className="text-destructive text-sm">
                  <T>Could not load skills. Close this and try again.</T>
                </p>
              ) : (
                <div className="flex flex-col gap-5">
                  <SkillGroup title={<T>Team</T>} skills={groups.team} />
                  <SkillGroup title={<T>Personal</T>} skills={groups.personal} />
                  <SkillGroup title={<T>Provider</T>} skills={groups.provider} />
                </div>
              )}
            </div>
          </DialogPanel>
        </DialogPopup>
      </Dialog>
      <SaveSkillDialog
        open={creating}
        onOpenChange={setCreating}
        teamAvailable={projectId !== null}
        onSave={(draft) =>
          onSave(draft).then((refusal) => {
            if (refusal === null) void load();
            return refusal;
          })
        }
      />
    </>
  );
}

function SkillGroup({
  title,
  skills,
}: {
  readonly title: ReactNode;
  readonly skills: ReadonlyArray<ServerProviderSkill>;
}) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="flex items-center gap-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
        {title}
        <span className="tabular-nums">{skills.length}</span>
      </h3>
      {skills.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          <T>No skills here yet.</T>
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border/60 rounded-lg border border-border/70">
          {skills.map((skill) => (
            <li key={skill.name} className="flex min-w-0 items-start gap-3 px-3 py-2">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate font-mono text-sm">{skill.name}</span>
                {skill.description || skill.shortDescription ? (
                  <span className="line-clamp-2 text-muted-foreground text-xs">
                    {skill.shortDescription ?? skill.description}
                  </span>
                ) : null}
              </div>
              {skill.locked ? (
                <Badge variant="outline" className="shrink-0">
                  <LockIcon className="size-3" aria-hidden />
                  <T>Locked</T>
                </Badge>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
