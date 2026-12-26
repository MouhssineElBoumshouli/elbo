// team-layer: the GitHub steps of the team flow without a terminal, through `gh` and the sign-in
// from Setup. Thin: each call runs one `gh` command; the words are in teamOnboarding.logic.ts.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

import * as ServerConfig from "../../config.ts";
import * as VcsProcess from "../../vcs/VcsProcess.ts";
import type { RepoRef } from "./teamOnboarding.logic.ts";
import { replaceError } from "../replaceError.ts";

/** No prompts and no update notices: nobody can answer them. */
const GH_ENV = { GH_PROMPT_DISABLED: "1", GH_NO_UPDATE_NOTIFIER: "1" };

export class TeamGitHubError extends Schema.TaggedError<TeamGitHubError>()("TeamGitHubError", {
  detail: Schema.String,
}) {
  /** TeamOnboarding shows this to the person; without it every GitHub refusal has no reason. */
  override get message(): string {
    return this.detail;
  }
}

const Invitation = Schema.Struct({
  id: Schema.Number,
  repository: Schema.Struct({ full_name: Schema.String }),
  inviter: Schema.NullOr(Schema.Struct({ login: Schema.String })),
});
const SharedRepo = Schema.Struct({
  full_name: Schema.String,
  pushed_at: Schema.NullOr(Schema.String),
});
const decodeInvitations = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Schema.Array(Invitation)),
);
const decodeRepos = Schema.decodeUnknownEffect(Schema.fromJsonString(Schema.Array(SharedRepo)));

export class TeamGitHub extends Context.Service<
  TeamGitHub,
  {
    /** The signed-in GitHub login, or null. */
    readonly viewer: Effect.Effect<string | null>;
    readonly createPrivateRepo: (input: {
      readonly name: string;
      readonly root: string;
    }) => Effect.Effect<void, TeamGitHubError>;
    /** GitHub's HTTP status for "add this collaborator". */
    readonly invite: (repo: RepoRef, login: string) => Effect.Effect<number, TeamGitHubError>;
    readonly invitations: Effect.Effect<
      ReadonlyArray<{ readonly id: number; readonly repo: string; readonly from: string | null }>,
      TeamGitHubError
    >;
    readonly acceptInvitation: (id: number) => Effect.Effect<void, TeamGitHubError>;
    readonly sharedRepos: Effect.Effect<
      ReadonlyArray<{ readonly repo: string; readonly pushedAt: string | null }>,
      TeamGitHubError
    >;
    readonly clone: (repo: RepoRef, folder: string) => Effect.Effect<void, TeamGitHubError>;
  }
>()("t3/team/onboarding/TeamGitHub") {}

