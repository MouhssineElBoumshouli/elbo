// team-layer: naming a profile (with its picture and color) or a project made of chats, and the
// one place the sidebar's profile dialogs are drawn.
import type { SidebarProfile } from "@t3tools/contracts/sidebarProfiles";
import { useState } from "react";

import { cn, randomUUID } from "~/lib/utils";

import { Button } from "../../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../ui/dialog";
import { Input } from "../../ui/input";
import { moveChat, profileNameTaken, saveGroup, saveProfile } from "./profiles.logic";
import { nextLook, PROFILE_COLORS, PROFILE_ICONS } from "./profileLook";
import { changeProfiles, type ProfileDialog, useProfileDialog } from "./profileStore";
import { type SortableProject, SortChatsDialog } from "./SortChatsDialog";
import type { SidebarProfilesView } from "./useSidebarProfiles";

const MAX_NAME = 32;

export function ProfileDialogs(props: {
  readonly view: SidebarProfilesView;
  readonly projects: ReadonlyArray<SortableProject>;
}) {
  const { dialog, show } = useProfileDialog();
  const close = () => show(null);
  if (dialog === null) return null;
  if (dialog.kind === "sort") {
    return <SortChatsDialog view={props.view} projects={props.projects} onClose={close} />;
  }
  return dialog.kind === "profile" ? (
    <ProfileForm profile={dialog.profile} taken={props.view.state.profiles} onClose={close} />
  ) : (
    <GroupForm dialog={dialog} onClose={close} />
  );
}

function NameDialog(props: {
  readonly title: string;
  readonly about: string;
  readonly name: string;
  readonly example: string;
  readonly action: string;
  /** Why this name cannot be used, or null. */
  readonly problem?: (name: string) => string | null;
  readonly onSave: (name: string) => void;
  readonly onClose: () => void;
  readonly children?: React.ReactNode;
}) {
  const [name, setName] = useState(props.name);
  const problem = props.problem?.(name) ?? null;
  const ready = name.trim() !== "" && problem === null;
  return (
    <Dialog open onOpenChange={(open) => !open && props.onClose()}>
      <DialogPopup className="max-w-md">
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            if (!ready) return;
            props.onSave(name.trim());
            props.onClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>{props.title}</DialogTitle>
            <DialogDescription>{props.about}</DialogDescription>
          </DialogHeader>
          <DialogPanel>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Name
              <Input
                autoFocus
                maxLength={MAX_NAME}
                placeholder={props.example}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              {problem === null ? null : (
                <span role="alert" className="text-xs font-normal text-destructive">
                  {problem}
                </span>
              )}
            </label>
            {props.children}
          </DialogPanel>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={props.onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!ready}>
              {props.action}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}

function ProfileForm(props: {
  readonly profile: SidebarProfile | null;
  readonly taken: ReadonlyArray<SidebarProfile>;
  readonly onClose: () => void;
}) {
  const { profile } = props;
  const [look, setLook] = useState(() => profile ?? nextLook(props.taken));
  const { icon, color } = look;
  return (
    <NameDialog
      title={profile ? `Edit ${profile.name}` : "New profile"}
      about="A profile keeps one part of your life together. It only organizes chats; it doesn't change how the AI answers."
      name={profile?.name ?? ""}
      example="For example: Freelance"
      action={profile ? "Save" : "Make profile"}
      problem={(name) =>
        profileNameTaken({ profiles: props.taken }, { id: profile?.id ?? null, name })
          ? "You already have a profile with this name."
          : null
      }
      onClose={props.onClose}
      onSave={(name) =>
        changeProfiles((state) =>
          saveProfile(state, { id: profile?.id ?? randomUUID(), name, icon, color }),
        )
      }
    >
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Picture</legend>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(PROFILE_ICONS).map(([id, { label, icon: Icon }]) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-pressed={id === icon}
              onClick={() => setLook({ icon: id, color })}
              className={cn(
                "grid size-9 cursor-pointer place-items-center rounded-md border border-transparent text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                id === icon && "border-foreground/40 bg-accent text-foreground",
              )}
            >
              <Icon aria-hidden className="size-4.5" />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Color</legend>
        <div className="flex flex-wrap gap-2.5 p-1">
          {Object.entries(PROFILE_COLORS).map(([id, { label, value }]) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-pressed={id === color}
              onClick={() => setLook({ icon, color: id })}
              style={{ backgroundColor: value }}
              className={cn(
                "size-6 cursor-pointer rounded-full ring-offset-2 ring-offset-popover outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                id === color && "ring-2 ring-foreground/70",
              )}
            />
          ))}
        </div>
      </fieldset>
    </NameDialog>
  );
}

function GroupForm(props: {
  readonly dialog: Extract<ProfileDialog, { kind: "group" }>;
  readonly onClose: () => void;
}) {
  const { group, profileId, threadKey } = props.dialog;
  return (
    <NameDialog
      title={group ? "Rename project" : "New project"}
      about="Keeps chats about the same thing together. It has no folder on your computer."
      name={group?.name ?? ""}
      example="For example: Optimization class"
      action={group ? "Save" : "Make project"}
      onClose={props.onClose}
      onSave={(name) =>
        changeProfiles((state) => {
          const id = group?.id ?? randomUUID();
          const saved = saveGroup(state, { id, name, profileId });
          return threadKey === undefined ? saved : moveChat(saved, threadKey, profileId, id);
        })
      }
    />
  );
}
