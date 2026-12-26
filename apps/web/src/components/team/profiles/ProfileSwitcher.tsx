// team-layer: the profile menu at the top of the sidebar. The button names the open profile in its
// color; the menu lists every profile, with how many chats wait in each, and the profile actions.
import type { SidebarProfile } from "@t3tools/contracts/sidebarProfiles";
import { CheckIcon, ChevronsUpDownIcon, LayersIcon } from "lucide-react";
import type { ReactNode } from "react";

import { ensureLocalApi } from "~/localApi";

import {
  Menu,
  MenuItem,
  MenuItemLabel,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from "../../ui/menu";
import { deleteProfile, shiftProfile, showProfile } from "./profiles.logic";
import { changeProfiles, useProfileDialog } from "./profileStore";
import { ProfileIcon, profileColor } from "./profileLook";
import type { SidebarProfilesView } from "./useSidebarProfiles";

const waitingText = (count: number) =>
  count === 1 ? "1 chat needs you" : `${count} chats need you`;

/** The profile's picture on a soft square of its color, like a workspace logo. */
function Badge(props: { readonly color: string; readonly children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="grid size-6 shrink-0 place-items-center rounded-md [&>svg]:size-3.5"
      style={{
        color: props.color,
        backgroundColor: `color-mix(in oklab, ${props.color} 18%, transparent)`,
      }}
    >
      {props.children}
    </span>
  );
}

function Waiting({ count }: { readonly count: number }) {
  if (count === 0) return null;
  return (
    <span
      className="ms-auto flex items-center gap-1.5 text-xs text-warning-foreground"
      aria-label={waitingText(count)}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-warning" />
      {count}
    </span>
  );
}

export function ProfileSwitcher({ view }: { readonly view: SidebarProfilesView }) {
  const { state, current, waiting } = view;
  const show = useProfileDialog((store) => store.show);
  const open = (id: string | null) => changeProfiles((saved) => showProfile(saved, id));
  const at = state.profiles.findIndex((profile) => profile.id === current?.id);
  const elsewhere = [...waiting].reduce(
    (sum, [id, count]) => (id === (current?.id ?? null) ? sum : sum + count),
    0,
  );
  const name = current?.name ?? "Everything";
  const color = current ? profileColor(current) : "var(--sidebar-muted-foreground)";
  return (
    <div className="mb-1">
      <Menu>
        <MenuTrigger
          render={
            <button
              type="button"
              aria-label={
                elsewhere > 0
                  ? `Profile: ${name}, ${waitingText(elsewhere)} elsewhere`
                  : `Profile: ${name}`
              }
              className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-1.5 text-start outline-none hover:bg-sidebar-row-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[popup-open]:bg-sidebar-row-hover"
            />
          }
        >
          <Badge color={color}>
            {current ? <ProfileIcon profile={current} /> : <LayersIcon />}
          </Badge>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-sidebar-foreground">
            {name}
          </span>
          {elsewhere > 0 ? (
            <span aria-hidden className="size-2 shrink-0 rounded-full bg-warning" />
          ) : null}
          <ChevronsUpDownIcon
            aria-hidden
            className="size-3.5 shrink-0 text-sidebar-muted-foreground"
          />
        </MenuTrigger>
        <MenuPopup align="start" className="min-w-60">
          {state.profiles.map((profile) => (
            <MenuItem key={profile.id} onClick={() => open(profile.id)}>
              <Badge color={profileColor(profile)}>
                <ProfileIcon profile={profile} />
              </Badge>
              <MenuItemLabel>{profile.name}</MenuItemLabel>
              <Waiting count={waiting.get(profile.id) ?? 0} />
              {current?.id === profile.id ? <CheckIcon aria-hidden className="size-4" /> : null}
            </MenuItem>
          ))}
          <MenuItem onClick={() => open(null)}>
            <Badge color="var(--muted-foreground)">
              <LayersIcon />
            </Badge>
            <MenuItemLabel>Everything</MenuItemLabel>
            <Waiting count={waiting.get(null) ?? 0} />
            {current === null ? <CheckIcon aria-hidden className="size-4" /> : null}
          </MenuItem>
          <MenuSeparator />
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
                <MenuItemLabel>Move {current.name} up</MenuItemLabel>
              </MenuItem>
              <MenuItem
                disabled={at === state.profiles.length - 1}
                onClick={() => changeProfiles((saved) => shiftProfile(saved, current.id, 1))}
              >
                <MenuItemLabel>Move {current.name} down</MenuItemLabel>
              </MenuItem>
              <MenuItem onClick={() => void confirmDeleteProfile(current)}>
                <MenuItemLabel>Delete {current.name}…</MenuItemLabel>
              </MenuItem>
            </>
          )}
        </MenuPopup>
      </Menu>
    </div>
  );
}

async function confirmDeleteProfile(profile: SidebarProfile) {
  const confirmed = await ensureLocalApi().dialogs.confirm(
    `Delete the profile "${profile.name}"?\nNo chat is deleted. Its chats stay under Everything.`,
  );
  if (confirmed) changeProfiles((saved) => deleteProfile(saved, profile.id));
}
