// team-layer: "Join a team" (team/FINISH_LINE.md row 8): invites waiting for you, repos shared with
// you, and a box for a link. One click accepts the invite, downloads the repo into Elbo projects
// and opens it as a team project.
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { TeamJoinable } from "@t3tools/contracts/teamOnboarding";
import { useNavigate } from "@tanstack/react-router";
import { UserPlusIcon } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";

import { isElectron } from "~/env";
import { teamOnboarding } from "~/state/teamOnboarding";
import { useAtomCommand } from "~/state/use-atom-command";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { ScrollArea } from "../../ui/scroll-area";
import { SidebarInset } from "../../ui/sidebar";
import { WorkspacePageContainer } from "../../WorkspacePageContainer";
import { WorkspacePageHeader } from "../../WorkspacePageHeader";
import { failureText } from "../failureToast";
import { useAddProjectFolder } from "./useAddProjectFolder";
import { useOnboardingCall } from "./useOnboardingCall";

export function JoinTeamPage(props: { readonly environmentId: EnvironmentId }) {
  const { environmentId } = props;
  const loadJoinable = useAtomCommand(teamOnboarding.joinable, { reportFailure: false });
  const join = useAtomCommand(teamOnboarding.join, { reportFailure: false });
  const addProjectFolder = useAddProjectFolder(environmentId);
  const navigate = useNavigate();
  const { busy, call } = useOnboardingCall();
  const [joinable, setJoinable] = useState<TeamJoinable | null>(null);
  const [link, setLink] = useState("");
  const [joining, setJoining] = useState<string | null>(null);

  const readJoinable = async (environmentId: EnvironmentId): Promise<TeamJoinable> => {
    const result = await loadJoinable({ environmentId, input: {} });
    return result._tag === "Success"
      ? result.value
      : {
          problem: `${failureText(result)} You can still paste a link below, or open this page again to retry.`,
          invites: [],
          repos: [],
        };
  };
  const readOnOpen = useEffectEvent(readJoinable);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- asks GitHub, through the server, what this person can join
  useEffect(() => {
    let live = true;
    void readOnOpen(environmentId).then((list) => {
      if (live) setJoinable(list);
    });
    return () => {
      live = false;
    };
  }, [environmentId]);

  const joinRepo = async (repo: string, invitationId: number | null) => {
    if (joining !== null) return;
    setJoining(repo);
    const downloaded = await call(
      () => join({ environmentId, input: { repo, invitationId } }),
      "Could not join the team",
    );
    // An invite accepted before a download that failed is used up: the list has to be asked again.
    if (downloaded === null) setJoinable(await readJoinable(environmentId));
    const added =
      downloaded === null
        ? null
        : await addProjectFolder(downloaded.workspaceRoot, downloaded.title);
    setJoining(null);
    if (added !== null) {
      await navigate({ to: "/team", search: { environmentId, projectId: added.ref.projectId } });
    }
  };

  const button = (repo: string, invitationId: number | null, label: string) => (
    <Button
      size="sm"
      variant="outline"
      disabled={busy || joining !== null}
      onClick={() => void joinRepo(repo, invitationId)}
    >
      {joining === repo ? "Downloading…" : label}
    </Button>
  );

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden">
      <WorkspacePageHeader electron={isElectron}>
        <span className="flex items-center gap-2 text-sm font-medium">
          <UserPlusIcon className="size-4" />
          Join a team
        </span>
      </WorkspacePageHeader>
      <ScrollArea className="min-h-0 flex-1">
        <WorkspacePageContainer>
          <h1 className="text-xl font-semibold">Join a team</h1>
          <p className="text-sm text-muted-foreground">
            Elbo downloads the team's project into Elbo projects and opens it. You need the GitHub
            sign-in from Setup.
          </p>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void joinRepo(link.trim(), null);
            }}
          >
            <Input
              className="min-w-0 flex-1"
              aria-label="A link to the team's project"
              placeholder="https://github.com/owner/project"
              value={link}
              onChange={(event) => setLink(event.target.value)}
            />
            <Button type="submit" disabled={busy || joining !== null || link.trim() === ""}>
              {joining === link.trim() ? "Downloading…" : "Join"}
            </Button>
          </form>
          {joinable === null ? (
            <p className="text-sm text-muted-foreground">Asking GitHub…</p>
          ) : joinable.problem !== null ? (
            <p className="text-sm text-warning-foreground">{joinable.problem}</p>
          ) : (
            <>
              <section
                className="flex flex-col gap-2"
                aria-label="Invites waiting for you"
                data-join-invites
              >
                <h2 className="text-sm font-medium">Invites waiting for you</h2>
                {joinable.invites.length === 0 ? (
                  <p className="text-xs text-muted-foreground">None right now.</p>
                ) : (
                  joinable.invites.map((invite) => (
                    <div key={invite.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="grow">
                        {invite.repo}
                        {invite.from ? (
                          <span className="text-muted-foreground"> · from {invite.from}</span>
                        ) : null}
                      </span>
                      {button(invite.repo, invite.id, "Accept and open")}
                    </div>
                  ))
                )}
              </section>
              <section className="flex flex-col gap-2" aria-label="Shared with you" data-join-repos>
                <h2 className="text-sm font-medium">Shared with you</h2>
                {joinable.repos.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No projects shared with you yet.</p>
                ) : (
                  joinable.repos.map((entry) => (
                    <div key={entry.repo} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="grow">{entry.repo}</span>
                      {button(entry.repo, null, "Open")}
                    </div>
                  ))
                )}
              </section>
            </>
          )}
        </WorkspacePageContainer>
      </ScrollArea>
    </SidebarInset>
  );
}
