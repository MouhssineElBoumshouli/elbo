// team-layer: "New plan from Mouhssine. Get it" on Team home (team/FINISH_LINE.md row 8). One click
// pulls a teammate's shared files in; when that can't be done cleanly it says why and changes nothing.
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamLatest } from "@t3tools/contracts/teamOnboarding";
import { useEffect, useState } from "react";

import { teamOnboarding } from "~/state/teamOnboarding";
import { useAtomCommand } from "~/state/use-atom-command";
import { Button } from "../../ui/button";
import { toastManager } from "../../ui/toast";
import { useOnboardingCall } from "./useOnboardingCall";

/** GitHub is asked again this often while Team home is open. */
const CHECK_EVERY_MS = 60_000;

export function TeamLatestBanner(props: {
  readonly environmentId: EnvironmentId;
  readonly projectId: ProjectId;
}) {
  const { environmentId, projectId } = props;
  const check = useAtomCommand(teamOnboarding.latest, { reportFailure: false });
  const getLatest = useAtomCommand(teamOnboarding.getLatest, { reportFailure: false });
  const { busy, call } = useOnboardingCall();
  const [latest, setLatest] = useState<TeamLatest | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- asks the server, which asks GitHub, for newer team files while the page is open
  useEffect(() => {
    let live = true;
    const ask = () =>
      void check({ environmentId, input: { projectId } }).then((result) => {
        if (live && result._tag === "Success") setLatest(result.value);
      });
    ask();
    const timer = setInterval(ask, CHECK_EVERY_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [check, environmentId, projectId]);

  const update = latest?.update ?? null;
  if (update === null) return null;

  const get = async () => {
    const next = await call(
      () => getLatest({ environmentId, input: { projectId } }),
      "Could not get the latest",
    );
    if (next === null) return;
    setLatest(next);
    toastManager.add({ type: "success", title: `Got ${update.from}'s changes` });
  };

  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-xl border border-info/40 bg-info/8 px-4 py-3 text-sm"
      data-team-latest
    >
      <span className="grow font-medium">{update.text}</span>
      {update.blocked === null ? (
        <Button size="sm" disabled={busy} onClick={() => void get()}>
          {busy ? "Getting…" : "Get it"}
        </Button>
      ) : (
        <p className="w-full text-xs text-warning-foreground">{update.blocked}</p>
      )}
    </div>
  );
}
