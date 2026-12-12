/**
 * team-layer: the left rail (team/WINDOWS_RELEASE_PLAN.md section 6): Chats, Team (Today when
 * solo), Setup with a dot while something needs the person, and Settings. Always the same four
 * places, words under the icons. Wide windows only; phones keep the sidebar sheet. Below
 * {@link NARROW_QUERY} the chat list folds away: "Chats" opens it and opening a chat folds it again.
 */
import { findProjectTeam } from "@t3tools/client-runtime/state/teamMarkers";
import {
  type EnvironmentId,
  teamDecisionsWaiting,
  teamDecisionsWaitingText,
} from "@t3tools/contracts";
import { useLocation, useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import {
  HouseIcon,
  ListChecksIcon,
  type LucideIcon,
  MessagesSquareIcon,
  SettingsIcon,
  UsersIcon,
} from "lucide-react";
import { memo, useEffect } from "react";

import { useHandleNewThread } from "~/hooks/useHandleNewThread";
import { useMediaQuery } from "~/hooks/useMediaQuery";
import { cn } from "~/lib/utils";
import { usePrimaryEnvironmentId } from "~/state/environments";
import { useTeamFeed } from "~/state/teamFeed";
import { resolveThreadRouteTarget } from "~/threadRoutes";

import { useSidebar } from "../../ui/sidebar";
import { ElboIcon } from "../look/ElboIcon";
import { useTeamSetupRows } from "../setup/TeamSetupPanel";
import { teamHomeTarget } from "../teamHomeTarget";
import { TEAM_SETUP_PATH, teamRailActive, teamSetupNeedsYou } from "./teamRail";

function RailButton(props: {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly active: boolean;
  readonly onClick: () => void;
  readonly dot?: string | undefined;
}) {
  const Icon = props.icon;
  return (
    <button
      type="button"
      aria-current={props.active ? "page" : undefined}
      onClick={props.onClick}
      data-team-rail-entry={props.label}
      className={cn(
        "relative flex w-15 cursor-pointer flex-col items-center gap-1 rounded-lg pt-2 pb-1.5 text-2xs font-medium text-muted-foreground outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        props.active && "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary",
      )}
    >
      {props.active ? (
        <span
          aria-hidden
          className="absolute -start-1.5 top-2.5 bottom-2.5 w-[3px] rounded-full bg-primary"
        />
      ) : null}
      <Icon aria-hidden className="size-5" strokeWidth={1.7} />
      {props.label}
      {props.dot ? (
        <span className="absolute end-3.5 top-1.5 size-2 rounded-full bg-warning ring-2 ring-sidebar">
          <span className="sr-only">{props.dot}</span>
        </span>
      ) : null}
    </button>
  );
}

/** The dot asks the server once per start; "Check again" on the page refreshes it. */
function SetupEntry(props: {
  readonly environmentId: EnvironmentId;
  readonly active: boolean;
  readonly onClick: () => void;
}) {
  const needsYou = teamSetupNeedsYou(useTeamSetupRows(props.environmentId).rows);
  return (
    <RailButton
      label="Setup"
      icon={ListChecksIcon}
      active={props.active}
      onClick={props.onClick}
      dot={
        needsYou === 0
          ? undefined
          : needsYou === 1
            ? "1 thing needs you"
            : `${needsYou} things need you`
      }
    />
  );
}

/** The chat "Chats" leads back to, kept across the rail's re-renders. */
let lastChatHref: string | null = null;

const NARROW_QUERY = "(max-width: 1099px)";
/** The list was open when the window got narrow, so it opens again when the window widens. */
let foldedOpenList = false;
/** "Chats" went to a chat on a narrow window, so the list opens when it gets there. */
let openListAfterNavigation = false;

export const TeamRail = memo(function TeamRail() {
  const navigate = useNavigate();
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const active = teamRailActive(pathname);
  const environmentId = usePrimaryEnvironmentId();
  const { open, setOpen } = useSidebar();
  const narrow = useMediaQuery(NARROW_QUERY);
  const { activeThread, activeDraftThread } = useHandleNewThread();
  const target = teamHomeTarget({
    thread: activeThread,
    draft: activeDraftThread,
    page: useSearch({ strict: false }),
  });
  const teams = useTeamFeed(target.environmentId ?? null);
  const projectTeam = findProjectTeam(teams, target.projectId ?? null)?.team;
  const isTeam = projectTeam?.solo === false;
  // team-layer: shared plan decisions waiting for this person (planning slice 6).
  const decisionsWaiting =
    projectTeam?.me == null
      ? null
      : teamDecisionsWaitingText(teamDecisionsWaiting(projectTeam.notes ?? [], projectTeam.me));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- remembers the last open chat from the router, so Chats leads back to it
  useEffect(() => {
    const record = () => {
      const params = router.state.matches.at(-1)?.params ?? {};
      if (resolveThreadRouteTarget(params) !== null) lastChatHref = router.state.location.href;
    };
    record();
    return router.subscribe("onResolved", record);
  }, [router]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- folds the chat list when the window gets narrow and reopens it when it widens
  useEffect(() => {
    if (narrow) {
      if (!open) return;
      foldedOpenList = true;
      setOpen(false);
    } else if (foldedOpenList) {
      foldedOpenList = false;
      setOpen(true);
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- reacts to the width only; the user may open the list while narrow
  }, [narrow]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- a narrow window folds the list again once a chat opens from it
  useEffect(() => {
    if (!narrow) return;
    return router.subscribe("onResolved", () => {
      setOpen(openListAfterNavigation);
      openListAfterNavigation = false;
    });
  }, [narrow, router, setOpen]);

  const openChats = () => {
    const leave = active !== "chats" || pathname === "/usage";
    if (narrow && open && !leave) {
      setOpen(false);
      return;
    }
    if (narrow && leave) openListAfterNavigation = true;
    else if (!open) setOpen(true);
    if (leave) void navigate({ href: lastChatHref ?? "/" });
  };

  return (
    <nav
      data-team-rail=""
      aria-label="Places"
      className="sticky top-0 z-20 hidden h-dvh w-(--team-rail-width) shrink-0 flex-col items-center gap-1 border-e border-sidebar-border bg-sidebar pt-3 pb-3 text-sidebar-foreground md:flex"
    >
      <ElboIcon aria-hidden className="mb-3 size-8" />
      <RailButton
        label="Chats"
        icon={MessagesSquareIcon}
        active={active === "chats"}
        onClick={openChats}
      />
      <RailButton
        label={isTeam ? "Team" : "Today"}
        icon={isTeam ? UsersIcon : HouseIcon}
        active={active === "team"}
        dot={decisionsWaiting ?? undefined}
        onClick={() => void navigate({ to: "/team", search: target })}
      />
      {environmentId === null ? null : (
        <SetupEntry
          environmentId={environmentId}
          active={active === "setup"}
          onClick={() => void navigate({ to: TEAM_SETUP_PATH })}
        />
      )}
      <span className="flex-1" />
      <RailButton
        label="Settings"
        icon={SettingsIcon}
        active={active === "settings"}
        onClick={() => void navigate({ to: "/settings" })}
      />
    </nav>
  );
});
