// team-layer: Today / Team and Setup inside the phone's sidebar, where the left rail is hidden.
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { HouseIcon, ListChecksIcon, type LucideIcon, UsersIcon } from "lucide-react";

import { usePrimaryEnvironmentId } from "~/state/environments";

import { Button } from "../../ui/button";
import { useSidebar } from "../../ui/sidebar";
import { useTeamSetupRows } from "../setup/TeamSetupPanel";
import { useHomeTeam } from "../useOpenTeamProject";
import { TEAM_SETUP_PATH, teamRailActive, teamSetupNeedsText, teamWaitingText } from "./teamRail";

interface PlaceProps {
  readonly active: boolean;
  readonly onClick: () => void;
}

function Place(
  props: PlaceProps & {
    readonly label: string;
    readonly icon: LucideIcon;
    readonly dot: string | undefined;
  },
) {
  const Icon = props.icon;
  return (
    <Button
      variant={props.active ? "secondary" : "ghost"}
      aria-current={props.active ? "page" : undefined}
      className="min-w-0 flex-1"
      onClick={props.onClick}
    >
      <Icon aria-hidden />
      {props.label}
      {props.dot ? (
        <span className="size-2 rounded-full bg-warning">
          <span className="sr-only">{props.dot}</span>
        </span>
      ) : null}
    </Button>
  );
}

function SetupPlace(props: PlaceProps & { readonly environmentId: EnvironmentId }) {
  const { rows } = useTeamSetupRows(props.environmentId);
  return <Place {...props} label="Setup" icon={ListChecksIcon} dot={teamSetupNeedsText(rows)} />;
}

function SheetPlaces() {
  const navigate = useNavigate();
  const active = teamRailActive(useLocation({ select: (location) => location.pathname }));
  const environmentId = usePrimaryEnvironmentId();
  const { setOpenMobile } = useSidebar();
  const { target, projectTeam, isTeam } = useHomeTeam();
  return (
    <nav aria-label="Places" className="flex gap-1">
      <Place
        label={isTeam ? "Team" : "Today"}
        icon={isTeam ? UsersIcon : HouseIcon}
        active={active === "team"}
        dot={projectTeam == null ? undefined : (teamWaitingText(projectTeam) ?? undefined)}
        onClick={() => {
          setOpenMobile(false);
          void navigate({ to: "/team", search: target });
        }}
      />
      {environmentId === null ? null : (
        <SetupPlace
          environmentId={environmentId}
          active={active === "setup"}
          onClick={() => {
            setOpenMobile(false);
            void navigate({ to: TEAM_SETUP_PATH });
          }}
        />
      )}
    </nav>
  );
}

export function TeamSheetPlaces() {
  return useSidebar().isMobile ? <SheetPlaces /> : null;
}
