// team-layer: "Ask a question" (PROJECTS_PLAN.md slice 4). `team_ask_teammate` records each question
// here, in `<stateDir>/team/chat-questions.json`; the delivery loop brings the asked person's first
// reply back into the asking chat as a message, then forgets the question. Kept in a file, so an
// answer that came while this computer was off arrives on the next start.
import { CommandId, MessageId } from "@t3tools/contracts/baseSchemas";
import type { TeamId } from "@t3tools/contracts/team";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Schedule from "effect/Schedule";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";

import * as ServerConfig from "../../config.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import * as ThreadManagementService from "../../orchestration-v2/ThreadManagementService.ts";
import { forkParked } from "../../serverActivation.ts";
import * as TeamService from "../TeamService.ts";
import {
  answerMessage,
  answerSummary,
  closedMessage,
  closedSummary,
  type ChatQuestion,
  type ChatQuestions,
  chatQuestionState,
  decodeChatQuestions,
  encodeChatQuestions,
  withChatQuestion,
  withoutChatQuestion,
} from "./chatQuestions.ts";

const DELIVERY_INTERVAL = "15 seconds";

export class TeamChatQuestions extends Context.Service<
  TeamChatQuestions,
  {
    /** Never fails: a question the file could not take is still delivered until a restart. */
    readonly record: (noteId: string, question: ChatQuestion) => Effect.Effect<void>;
    readonly pending: Effect.Effect<ChatQuestions>;
    readonly forget: (noteId: string) => Effect.Effect<void>;
  }
>()("t3/team/projects/TeamChatQuestions") {}

const make = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const config = yield* ServerConfig.ServerConfig;
  const filePath = path.join(config.stateDir, "team", "chat-questions.json");

  let questions = decodeChatQuestions(
    yield* fs.readFileString(filePath).pipe(Effect.orElseSucceed(() => null)),
  );
  const writes = yield* Semaphore.make(1);

  const change = (next: (current: ChatQuestions) => ChatQuestions) =>
    writes.withPermits(1)(
      Effect.gen(function* () {
        questions = next(questions);
        yield* writeFileStringAtomically({
          filePath,
          contents: encodeChatQuestions(questions),
        }).pipe(
          Effect.provideService(FileSystem.FileSystem, fs),
          Effect.provideService(Path.Path, path),
          Effect.catchCause((cause) =>
            Effect.logWarning("Team chat questions could not be saved.", { cause }),
          ),
        );
      }),
    );

  return TeamChatQuestions.of({
    record: Effect.fn("TeamChatQuestions.record")((noteId: string, question: ChatQuestion) =>
      change((current) => withChatQuestion(current, noteId, question)),
    ),
    pending: Effect.sync(() => questions),
    forget: Effect.fn("TeamChatQuestions.forget")((noteId: string) =>
      change((current) => withoutChatQuestion(current, noteId)),
    ),
  });
});

export const layer = Layer.effect(TeamChatQuestions, make);

/** One delivery round, for every pending question or only one team's. */
export const makeDelivery = Effect.gen(function* () {
  const store = yield* TeamChatQuestions;
  const teams = yield* TeamService.TeamService;
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const threads = yield* ThreadManagementService.ThreadManagementService;
  const rounds = yield* Semaphore.make(1);

  const deliver = Effect.fn("TeamChatQuestions.deliver")(function* (
    noteId: string,
    question: ChatQuestion,
    message: { readonly text: string; readonly summary: string },
  ) {
    const shell = yield* orchestrator.getThreadShell(question.threadId);
    if (shell === null || shell.archivedAt !== null) {
      yield* Effect.logInfo("Team question dropped: its chat is gone.", { noteId });
      return yield* store.forget(noteId);
    }
    const { text, summary } = message;
    // Ids from the note: a retry after a lost `forget` is the same command, not a second message.
    const key = `team-chat-question:${noteId}`;
    yield* threads.dispatch({
      type: "message.dispatch",
      commandId: CommandId.make(`server:${key}:turn`),
      threadId: question.threadId,
      messageId: MessageId.make(`${key}:message`),
      text,
      attachments: [],
      notification: {
        source: { kind: "system" },
        outcome: "updated",
        summary,
        detail: text,
      },
      dispatchMode: { type: "queue_after_active" },
      createdBy: "agent",
      creationSource: "server",
    });
    yield* store.forget(noteId);
    yield* Effect.logInfo("Team question answered in its chat.", { noteId });
  });

  const roundFor = (only?: TeamId) =>
    rounds.withPermits(1)(
      Effect.gen(function* () {
        const byTeam = new Map<TeamId, Array<readonly [string, ChatQuestion]>>();
        for (const entry of yield* store.pending) {
          const teamId = entry[1].teamId;
          if (only !== undefined && teamId !== only) continue;
          byTeam.set(teamId, [...(byTeam.get(teamId) ?? []), entry]);
        }
        for (const [teamId, entries] of byTeam) {
          const notes = yield* teams
            .listNotes(teamId)
            .pipe(
              Effect.catchCause((cause) =>
                Effect.logDebug("Team questions: notes not readable now.", { teamId, cause }).pipe(
                  Effect.as(null),
                ),
              ),
            );
          if (notes === null) continue;
          for (const [noteId, question] of entries) {
            const state = chatQuestionState(noteId, question, notes);
            if (state.status === "waiting") continue;
            yield* (
              state.status === "gone"
                ? Effect.logInfo("Team question dropped: its note is gone.", { noteId }).pipe(
                    Effect.andThen(store.forget(noteId)),
                  )
                : deliver(
                    noteId,
                    question,
                    state.status === "answered"
                      ? {
                          text: answerMessage({ ...question, reply: state.reply.text }),
                          summary: answerSummary(question.toName),
                        }
                      : { text: closedMessage(question), summary: closedSummary(question.toName) },
                  )
            ).pipe(
              Effect.catchCause((cause) =>
                Effect.logWarning("Team question answer not delivered; trying again later.", {
                  noteId,
                  cause,
                }),
              ),
            );
          }
        }
      }),
    );

  return { roundFor };
});

export const TeamChatQuestionsDeliveryLive = Layer.effectDiscard(
  Effect.gen(function* () {
    const { roundFor } = yield* makeDelivery;
    const store = yield* TeamChatQuestions;
    const changes = yield* (yield* TeamService.TeamService).subscribeChanges;
    yield* forkParked(roundFor().pipe(Effect.repeat(Schedule.spaced(DELIVERY_INTERVAL))));
    // A teammate's reply reaches this server as a team change: answer without waiting the round.
    yield* forkParked(
      Stream.runForEach(Stream.fromSubscription(changes), (teamId) =>
        store.pending.pipe(
          Effect.flatMap((pending) =>
            [...pending.values()].some((question) => question.teamId === teamId)
              ? roundFor(teamId)
              : Effect.void,
          ),
        ),
      ),
    );
  }),
);