const make = Effect.gen(function* () {
  const process = yield* VcsProcess.VcsProcess;
  const { cwd } = yield* ServerConfig.ServerConfig;

  const gh = (
    operation: string,
    args: ReadonlyArray<string>,
    options?: { cwd?: string; timeoutMs?: number },
  ) =>
    process
      .run({
        operation: `TeamGitHub.${operation}`,
        command: "gh",
        args,
        cwd: options?.cwd ?? cwd,
        env: GH_ENV,
        allowNonZeroExit: true,
        timeoutMs: options?.timeoutMs ?? 30_000,
      })
      .pipe(
        Effect.mapError(
          (error) =>
            new TeamGitHubError({
              detail:
                error._tag === "VcsProcessSpawnError"
                  ? "The GitHub CLI is not installed. Install it in Setup."
                  : `GitHub did not answer: ${error.message}`,
            }),
        ),
      );

  /** A failed `gh` run, in its own last line of output. */
  const failed = (stderr: string, what: string) =>
    new TeamGitHubError({
      detail: `${what}: ${stderr.trim().split("\n").at(-1) || "no answer from GitHub"}`,
    });

  const viewer = gh("viewer", ["api", "user", "--jq", ".login"]).pipe(
    Effect.map((out) => (Number(out.exitCode) === 0 ? out.stdout.trim() || null : null)),
    Effect.orElseSucceed(() => null),
  );

  const createPrivateRepo = Effect.fn("TeamGitHub.createPrivateRepo")(function* (input: {
    readonly name: string;
    readonly root: string;
  }) {
    const out = yield* gh(
      "createRepo",
      [
        "repo",
        "create",
        input.name,
        "--private",
        "--source",
        input.root,
        "--remote",
        "origin",
        "--push",
      ],
      { cwd: input.root, timeoutMs: 300_000 },
    );
    if (Number(out.exitCode) !== 0) return yield* failed(out.stderr, "Could not create the repo");
  });

  const invite = Effect.fn("TeamGitHub.invite")(function* (repo: RepoRef, login: string) {
    const out = yield* gh("invite", [
      "api",
      "--include",
      "-X",
      "PUT",
      `repos/${repo.owner}/${repo.name}/collaborators/${login}`,
      "-f",
      "permission=push",
    ]);
    const status = /^HTTP\/[\d.]+ (\d{3})/mu.exec(out.stdout)?.[1];
    if (status === undefined) return yield* failed(out.stderr, "Could not send the invite");
    return Number(status);
  });

  const invitations = gh("invitations", ["api", "user/repository_invitations"]).pipe(
    Effect.flatMap((out) =>
      Number(out.exitCode) === 0
        ? decodeInvitations(out.stdout).pipe(
            replaceError(
              () => new TeamGitHubError({ detail: "GitHub sent invites Elbo cannot read." }),
            ),
          )
        : Effect.fail(failed(out.stderr, "Could not read your invites")),
    ),
    Effect.map((list) =>
      list.map((entry) => ({
        id: entry.id,
        repo: entry.repository.full_name,
        from: entry.inviter?.login ?? null,
      })),
    ),
  );

  const acceptInvitation = Effect.fn("TeamGitHub.acceptInvitation")(function* (id: number) {
    const out = yield* gh("acceptInvitation", [
      "api",
      "-X",
      "PATCH",
      `user/repository_invitations/${id}`,
    ]);
    if (Number(out.exitCode) !== 0) return yield* failed(out.stderr, "Could not accept the invite");
  });

  const sharedRepos = gh("sharedRepos", [
    "api",
    "user/repos?affiliation=collaborator,organization_member&sort=pushed&per_page=30",
  ]).pipe(
    Effect.flatMap((out) =>
      Number(out.exitCode) === 0
        ? decodeRepos(out.stdout).pipe(
            replaceError(
              () => new TeamGitHubError({ detail: "GitHub sent repos Elbo cannot read." }),
            ),
          )
        : Effect.fail(failed(out.stderr, "Could not read the repos shared with you")),
    ),
    Effect.map((list) =>
      list.map((entry) => ({ repo: entry.full_name, pushedAt: entry.pushed_at })),
    ),
  );

  const clone = Effect.fn("TeamGitHub.clone")(function* (repo: RepoRef, folder: string) {
    const out = yield* gh("clone", ["repo", "clone", `${repo.owner}/${repo.name}`, folder], {
      timeoutMs: 600_000,
    });
    if (Number(out.exitCode) !== 0) return yield* failed(out.stderr, "Could not download the repo");
    // For a fork, `gh` makes the original repo the default: its pull requests, not the team's.
    const chosen = yield* gh("setDefault", ["repo", "set-default", `${repo.owner}/${repo.name}`], {
      cwd: folder,
    }).pipe(Effect.option);
    if (chosen._tag === "None" || Number(chosen.value.exitCode) !== 0) {
      yield* Effect.logWarning("Could not mark the team's repo as the default one.", { folder });
    }
  });

  return TeamGitHub.of({
    viewer,
    createPrivateRepo,
    invite,
    invitations,
    acceptInvitation,
    sharedRepos,
    clone,
  });
});

export const layer = Layer.effect(TeamGitHub, make);
