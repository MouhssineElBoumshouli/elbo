// team-layer: what the person wrote before a plan exists, kept in this browser until the plan is
// started; the run keeps the answers after that.
import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import type { TeamFeedTeam } from "@t3tools/contracts/teamFeed";
import { useState } from "react";

import { answersFromJson, emptyAnswers, type PlanAnswers } from "./planAnswers.logic";

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export function usePlanDraft(projectId: ProjectId, team: TeamFeedTeam | undefined) {
  const key = `elbo:plan-answers:${projectId}`;
  const me = team?.members.find((member) => member.memberId === team.me);
  const members = team === undefined || team.solo ? null : team.members;
  const people =
    members === null
      ? [{ name: me?.displayName ?? "You", memberId: me?.memberId ?? null, skills: "", hours: "" }]
      : members.map((member) => ({
          name: member.displayName,
          memberId: member.memberId,
          skills: "",
          hours: "",
        }));
  const [written, setWritten] = useState<string | null>(() => read(key));
  // Until something is written the team shows as it is now, also when it loads after the page.
  const answers = answersFromJson(written, emptyAnswers(people));

  const setAnswers = (next: PlanAnswers) => {
    const json = JSON.stringify(next);
    setWritten(json);
    try {
      localStorage.setItem(key, json);
    } catch {}
  };
  const clear = () => {
    try {
      localStorage.removeItem(key);
    } catch {}
  };
  return { answers, setAnswers, clear, lead: me?.displayName ?? null };
}

export type PlanDraft = ReturnType<typeof usePlanDraft>;
