// team-layer: the profile tabs at the top of the sidebar. The open one shows its name; a dot marks
// a profile where a chat waits for the person.
import type { SidebarProfile } from "@t3tools/contracts";
import { EllipsisIcon, LayersIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "~/lib/utils";
import { ensureLocalApi } from "~/localApi";

import { Button } from "../../ui/button";
import {
  Menu,
  MenuItem,
  MenuItemLabel,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "../../ui/menu";
import { SharedTooltipTrigger } from "../../ui/shared-tooltip";
import { deleteProfile, shiftProfile, showProfile } from "./profiles.logic";
import { changeProfiles, useProfileDialog } from "./profileStore";
import { ProfileIcon, profileColor } from "./profileLook";
import type { SidebarProfilesView } from "./useSidebarProfiles";

function Tab(props: {
  readonly name: string;
  readonly open: boolean;
  readonly waiting: number;
  readonly color: string;
  readonly icon: ReactNode;
  readonly onOpen: () => void;
}) {
  const waiting = !props.open && props.waiting > 0;
  return (
    <SharedTooltipTrigger
      render={
        <button
          type="button"
          aria-pressed={props.open}
          aria-label={waiting ? `${props.name}, ${waitingText(props.waiting)}` : props.name}
          onClick={props.onOpen}
          ref={
            props.open
              ? (tab) => tab?.scrollIntoView?.({ inline: "nearest", block: "nearest" })
              : undefined
          }
          className={cn(
            "relative flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-md px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            props.open
              ? "max-w-40 min-w-0 font-medium text-sidebar-foreground"
              : "text-sidebar-muted-foreground hover:bg-sidebar-row-hover [&>svg]:opacity-75 [&>svg]:hover:opacity-100",
          )}
        />
      }
      label={
        props.open
          ? props.name
          : waiting
            ? `${props.name}: ${waitingText(props.waiting)}`
            : props.name
      }
    >
      {props.icon}
      {props.open ? <span className="truncate">{props.name}</span> : null}
      {props.open ? (
        <span
          aria-hidden
          className="absolute inset-x-2 -bottom-1 h-0.5 rounded-full"
          style={{ backgroundColor: props.color }}
        />
      ) : null}
      {waiting ? (
        <span
          aria-hidden
          className="absolute end-1 top-1 size-2 rounded-full bg-warning ring-2 ring-sidebar"
        />
      ) : null}
    </SharedTooltipTrigger>
  );
}

const waitingText = (count: number) =>
  count === 1 ? "1 chat needs you" : `${count} chats need you`;

export function ProfileTabs({ view }: { readonly view: SidebarProfilesView }) {
  const { state, current, waiting } = view;
  const open = (id: string | null) => changeProfiles((saved) => showProfile(saved, id));
  return (
    <div className="mb-2 flex items-center gap-1 border-b border-sidebar-border pb-1">
      <div
        role="group"
        aria-label="Profiles"
        className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto pb-1 -mb-1 [scrollbar-width:none]"
      >
        <Tab
          name="Everything"
          open={current === null}
          waiting={waiting.get(null) ?? 0}
          color="var(--sidebar-muted-foreground)"
          icon={<LayersIcon aria-hidden className="size-4 shrink-0" />}
          onOpen={() => open(null)}
        />
        {state.profiles.map((profile) => (
          <Tab
            key={profile.id}
            name={profile.name}
            open={current?.id === profile.id}
            waiting={waiting.get(profile.id) ?? 0}
            color={profileColor(profile)}
            icon={<ProfileIcon profile={profile} />}
            onOpen={() => open(profile.id)}
          />
        ))}
      </div>
      <ProfilesMenu current={current} profiles={state.profiles} />
    </div>
  );
}

function ProfilesMenu(props: {
  readonly current: SidebarProfile | null;
  readonly profiles: ReadonlyArray<SidebarProfile>;
}) {
  const { current, profiles } = props;
  const show = useProfileDialog((store) => store.show);
  const at = profiles.findIndex((profile) => profile.id === current?.id);
  return (
    <Menu>
      <MenuTrigger
        render={<Button size="icon-xs" variant="ghost-muted" aria-label="Change profiles" />}
      >
        <EllipsisIcon />
      </MenuTrigger>
      <MenuPopup align="end">
        <MenuItem onClick={() => show({ kind: "profile", profile: null })}>
          <MenuItemLabel>New profile…</MenuItemLabel>
        </MenuItem>
        <MenuItem onClick={() => show({ kind: "sort" })}>
          <MenuItemLabel>Sort chats into profiles…</MenuItemLabel>
        </MenuItem>
        {current === null ? null : (
          <>
            <MenuSeparator />
            <MenuItem onClick={() => show({ kind: "profile", profile: current })}>
              <MenuItemLabel>Edit {current.name}…</MenuItemLabel>
            </MenuItem>
            <MenuItem
              disabled={at === 0}
              onClick={() => changeProfiles((saved) => shiftProfile(saved, current.id, -1))}
            >
              <MenuItemLabel>Move {current.name} left</MenuItemLabel>
            </MenuItem>
            <MenuItem
              disabled={at === profiles.length - 1}
              onClick={() => changeProfiles((saved) => shiftProfile(saved, current.id, 1))}
            >
              <MenuItemLabel>Move {current.name} right</MenuItemLabel>
            </MenuItem>
            <MenuItem onClick={() => void confirmDeleteProfile(current)}>
              <MenuItemLabel>Delete {current.name}…</MenuItemLabel>
            </MenuItem>
          </>
        )}
      </MenuPopup>
    </Menu>
  );
}

async function confirmDeleteProfile(profile: SidebarProfile) {
  const confirmed = await ensureLocalApi().dialogs.confirm(
    `Delete the profile "${profile.name}"?\nNo chat is deleted. Its chats stay under Everything.`,
  );
  if (confirmed) changeProfiles((saved) => deleteProfile(saved, profile.id));
}
