// team-layer: "Send a copy" (PROJECTS_PLAN.md slice 3): send the text of a chat to one teammate,
// list the copies sent to this person in a project's team, and open one as a new chat here.
import { EnvironmentId, type ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import {
  TEAM_CHAT_COPY_DAYS,
  type TeamChatCopiesInput,
  type TeamChatCopiesResult,
  TeamChatCopyError,
  type TeamOpenChatCopyInput,
  type TeamOpenChatCopyResult,
  type TeamSendChatCopyInput,
  type TeamSendChatCopyResult,
} from "@t3tools/contracts/teamChatCopy";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import type * as Path from "effect/Path";

import * as ServerConfig from "../../config.ts";
import * as ServerEnvironment from "../../environment/ServerEnvironment.ts";
import { makeTeamResolver, openProjectTeam } from "../../mcp/toolkits/team/resolve.ts";
import { visibleConversationItems } from "../../orchestration-v2/ContextHandoffService.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import * as ProjectService from "../../project/ProjectService.ts";
import { TeamService } from "../TeamService.ts";
import { buildChatCopy, conversationMessages, copiesTo, summarizeChatCopy } from "./chatCopies.ts";
import { TeamOpenedCopies } from "./TeamOpenedCopies.ts";

const LISTED_COPIES = 20;
const NOTE_TITLE_CHARS = 80;

const copyNoteText = (title: string) => {
  const short =
    title.length > NOTE_TITLE_CHARS ? `${title.slice(0, NOTE_TITLE_CHARS - 1)}…` : title;
  return `I sent you a copy of my chat "${short}". Open it from the project page, under Shared with you.`;
};

export class TeamChatCopies extends Context.Service<
  TeamChatCopies,
  {
    readonly send: (
      input: TeamSendChatCopyInput,
    ) => Effect.Effect<TeamSendChatCopyResult, TeamChatCopyError>;
    readonly list: (
      input: TeamChatCopiesInput,
    ) => Effect.Effect<TeamChatCopiesResult, TeamChatCopyError>;
    readonly open: (
      input: TeamOpenChatCopyInput,
    ) => Effect.Effect<TeamOpenChatCopyResult, TeamChatCopyError>;
  }
>()("t3/team/projects/TeamChatCopies") {}

const fail = (detail: string) => new TeamChatCopyError({ detail });
const failWith = (detail: string) => () => fail(detail);

const make = Effect.gen(function* () {
  const teams = yield* TeamService;
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const projects = yield* ProjectService.ProjectService;
  const opened = yield* TeamOpenedCopies;
  const random = yield* SecureRandom.SecureRandom;
  const environmentId = yield* (yield* ServerEnvironment.ServerEnvironment).getEnvironmentId;
  const { resolve } = yield* makeTeamResolver;
  const fileContext = yield* Effect.context<
    FileSystem.FileSystem | Path.Path | ServerConfig.ServerConfig
  >();
  const nowIso = DateTime.now.pipe(Effect.map(DateTime.formatIso));

  /** The team a project is in, as this server's member; null when it is in none here. */
  const teamOfProject = Effect.fn("TeamChatCopies.teamOfProject")(function* (projectId: ProjectId) {
    const project = yield* projects
      .getById(projectId)
      .pipe(
        Effect.mapError(failWith("Could not read the project.")),
        Effect.flatMap(Effect.fromOption),
        Effect.mapError(failWith("This project is not open here.")),
      );
    const resolved = yield* openProjectTeam({
      workingFolder: project.workspaceRoot,
      projectRoot: project.workspaceRoot,
      projectName: project.title,
      // Copies act for no chat of this project; claims are not touched.
      thread: { environmentId: EnvironmentId.make("copy"), threadId: ThreadId.make("copy") },
    }).pipe(
      Effect.provideService(TeamService, teams),
      Effect.provide(fileContext),
      Effect.mapError((error) => fail(error.message)),
    );
    return resolved._tag === "InTeam" && !resolved.context.solo ? resolved.context : null;
  });

  const copiesToMe = Effect.fn("TeamChatCopies.copiesToMe")(function* (projectId: ProjectId) {
    const team = yield* teamOfProject(projectId);
    if (team === null) return [];
    const copies = yield* teams
      .listChatCopies(team.teamFile.teamId)
      .pipe(Effect.mapError(failWith("The team's copies could not be read.")));
    return copiesTo(copies, team.member.memberId);
  });

  const send = Effect.fn("TeamChatCopies.send")(function* (input: TeamSendChatCopyInput) {
    const resolved = yield* resolve({ environmentId, threadId: input.threadId }).pipe(
      Effect.mapError((error) => fail(error.message)),
    );
    if (resolved._tag === "NotInTeam") {
      return yield* fail("This chat is not in a team project, so there is no one to send it to.");
    }
    const { teamFile, member, solo } = resolved.context;
    if (solo) return yield* fail("You can send a copy only in a team project.");
    if (input.to === member.memberId) return yield* fail("You can't send a copy to yourself.");
    const members = yield* teams
      .listMembers(teamFile.teamId)
      .pipe(Effect.mapError(failWith("The team's members could not be read.")));
    const teammate = members.find((candidate) => candidate.memberId === input.to);
    if (teammate === undefined) return yield* fail("That person is not in this team.");

    const records = yield* orchestrator
      .getThreadRecords(input.threadId, ["runs", "attempts", "turnItems"])
      .pipe(Effect.mapError(failWith("This chat could not be read.")));
    const messages = conversationMessages(visibleConversationItems(records, records.turnItems));
    if (messages.length === 0) return yield* fail("This chat has no messages to send yet.");

    const copy = buildChatCopy({
      copyId: yield* random.uuidV4().pipe(Effect.orDie),
      from: member.memberId,
      fromName: member.displayName,
      to: teammate.memberId,
      title: records.thread.title,
      sentAt: yield* nowIso,
      messages,
    });
    yield* teams
      .saveChatCopy({ teamId: teamFile.teamId, memberId: member.memberId, copy })
      .pipe(Effect.mapError(failWith("The copy could not be saved. Try again.")));
    // A note is what tells them: the copies list is only read when the project page opens.
    yield* teams
      .writeNote({
        teamId: teamFile.teamId,
        memberId: member.memberId,
        to: teammate.memberId,
        text: copyNoteText(copy.title),
        forAgents: false,
      })
      .pipe(Effect.ignore({ log: true }));
    return { copyId: copy.copyId };
  });

  const list = Effect.fn("TeamChatCopies.list")(function* (input: TeamChatCopiesInput) {
    const copies = yield* copiesToMe(input.projectId);
    return { copies: copies.slice(0, LISTED_COPIES).map(summarizeChatCopy) };
  });

  const open = Effect.fn("TeamChatCopies.open")(function* (input: TeamOpenChatCopyInput) {
    const copies = yield* copiesToMe(input.projectId);
    const copy = copies.find((candidate) => candidate.copyId === input.copyId);
    if (copy === undefined) {
      return yield* fail(
        `This copy is no longer there. Copies are kept for ${TEAM_CHAT_COPY_DAYS} days.`,
      );
    }
    yield* opened.save(input.threadId, {
      copyId: copy.copyId,
      fromName: copy.fromName,
      title: copy.title,
      truncated: copy.truncated,
      messages: copy.messages,
    });
    return {};
  });

  return TeamChatCopies.of({ send, list, open });
});

export const layer = Layer.effect(TeamChatCopies, make);
