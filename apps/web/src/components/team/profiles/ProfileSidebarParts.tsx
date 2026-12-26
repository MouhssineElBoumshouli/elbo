// team-layer: the small rows profiles add to the sidebar list: section names, "a chat needs you in
// another profile", and the offer to set profiles up.
import { PlusIcon, XIcon } from "lucide-react";

import { Button } from "../../ui/button";
import { Menu, MenuItem, MenuItemLabel, MenuPopup, MenuTrigger } from "../../ui/menu";
import { profileById, showProfile } from "./profiles.logic";
import { changeProfiles, useProfileDialog } from "./profileStore";
import type { SidebarProfilesView } from "./useSidebarProfiles";

/** Fewer chats than this fit on one screen without profiles. */
const INVITE_FROM = 8;

export function ProfileSection(props: {
  readonly label: string;
  /** A count beside the name, in the color of what it counts. */
  readonly count?: { readonly value: number; readonly className: string };
  /** Set where a project can be added. */
  readonly add?: { readonly profileId: string; readonly onAddFolder: () => void };
}) {
  const show = useProfileDialog((store) => store.show);
  const { add } = props;
  return (
    <li className="mt-3 flex h-7 list-none items-center justify-between ps-(--sidebar-row-content-inset) pe-1 text-xs font-medium text-sidebar-muted-foreground first:mt-0">
      <span className="flex items-center gap-2">
        <span>{props.label}</span>
        {props.count ? (
          <span className={`tabular-nums ${props.count.className}`}>{props.count.value}</span>
        ) : null}
      </span>
      {add ? (
        <Menu>
          <MenuTrigger
            render={<Button size="icon-xs" variant="ghost-muted" aria-label="Add a project" />}
          >
            <PlusIcon />
          </MenuTrigger>
          <MenuPopup align="end">
            <MenuItem
              onClick={() => show({ kind: "group", group: null, profileId: add.profileId })}
            >
              <MenuItemLabel>Project for chats…</MenuItemLabel>
            </MenuItem>
            <MenuItem onClick={add.onAddFolder}>
              <MenuItemLabel>Project with a folder…</MenuItemLabel>
            </MenuItem>
          </MenuPopup>
        </Menu>
      ) : null}
    </li>
  );
}

/** Chats that need the person where they are not looking; opens that profile. */
export function WaitingElsewhere({ view }: { readonly view: SidebarProfilesView }) {
  const { state, current, waiting } = view;
  if (current === null) return null;
  return [...waiting]
    .filter(([id]) => id !== current.id)
    .map(([id, count]) => (
      <li key={id ?? "none"} className="list-none">
        <button
          type="button"
          onClick={() => changeProfiles((saved) => showProfile(saved, id))}
          className="flex min-h-8 w-full cursor-pointer items-center gap-2.5 rounded-(--control-radius) px-(--sidebar-row-content-inset) text-left text-xs text-sidebar-muted-foreground outline-none hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-warning" />
          {count === 1 ? "1 chat needs you" : `${count} chats need you`}{" "}
          {id === null ? "outside your profiles" : `in ${profileById(state, id)?.name}`}
        </button>
      </li>
    ));
}

export function ProfilesInvite({ view }: { readonly view: SidebarProfilesView }) {
  const show = useProfileDialog((store) => store.show);
  if (view.on || view.state.inviteDismissed || view.roots.length < INVITE_FROM) return null;
  return (
    <section
      aria-label="Profiles"
      className="relative mb-3 rounded-lg border border-sidebar-border p-3 text-sm"
    >
      <p className="pe-6 font-medium text-sidebar-foreground">Too many chats in one list?</p>
      <p className="mt-0.5 mb-2.5 text-xs text-sidebar-muted-foreground">
        Split them into profiles, such as School and Personal.
      </p>
      <Button size="sm" variant="outline" onClick={() => show({ kind: "sort" })}>
        Set up profiles
      </Button>
      <Button
        size="icon-xs"
        variant="ghost-muted"
        aria-label="Hide this"
        className="absolute end-1.5 top-1.5"
        onClick={() => changeProfiles((state) => ({ ...state, inviteDismissed: true }))}
      >
        <XIcon />
      </Button>
    </section>
  );
}

/** "Needs you" and "Running", the two parts of the chats on top. */
export const NowSection = (props: {
  readonly kind: "waiting" | "running";
  readonly count: number;
}) =>
  props.kind === "waiting" ? (
    <ProfileSection
      label="Needs you"
      count={{ value: props.count, className: "text-warning-foreground" }}
    />
  ) : (
    <ProfileSection label="Running" count={{ value: props.count, className: "text-info" }} />
  );

export const ProjectsSection = (props: {
  readonly profileId: string;
  readonly onAddFolder: () => void;
}) => <ProfileSection label="Projects" add={props} />;
