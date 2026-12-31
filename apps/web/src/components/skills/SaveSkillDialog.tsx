// team-layer: save a workflow as a portable SKILL.md, for you or for the whole team.
import { T, useGT } from "gt-react";
import { Loader2Icon, LockIcon } from "lucide-react";
import { useId, useState } from "react";

import { useKeepTyped } from "../team/useKeepTyped";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogAction,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { Textarea } from "../ui/textarea";
import { Toggle, ToggleGroup } from "../ui/toggle-group";
import { isValidSkillName, type SkillDraft } from "./skillDraft";

export interface SaveSkillDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** False without a project: a team skill needs a repo to live in. */
  readonly teamAvailable: boolean;
  readonly initialName?: string;
  readonly initialDescription?: string;
  readonly initialBody?: string;
  /** Resolves to the server's reason when the save is refused, or null once saved. */
  readonly onSave: (draft: SkillDraft) => Promise<string | null>;
}

/** Mounted only while open, so every opening starts from the given draft. */
export function SaveSkillDialog(props: SaveSkillDialogProps) {
  return props.open ? <SaveSkillDialogBody {...props} /> : null;
}

function SaveSkillDialogBody({
  onOpenChange,
  teamAvailable,
  initialName = "",
  initialDescription = "",
  initialBody = "",
  onSave,
}: SaveSkillDialogProps) {
  const gt = useGT();
  const id = useId();
  const [scope, setScope] = useState<SkillDraft["scope"]>(teamAvailable ? "team" : "personal");
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [body, setBody] = useState(initialBody);
  const [locked, setLocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const typed = useKeepTyped();

  const nameInvalid = name !== "" && !isValidSkillName(name);
  const ready = isValidSkillName(name) && description.trim() !== "" && body.trim() !== "";
  const folderName = name || "name";
  const skillFile = `${scope === "team" ? ".team" : "~/.elbo"}/skills/${folderName}/SKILL.md`;

  const save = () => {
    setSaving(true);
    setError(null);
    void onSave({ scope, name, description, body, locked }).then(
      (refusal) => {
        setSaving(false);
        if (refusal === null) onOpenChange(false);
        else setError(refusal);
      },
      (cause: unknown) => {
        setSaving(false);
        setError(cause instanceof Error ? cause.message : String(cause));
      },
    );
  };

  return (
    <Dialog
      open
      onOpenChange={(next, { reason }) => {
        if (!next && !saving && !typed.keepsOpen(reason)) onOpenChange(false);
      }}
    >
      <DialogPopup
        className="max-w-xl"
        showCloseButton={!saving}
        data-save-skill-dialog=""
        {...typed.popup}
      >
        <DialogHeader>
          <DialogTitle>
            <T>Save as skill</T>
          </DialogTitle>
          <DialogDescription>
            <T>Type $name to use a skill. If names overlap, use $team:name or $personal:name.</T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (ready && !saving) save();
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label>
                <T>Who can use it</T>
              </Label>
              <ToggleGroup
                aria-label={gt`Who can use it`}
                value={[scope]}
                onValueChange={(next) => {
                  const value = next[0];
                  if (value === "team" || value === "personal") setScope(value);
                }}
              >
                <Toggle value="team" disabled={!teamAvailable}>
                  <T>Team</T>
                </Toggle>
                <Toggle value="personal">
                  <T>Just me</T>
                </Toggle>
              </ToggleGroup>
              <p className="font-mono text-muted-foreground text-xs">{skillFile}</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-name`}>
                <T>Name</T>
              </Label>
              <Input
                id={`${id}-name`}
                value={name}
                placeholder="release-notes"
                aria-invalid={nameInvalid || undefined}
                aria-describedby={`${id}-name-hint`}
                onChange={(event) => setName(event.currentTarget.value.toLowerCase())}
              />
              <p
                id={`${id}-name-hint`}
                className={
                  nameInvalid ? "text-destructive text-xs" : "text-muted-foreground text-xs"
                }
              >
                <T>
                  Lowercase letters, digits and dashes, up to 64 characters. Include at least one
                  letter.
                </T>
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-description`}>
                <T>Description</T>
              </Label>
              <Input
                id={`${id}-description`}
                value={description}
                placeholder={gt`When to use this skill`}
                onChange={(event) => setDescription(event.currentTarget.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-body`}>
                <T>Instructions</T>
              </Label>
              <Textarea
                id={`${id}-body`}
                value={body}
                rows={8}
                placeholder={gt`Steps the agent should follow, in Markdown`}
                onChange={(event) => setBody(event.currentTarget.value)}
              />
            </div>

            <div className="flex items-center gap-2.5">
              <Switch id={`${id}-locked`} checked={locked} onCheckedChange={setLocked} />
              <LockIcon className="size-3.5 text-muted-foreground" aria-hidden />
              <Label htmlFor={`${id}-locked`}>
                <T>Lock it so saves from Elbo cannot change it</T>
              </Label>
            </div>

            {error !== null ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/35 bg-destructive/8 px-3 py-2 text-sm"
              >
                {error}
              </p>
            ) : null}
            <button type="submit" hidden />
          </form>
        </DialogPanel>
        <DialogFooter>
          <Button size="sm" variant="ghost" disabled={saving} onClick={() => onOpenChange(false)}>
            <T>Cancel</T>
          </Button>
          <DialogAction size="sm" disabled={!ready || saving} onClick={save}>
            {saving ? <Loader2Icon className="size-3.5 animate-spin" aria-hidden /> : null}
            <T>Save skill</T>
          </DialogAction>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
