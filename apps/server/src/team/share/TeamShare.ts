// @effect-diagnostics effectFnOpportunity:off - the steps of one act; `act` is the traced one.
// team-layer: "Share": a chat's finished work goes into the shared project, for everyone.
//
// - Nobody shared meanwhile: it goes straight in (shareGit.ts).
// - Someone did: the chat's AI first fits the two together in the chat's own copy, also when Git
//   sees no clash, since separate changes can still leave each other out. The person looks at the
//   result and confirms. Nothing is shared before that.
// - A share lets go of the chat's files, so nobody waits for finished work.
//
// Which stage a chat is in is read from its runs and from Git each time; only a version being
// fitted and the last share are remembered (shareRecords.ts).
import {
  CommandId,
  MessageId,
  TeamShareError,
  type TeamShareInput,
  type TeamShareView,
  type ThreadId,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Semaphore from "effect/Semaphore";

import * as ServerConfig from "../../config.ts";
import * as ServerEnvironment from "../../environment/ServerEnvironment.ts";
import { makeTeamResolver } from "../../mcp/toolkits/team/resolve.ts";
import { readCheckCommand } from "../../mcp/toolkits/team/rulebook.ts";
import * as Orchestrator from "../../orchestration-v2/Orchestrator.ts";
import * as ThreadManagementService from "../../orchestration-v2/ThreadManagementService.ts";
import * as GitVcsDriver from "../../vcs/GitVcsDriver.ts";
import { approveMerge, workingTree } from "../mergeFixGit.ts";
import * as TeamCombineCheck from "../TeamCombineCheck.ts";
import * as TeamService from "../TeamService.ts";
import { fitDropsLines, fitLeavesOut } from "./fitKeeps.ts";
import { buildFitPrompt } from "./fitPrompt.ts";
import { installTakeLatest } from "./latestBeforeTurn.ts";
import { finished, readShareChats, type ShareChat } from "./shareChat.ts";
import {
  addsToShared,
  followInProjectFolder,
  holdsFit,
  isNewestShared,
  leaveFit,
  mergingWith,
  type PreparedShare,
  prepareShare,
  publishShare,
  sharedSince,
  startFit,
  takeLatest,
  undoShare,
  unsharedFiles,
} from "./shareGit.ts";
import { secretsNow } from "./newSecrets.ts";
import { type FittingRecord, openShareRecords } from "./shareRecords.ts";
import { asShareError, checkWords, fail, lostWords, secretWords } from "./shareWords.ts";
import { fitMessageStart } from "./fitRun.ts";
import { stopFitting } from "./stopFitting.ts";
import { moveTaskOfShare } from "./taskOfShare.ts";

/** Others sharing at the same moment: start over this often before asking to try again. */
const SHARE_TRIES = 3;
/** A slow connection never holds a request up longer than this. */
const TAKE_LATEST_TIMEOUT = "5 seconds";
/** The bar has room for these; the rest is in the chat's changes. */
const SHOWN_DROPPED = 3;
const DROPPED_LINE_CHARS = 120;
const NOTHING: TeamShareView = { _tag: "Nothing" };
const RELEASE_REASON = "its work was shared";

export class TeamShare extends Context.Service<
  TeamShare,
  {
    readonly stage: (threadId: ThreadId) => Effect.Effect<TeamShareView, TeamShareError>;
    /** Does what the person asked, then says where the chat stands. */
    readonly act: (input: TeamShareInput) => Effect.Effect<TeamShareView, TeamShareError>;
  }
>()("t3/team/share/TeamShare") {}

const make = Effect.gen(function* () {
  const teams = yield* TeamService.TeamService;
  const combineCheck = yield* TeamCombineCheck.TeamCombineCheck;
  const orchestrator = yield* Orchestrator.OrchestratorV2;
  const threads = yield* ThreadManagementService.ThreadManagementService;
  const git = yield* GitVcsDriver.GitVcsDriver;
  const environmentId = yield* (yield* ServerEnvironment.ServerEnvironment).getEnvironmentId;
  const { resolve } = yield* makeTeamResolver;
  const files = yield* Effect.context<FileSystem.FileSystem | Path.Path>();
  const records = yield* openShareRecords((yield* ServerConfig.ServerConfig).stateDir);
  const lock = yield* Semaphore.make(1);

  const { chatOf, idleChat } = readShareChats({ orchestrator, git, environmentId, resolve });

  /** Left alone while an AI works in it: its files must not change under it. */
  const updateProjectFolder = ({ shell, copy }: ShareChat, commit: string) =>
    Effect.gen(function* () {
      const { threads: chats } = yield* orchestrator.getShellSnapshot();
      const busy = chats.some(
        (other) =>
          other.projectId === shell.projectId &&
          other.worktreePath === null &&
          other.activeRunId !== null,
      );
      if (!busy) yield* followInProjectFolder(git, { ...copy, commit });
    }).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("Team share: the project folder stays behind.", { cause }),
      ),
    );

  const moveTask = ({ context }: ShareChat, to: "done" | "in_progress") =>
    moveTaskOfShare(teams, {
      teamId: context.teamFile.teamId,
      memberId: context.member.memberId,
      thread: context.thread,
      to,
    });

  const look = (threadId: ThreadId) =>
    Effect.gen(function* () {
      const chat = yield* chatOf(threadId);
      if (chat === null) return NOTHING;
      const { shell, copy } = chat;
      const record = records.get(threadId);
      if (record?._tag === "Fitting") {
        const { others } = record;
        if (shell.activeRunId !== null || shell.latestRunId === record.runBefore) {
          return {
            _tag: "Fitting",
            others,
            ...(shell.pendingRuntimeRequest === null ? {} : { waitsForYou: true }),
          } satisfies TeamShareView;
        }
        const { base, work, files: clashes } = record;
        const { replaced, lost, rest } = yield* fitLeavesOut(git, {
          folder: copy.folder,
          base,
          work,
          clashes,
        }).pipe(Effect.mapError(asShareError));
        const dropped = yield* fitDropsLines(git, {
          folder: copy.folder,
          base,
          work,
          files: rest,
        }).pipe(Effect.provide(files));
        return {
          _tag: "QuickLook",
          others,
          finished: finished(shell),
          ...(replaced.length === 0 ? {} : { replaced }),
          ...(lost.length === 0 ? {} : { lost }),
          ...(dropped.length === 0
            ? {}
            : {
                dropped: dropped.slice(0, SHOWN_DROPPED).map(({ file, line }) => ({
                  file,
                  line: line.slice(0, DROPPED_LINE_CHARS),
                })),
              }),
        } satisfies TeamShareView;
      }
      if (shell.activeRunId !== null) return NOTHING;
      const count = yield* unsharedFiles(git, copy).pipe(Effect.mapError(asShareError));
      if (count > 0) return { _tag: "Unshared", files: count } satisfies TeamShareView;
      if (record === undefined) return NOTHING;
      const newest = yield* isNewestShared(git, { ...copy, commit: record.commit }).pipe(
        Effect.mapError(asShareError),
      );
      return newest ? ({ _tag: "Shared" } satisfies TeamShareView) : NOTHING;
    });

  const askToFit = (
    chat: ShareChat,
    prepared: Extract<PreparedShare, { readonly _tag: "Ready" | "Clash" }>,
  ) =>
    Effect.gen(function* () {
      const { shell, copy, context } = chat;
      const kind = prepared._tag === "Clash" ? "clash" : "clean";
      const { base, work } = prepared;
      const since = yield* sharedSince(git, { folder: copy.folder, base, work });
      const record: FittingRecord = {
        _tag: "Fitting",
        base,
        work,
        files: prepared._tag === "Clash" ? prepared.files : [],
        others: since.others,
        runBefore: shell.latestRunId,
      };
      const check = yield* readCheckCommand({
        teamRoot: context.teamRoot,
        workingFolder: copy.folder,
      }).pipe(Effect.provide(files));
      // Remembered first: if the server stops in between, "stop" can still put the copy back.
      yield* records.set(shell.id, record);
      const text = buildFitPrompt({
        kind,
        base,
        work,
        files: record.files,
        shared: since.shared,
        check,
      });
      const key = `${fitMessageStart(shell.id)}${DateTime.toEpochMillis(yield* DateTime.now)}`;
      yield* startFit(git, { folder: copy.folder, base, work, kind }).pipe(
        Effect.andThen(
          threads.dispatch({
            type: "message.dispatch",
            commandId: CommandId.make(`server:${key}:turn`),
            threadId: shell.id,
            messageId: MessageId.make(`${key}:message`),
            text,
            attachments: [],
            notification: {
              source: { kind: "system" },
              outcome: "updated",
              summary: "Fit this change together with what others shared",
              detail: text,
            },
            dispatchMode: { type: "queue_after_active" },
            createdBy: "agent",
            creationSource: "server",
          }),
        ),
        Effect.catchCause((cause) =>
          Effect.gen(function* () {
            yield* Effect.logWarning("Team share: fitting could not start.", { cause });
            yield* putBack(chat, record);
            return yield* fail("The AI could not be started. Your work is as it was; try again.");
          }),
        ),
      );
    });

  /** The chat's own version again, before it was fitted together. */
  const putBack = (chat: ShareChat, record: FittingRecord) =>
    Effect.gen(function* () {
      yield* leaveFit(git, { folder: chat.copy.folder, work: record.work });
      yield* records.remove(chat.shell.id);
    }).pipe(Effect.mapError(asShareError));

  const share = (threadId: ThreadId) =>
    Effect.gen(function* () {
      const chat = yield* idleChat(threadId);
      if (records.get(threadId)?._tag === "Fitting") {
        return yield* fail("Look at the combined version first.");
      }
      yield* putIn(chat);
    });

  const putIn = (chat: ShareChat) =>
    Effect.gen(function* () {
      const threadId = chat.shell.id;
      for (let tries = 0; tries < SHARE_TRIES; tries++) {
        const prepared = yield* prepareShare(git, {
          ...chat.copy,
          message: `Share: ${chat.shell.title}`,
        });
        if (prepared._tag === "Secrets") return yield* fail(secretWords(prepared.files));
        if (prepared._tag === "NothingToShare") return yield* records.remove(threadId);
        if (prepared._tag === "Clash" || prepared.othersShared) {
          return yield* askToFit(chat, prepared);
        }
        const answer = yield* publishShare(git, { ...chat.copy, share: prepared });
        switch (answer._tag) {
          case "Pushed":
            yield* records.set(threadId, { _tag: "Shared", commit: prepared.commit });
            yield* teams
              .releaseThreadClaims({ thread: chat.context.thread, reason: RELEASE_REASON })
              .pipe(
                Effect.catchCause((cause) =>
                  Effect.logWarning("Team share: the chat's files stay held.", { cause }),
                ),
              );
            yield* updateProjectFolder(chat, prepared.commit);
            return yield* moveTask(chat, "done");
          case "NotAllowed":
            return yield* fail(
              "This project does not let you change it directly. Make a pull request instead, or ask its owner for access.",
            );
          case "Failed":
            return yield* fail(`Not shared: ${answer.detail}`);
          case "Moved":
        }
      }
      return yield* fail("Others are sharing right now. Try again in a moment.");
    }).pipe(Effect.catchTag("ShareGitError", (error) => Effect.fail(asShareError(error))));

  /** The combined version, once its turn ended. */
  const fitted = (threadId: ThreadId) =>
    Effect.gen(function* () {
      const chat = yield* idleChat(threadId);
      const record = records.get(threadId);
      if (record?._tag !== "Fitting" || chat.shell.latestRunId === record.runBefore) {
        return yield* fail("There is no combined version to look at yet.");
      }
      if (!finished(chat.shell)) {
        return yield* fail("The AI stopped before it was done. Ask it to continue first.");
      }
      return { chat, record };
    });

  /** Runs before the lock: a check can take minutes. */
  const checkFitted = (threadId: ThreadId, withoutLost: boolean) =>
    Effect.gen(function* () {
      const { chat, record } = yield* fitted(threadId);
      const tree = yield* workingTree(git, chat.copy.folder).pipe(Effect.provide(files));
      if (tree === undefined) return yield* fail("The combined version could not be read.");
      if (
        !(yield* addsToShared(git, {
          folder: chat.copy.folder,
          base: record.base,
          tree,
        }).pipe(Effect.mapError(asShareError)))
      ) {
        return yield* fail(
          "Not shared: your change is missing from the combined version. Ask the AI to add it.",
        );
      }
      const { lost } = yield* fitLeavesOut(git, {
        folder: chat.copy.folder,
        base: record.base,
        work: record.work,
        clashes: record.files,
        tree,
      }).pipe(Effect.mapError(asShareError));
      if (lost.length > 0 && !withoutLost) return yield* fail(lostWords(lost));
      const check = yield* combineCheck.checkResult({
        projectId: chat.shell.projectId,
        tree,
        mineCommit: record.work,
        otherCommit: record.base,
      });
      if (check.status === "broken") return yield* fail(checkWords(check));
    });

  const confirm = (threadId: ThreadId) =>
    Effect.gen(function* () {
      const { chat, record } = yield* fitted(threadId);
      // Not waiting any more when the AI committed it itself; sharing then finds what is there.
      if ((yield* mergingWith(git, chat.copy.folder)) !== undefined) {
        // Before it is saved: a saved version would bring the file along even after it is deleted.
        const secrets = yield* secretsNow(git, { folder: chat.copy.folder, base: record.base });
        if (secrets.length > 0) return yield* fail(secretWords(secrets));
        yield* approveMerge(git, {
          folder: chat.copy.folder,
          message: "Combine with the shared project",
          conflicts: record.files,
          keepLocal: true,
        });
      }
      // The record stays until it is in: when sharing fails, the person can still go back.
      yield* putIn(chat);
    }).pipe(
      Effect.mapError((error) => (error._tag === "TeamShareError" ? error : asShareError(error))),
    );

  const undo = (threadId: ThreadId) =>
    Effect.gen(function* () {
      const chat = yield* idleChat(threadId);
      const record = records.get(threadId);
      if (record?._tag !== "Shared") return yield* fail("There is no share to undo in this chat.");
      const answer = yield* undoShare(git, {
        ...chat.copy,
        commit: record.commit,
        message: `Undo: ${chat.shell.title}`,
      }).pipe(Effect.mapError(asShareError));
      switch (answer._tag) {
        case "Undone":
          yield* records.remove(threadId);
          return yield* moveTask(chat, "in_progress");
        case "OthersSharedSince":
          return yield* fail(
            "Someone shared after you, so taking this out could break their work. Ask the AI here to remove your change carefully, then share again.",
          );
        case "NotAllowed":
          return yield* fail("This project does not let you change it directly.");
        case "Failed":
          return yield* fail(`Not undone: ${answer.detail}`);
      }
    });

  const stop = (threadId: ThreadId) =>
    Effect.gen(function* () {
      const chat = yield* idleChat(threadId);
      const record = records.get(threadId);
      if (record?._tag === "Fitting") yield* putBack(chat, record);
    });

  /** Going back to an earlier message can undo a fitting; what is left is the chat's own version. */
  const forgetRewoundFit = (threadId: ThreadId) =>
    Effect.gen(function* () {
      const record = records.get(threadId);
      if (record?._tag !== "Fitting") return;
      const chat = yield* chatOf(threadId);
      if (chat === null) return;
      const held = yield* holdsFit(git, { folder: chat.copy.folder, base: record.base });
      if (!held) yield* records.remove(threadId);
    }).pipe(
      Effect.catchTag("ShareGitError", (error) => Effect.fail(asShareError(error))),
      lock.withPermits(1),
    );

  const uninstall = installTakeLatest((threadId) =>
    Effect.gen(function* () {
      const chat = yield* chatOf(threadId);
      // A subagent works in its parent's copy, while the parent is busy there.
      if (chat === null || chat.shell.lineage.relationshipToParent === "subagent") return;
      yield* takeLatest(git, chat.copy);
    }).pipe(
      lock.withPermits(1),
      Effect.timeoutOption(TAKE_LATEST_TIMEOUT),
      Effect.catchCause((cause) =>
        Effect.logDebug("Team share: the newest shared version was not taken in.", { cause }),
      ),
      Effect.asVoid,
    ),
  );
  yield* Effect.addFinalizer(() => Effect.sync(uninstall));

  const change = (input: TeamShareInput): Effect.Effect<void, TeamShareError> => {
    switch (input._tag) {
      case "share":
        return lock.withPermits(1)(share(input.threadId));
      case "confirm":
        return checkFitted(input.threadId, input.withoutLost === true).pipe(
          Effect.andThen(lock.withPermits(1)(confirm(input.threadId))),
        );
      case "stop":
        return (
          records.get(input.threadId)?._tag === "Fitting"
            ? stopFitting({ orchestrator, threads }, input.threadId)
            : Effect.void
        ).pipe(
          Effect.mapError(() => new TeamShareError({ detail: "The AI could not be stopped." })),
          Effect.andThen(lock.withPermits(1)(stop(input.threadId))),
        );
      case "undo":
        return lock.withPermits(1)(undo(input.threadId));
    }
  };

  const stage = (threadId: ThreadId) =>
    forgetRewoundFit(threadId).pipe(Effect.andThen(look(threadId)));

  return TeamShare.of({
    stage,
    act: (input) =>
      forgetRewoundFit(input.threadId).pipe(
        Effect.andThen(change(input)),
        Effect.andThen(look(input.threadId)),
      ),
  });
});

export const layer = Layer.effect(TeamShare, make);
