# Syncing with upstream T3 Code

How to pull in pingdotgg/t3code, and where our team layer hooks into upstream files.

## Policy

- **Sync every upstream stable release within a few days of it coming out**, not only when one has something we want. Upstream ships a stable tag about once a week (v0.1.11 on 2026-11-19, v0.1.12 on 11-24, v0.1.13 on 11-26), a few hundred commits each. Skipping three cost 2,136 commits and 197 conflicted files at once; one release at a time stays a short job.
- **Only stable release tags** (`vX.Y.Z`). Never `main`, nightly or preview tags.
- **To see if one is out:** `gh release list -R pingdotgg/t3code --exclude-pre-releases --limit 3`.
- **A security fix** in a release is synced the same day.
- **Keep each sync cheap** by keeping the team-layer edits in upstream files small (below, and the costly edits in `team/LATER.md`). A new team feature that needs a hook adds one line in the upstream file and keeps its code in our own files.

## Keep deleted

- **`docs/user/`**: upstream's user guides (T3's installers, phone app, Connect). Only `docs/user/README.md`, Elbo's own guide, is ours. A merge that brings back or changes an upstream guide: `git rm` it (`git rm -r $(git diff --name-only --diff-filter=AU main...HEAD -- docs/user ':!docs/user/README.md')`, or by hand for a modify/delete conflict). `ConnectReachability.test.ts` read one of them; its test is removed there with a `team-layer` note, and `T3_CONNECT_TROUBLESHOOTING_SECTIONS` (`contracts/src/environmentHttp.ts`) is tagged `@public` so knip keeps it.

## Steps

1. **Pick the tag and look first.** `git fetch upstream --tags`, then `git tag -l 'v*' --sort=-creatordate | grep -v -- '-' | head` (stable tags have no `-nightly`/`-preview` suffix). `git log --oneline main..vX.Y.Z | wc -l`. Check `git diff --stat main...vX.Y.Z -- $(git grep -l 'team-layer' -- ':!team/')`: a hooked file upstream deleted or rewrote needs its hook moved, not just merged.
2. **Safety tag.** `git tag pre-upstream-sync-YYYY-MM-DD main && git push origin pre-upstream-sync-YYYY-MM-DD`.
3. **Branch.** `git switch -c sync/upstream-YYYY-MM-DD main`. `main` does not move until step 10. Push the branch after every commit.
4. **Merge the tag, not main.** `git merge --no-ff vX.Y.Z`. For each conflict: take upstream's version, then put our `team-layer:` edit back on top. When upstream rewrote a hooked file, `git checkout --theirs` it and re-apply our hooks from `git diff <old base> main -- <file>`: easier than reading big conflict hunks. `routeTree.gen.ts`: take theirs and regenerate (see lessons). Upstream's pre-commit runs fmt, lint and knip on the merge commit, so those must pass before the merge commits.
5. **Install.** `vp i`.
6. **Typecheck, one package at a time.** In each package: `GOMEMLIMIT=2500MiB npx effect-tsgo tsrs --noEmit` (contracts, client-runtime, web, then server alone). Count only `error TS` lines; `suggestion` lines are upstream's. The server check takes ~15 s and ~3 GB. A clean merge is not a clean build: an upstream Effect bump can break our files with no conflict. Fix root causes first (a missing module turns into hundreds of `unknown` errors).
7. **Tests, one run at a time**, from each package's folder.
   - Server: `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts src/auth/ChatGptRpcScopes.test.ts`, plus the upstream tests of every hooked server file (`ThreadSettlementService`, the Claude and Codex adapters, `ws`, `ProviderTurnStartService`, `RunExecutionService`).
   - Web: `src/components/team/`, `MessagesTimeline.logic`, `session-logic`, `Sidebar.logic`; browser project: `ThreadNotificationCoordinator.badge.browser`.
   - client-runtime: `src/work-log/`, `src/state/teamMarkers`, `src/state/teamMerging`. Contracts: `teamFeed`, `teamCards`.
8. **Name guard and workflows.** `vp test run scripts/team-name-guard.test.ts scripts/lib/team-branding/` from the root. Upstream's "T3 Code" text stays as it is in the source: the build brands it (below). A new phrase the rules miss gets a rule in `scripts/lib/team-branding/brand.ts`, not an edit to upstream's file. Then `gh workflow list -R MouhssineElBoumshouli/elbo --all` and `gh workflow disable -R MouhssineElBoumshouli/elbo` every new upstream workflow: on this fork only "Team CI", "Team release" and "Release desktop build" (called by Team release) stay on.
9. **Check hooks still cover every path** (see the checklist below), then a live run per `team/WORKING_RULES.md`. Screenshots go to `test-screenshots`.
10. **Land.** `git switch main && git merge --no-ff sync/upstream-YYYY-MM-DD && git push origin main`. Add a PROGRESS.md entry, and update the file list below if it changed.

## Hook coverage checklist

Markers surviving is not enough. After every sync, check:

- **Turn note and briefing:** every provider turn goes through `RunExecutionService` (`withTeamTurnText`). Look for new callers of `session.startTurn` / `compactThread` / `resumeTurn`, and for code that rebuilds the prompt text after it (`ProviderTurnStartService.startWithHandoffs` did).
- **Claude:** `makeClaudeQueryOptions` has one caller and carries `teamContext` and our PreToolUse `hooks` (merged into upstream's own hooks object).
- **Codex:** `buildCodexTurnStartParams` has one caller and passes `teamContext`; one `turn/start`.
- **MCP tool timeouts** stay above the warning card's 55 minutes (upstream: Codex `CODEX_T3_MCP_TOOL_TIMEOUT_SEC`, Claude `CLAUDE_T3_MCP_TOOL_TIMEOUT_MS`, both 65 min now).
- **Team MCP tools** are registered inside the MCP transport (`server.ts`), next to upstream's `layerTools` and `layerToolSearch`. If `McpHttpServer.layer` changes, change ours the same way. Each team tool carries upstream's caller-bound annotation (`McpSchema.EnabledWhen`).
- **Git on the team state repos** (bare) names the repo with `GIT_DIR`; look for new Git calls there and for new hardening in upstream's Git runner (`GitVcsDriverCore.executeRaw`).
- **New providers** get the briefing through the turn text unless listed in `BRIEFED_BY_ADAPTER` (`teamTurnText.ts`); the guard is after-the-turn for every provider except Claude.
- **Settlement:** every auto-settle dispatch goes through the filtered candidates in `ThreadSettlementService`.
- **Cards in the UI:** the cards must reach the entries the timeline actually renders (now built inside `chat/ThreadTimeline.tsx`, not `ChatView`); side chats embed `ChatView`; sidebar row status and notifications read the team feed. Only a live run shows this: a lost card typechecks and passes every test.

## Upstream files we hook into

Every edit carries a `team-layer` comment, so `git grep -n team-layer -- ':!team/'` is the source of truth. The list below is the logic hooks as of 2026-11-19 (v0.1.10); since v0.1.13 also `packages/provider-core/src/server/compatibility.ts` (the "does not work with this Elbo release" text) and the i18n lint exclusions in `vite.config.ts`. Since v0.1.15 names are branded at build time, not edited (see "How to keep syncs cheap"); the remaining identity edits (scheme, CLI binary, profile paths, release repo) are not listed:

- **Server wiring:** `apps/server/src/server.ts` (team layers; the MCP transport with the team tools), `ws.ts` (team RPC handlers) + `ws.test.ts` (team services mocked), `binCli.ts` (`t3 team`), `auth/RpcAuthorization.ts`, `observability/RpcInstrumentation.ts`, `mcp/McpHttpServer.ts` (`layer` tagged `@public`: unused here).
- **Turns and providers:** `orchestration-v2/RunExecutionService.ts` (turn text), `ProviderTurnStartService.ts` (handoff turns keep the turn text), `ThreadSettlementService.ts` (+ its test: no auto-settle while a card is in play), `Adapters/ClaudeAdapterV2.ts`, `CodexAdapterV2.ts`, `provider/CodexDeveloperInstructions.ts`, `packages/provider-core/src/server/runtimeInstructions.ts`.
- **Contracts and client runtime:** `packages/contracts/src/index.ts`, `rpc.ts`, `clientRpcPermissions.ts`; `packages/client-runtime/package.json` (exports), `src/rpc/client.ts`, `src/work-log/presentation.ts` (+ its test: "Could not change 1 file").
- **Web:** `ChatView.tsx` (team cards hook) and `chat/ThreadTimeline.tsx` (places them among the entries), `CommandPalette.tsx`, `RightPanelTabs.tsx` (marks inside `RightPanelTab`), `sidebar/SidebarThreadRow.tsx` (holder marks, "card counts as input"), `sidebar/SidebarChrome.tsx` (Team home entry), `routeTree.gen.ts` (generated), `ThreadNotificationCoordinator.tsx` (+ `.badge.browser.test.ts`: one team test), `chat/ChatHeader.tsx`, `chat/MessagesTimeline.tsx`, `chat/MessagesTimeline.logic.ts`, `chat/TimelineWorkGroupRows.tsx` ("Waiting for your input"), `files/FileBrowserPanel.tsx`, `files/FilePreviewPanel.tsx`, `session-logic.ts`, `apps/web/vite.config.ts`.
- **Tooling:** root `vite.config.ts` (lint: three style rules off for team files, `team/parked` ignored), `knip.jsonc` (team scripts as entries), `scripts/dev-runner.ts`, `.gitignore`. No marker possible (JSON): `packages/source-control-github/package.json` (`./server/gitHubAuthStatus` export, used by `TeamHost`). Fork-only text: `AGENTS.md` (fork note), `CLAUDE.md`, `README.md`.

## How to keep syncs cheap

- **Hook where upstream is stable.** Services, contracts and adapter entry points change less than UI components. Of 34 conflicts on 2026-11-19, the costly ones were all in big UI files (`MessagesTimeline`, `Sidebar`, `ChatView`, the right panel) that upstream split into new files.
- **Hooks are one line that calls our code.** Logic lives in `team/` files; the upstream file only imports and calls. A rewritten upstream file then costs a re-applied call, not a re-written feature (the timeline card row moved to `team/TeamCardTimelineRow.tsx` for this reason).
- **Follow upstream's tooling, scoped.** Upstream added lint rules, knip export checks and new Effect diagnostics that its pre-commit enforces. Fix the meaningful findings in our code; turn off only pure style rules, only for team files, in one marked place.
- **Don't widen upstream's API for us.** Every export we add to an upstream package (like `gitHubAuthStatus`) or every private function a team test calls becomes a conflict when upstream tidies it. Prefer building what we need in our own files (`mergeOrder.ts` builds its own PR helper).
- **Never rename in upstream's files.** `scripts/lib/team-branding` brands at build time: a Vite/rolldown plugin (web, server pack, desktop, the dev server's loader) rewrites upstream's text and the translation catalogs with the rules in `brand.ts`. Catalog keys are GT's hash of the English and its data format (`MESSAGE_TREE` for strings, `JSX` for `<T>`), so a branded English moves its translations to the branded key; `brand.test.ts` checks every branded entry in the real catalogs finds its format. Tests run unbranded (the plugin is off under Vitest), so upstream's own tests keep passing. Our own identity (scheme, binary, paths, release repo) stays as code edits.
- **Keep the hook list and checklist above current**, and read the release notes of the target tag before merging.

## What was hard (2026-10-11 sync, 805 commits)

- **Upstream replaced its orchestrator** (orchestration-v2). Thread activities, which our cards were built on, were gone, and about 20 team files used removed services. This took a planned port (`team/V2_PORT_PLAN.md`), not conflict fixes: cards moved to our own store and reach clients through the team feed; app-sent messages became upstream's system notifications; provider hooks moved to the v2 adapters and `RunExecutionService`.
- **Effect moved APIs**: `effect/unstable/*` became `effect/*`, `Stream.scan` takes its seed as a function, `HostProcess` became a namespace. Mostly mechanical, but spread across every file.
- **Tests**: our mocked snapshot queries no longer matched anything, so team tests now run on a real v2 orchestrator (`team/teamOrchestrator.testkit.ts`). Two kinds of event race only showed up there: separate typed streams reordering events, and subscribing after a snapshot.
- **Memory**: a full server typecheck while other things ran likely restarted the laptop. Run checks one at a time.
- **Our ws.ts security wrapper** was no longer needed: upstream's scope checks now cover those methods (our test passes on plain upstream). The test stays and guards it on every sync.

## 2026-10-14 sync (242 commits)

- **No conflicts, but 319 server type errors**, all from one Effect 4.0.4 change: `crypto.randomUUIDv4` is now a function (`randomUUIDv4()`). Six calls in our files; the errors spread through `binCli.ts` into upstream's CLI tests. Fix the root in our files first, then re-run.
- **Check that hooks still cover every path**, not just that markers survived: `makeClaudeQueryOptions` still has one caller, Codex's MCP config still carries our timeout, and the briefing showed in a live Codex session log.
- **First page load after a sync** sits on the splash for about a minute while Vite re-optimizes (the lockfile changed); reload once.
- **Stopping the dev server**: the PID from `setsid ... & echo $!` is gone at once. Find the owners of the two ports (`ss -H -ltnp`), check their folder, and stop their process group.

## 2026-11-19 sync to v0.1.10 (6,422 commits)

The first sync to a release tag instead of main. 34 conflicted files, about 90 spots.

- **Upstream split big UI files.** Sidebar rows moved to `sidebar/SidebarThreadRow.tsx`, right panel tabs became a `RightPanelTab` component and `ChatRightPanel`, timeline rows moved to `Timeline*Rows.tsx`, and `ThreadNotificationCoordinator` became a non-React service (`startThreadNotifications(registry, router)`), so it reads the team feed through the atom registry (`state/teamFeed.ts`: `readTeamThreadCards`, `subscribeTeamThreadCards`). Its two old tests were deleted; ours only held team-feed mocks, and our team check now lives in upstream's `.badge.browser.test.ts`.
- **A silent runtime break, found only by typechecking:** Effect's MCP server now marks tool dependencies as request-level (`McpRequest<"Requires", …>`), discharged only by the transport. Our team tools sat on top of `McpHttpServer.layer`, outside the transport, so every team tool call would have died without an `McpInvocationContext`. They now go in the transport's registrations (`server.ts`).
- **Two more silent breaks, found only by the team tests:** upstream now runs every Git command with `safe.bareRepository=explicit`, so Git refused our bare team state repos found from `cwd`. Worse than a failed write, `GitTeamService.load` read the refusal as "no origin" and would have reloaded every shared team as solo after a restart. Every Git call on a state repo now names it with `GIT_DIR`. And `McpToolAccess` now refuses to build a toolkit whose caller-bound tools lack `McpSchema.EnabledWhen: hiddenFromOutsideClients`; the six team tools carry it.
- **Effect 4.1.3:** `effect/Crypto` is gone (use `SecureRandom.uuidV4()` from `effect/crypto/SecureRandom`); code that touches it now needs `Digest`/`SecureRandom`, so tests provide `NodeCrypto.layer` next to `NodeServices.layer`. Missing that one module produced ~1,000 cascading errors.
- **New tooling:** the typechecker is now `effect-tsgo tsrs` (TypeScript 7 native, fast), the upgraded Effect plugin reports more patterns as errors, and upstream's pre-commit runs knip with export checks and new custom lint rules. Fixed in our code where meaningful; three style rules and the `effectFnOpportunity` diagnostic are off for team files only.
- **Hooks upstream made unnecessary:** Codex's MCP tool timeout (upstream now 65 min) and `subscribeBackgroundPolicy` (removed). Antigravity's before-write guard is gone because upstream switched it to its own diff edits; the after-turn check still covers it.
- **A gap that predated the sync:** turns carrying a context handoff, side-chat context or restart note rebuilt their prompt from the stored message, dropping the turn note and briefing (`ProviderTurnStartService`). Upstream's side chats made it hit more often.
- **Found only live:** upstream moved building the rendered timeline's entries from `ChatView` into `ThreadTimeline`. Our card merge stayed in `ChatView`, so no card showed, with zero type errors and all tests green. The sidebar ("Input", holder marks) still looked right, which is what gave it away.
- **`routeTree.gen.ts`:** take theirs, then run the TanStack generator (`@tanstack/router-generator`'s `Generator` with `getConfig({ autoCodeSplitting: true, target: "react" }, apps/web)`); it only adds `/team`.

## 2026-12-03 sync to v0.1.13 (2,136 commits)

197 conflicted files, 523 spots. About 400 of them were only our renames ("T3 Code" → Elbo) colliding with upstream's new i18n layer.

- **Upstream translated its UI.** Almost every string now goes through `gt()`, `msg()` or `<T>`, so nearly every rename conflicted. Two scripts did most of it (in the session scratchpad, not kept): a hunk whose only change on our side was the name took upstream's text with the name changed; a word-level 3-way merge took the rest where our edit and upstream's touched different words. The word merge once put `${APP_DISPLAY_NAME}` inside a plain `msg("...")` string, where it shows literally: after a sync, search merged files for `"…${` inside quotes. Inside i18n strings write "Elbo", not the display-name variable.
- **New i18n lint rule** (`t3code/no-untranslated-copy`): team files are excluded in `vite.config.ts` (the team layer is English-only); our few English lines inside upstream files carry an `oxlint-disable-next-line ... -- team-layer: English-only` comment.
- **~90 new "T3 Code" strings** for the name guard. Renamed in place; agent feedback's are allowlisted because the feature is hidden (below).
- **Agent feedback** (new, Labs) sends reports to the T3 team through the analytics service, which in Elbo is off or sends only problem reports. Hidden in Labs and search (`TEAM_IDENTITY.usageData`).
- **Telemetry**: upstream renamed the key and host config (`T3CODE_TELEMETRY_KEY`/`HOST`) and now sends only the install id. `AnalyticsService.ts` was rebuilt from upstream's file with our problem-report branch re-applied; Elbo's `getInstallIdOnly` is gone (upstream does the same now).
- **Prompt text moved** in `ProviderTurnStartService.startWithHandoffs` (`requestText`); our fix (build on `turnInput.message.text`, which carries the turn note) moved with it.
- **MCP transport**: upstream added `layerMilestoneEvents` to `McpHttpServer.layer`; `server.ts` builds the same list plus the team tools.
- **Codex MCP startup notices** now carry a sign-in button (`mcpSignIn`); our once-per-run notice keeps it.
- **Our test kit** (`teamOrchestrator.testkit.ts`) needs `ModelManifest.layerTest`: 75 type errors from that one missing layer.
- **Trademark**: upstream added `TRADEMARK.md`. README has a "Not T3 Code" section saying Elbo is an unofficial fork; the guard allowlists it. Release builds already use Elbo's icons; the dev server still shows upstream's dev icon.
- **`gh` defaults to upstream** in this checkout: pass `-R MouhssineElBoumshouli/elbo` to every `gh workflow`/`gh run` command, or it lists (and could change) T3's own.
- **New upstream workflows disabled**: `mobile-eas-preview-build`, `mobile-eas-production-build`.
- **Found only by releasing:** `release-desktop.yml` (which Team release calls) now restores `client/.vite/manifest.json` from a copy that upstream's own release job stages; Team release did not stage it, so the CLI archive's smoke test failed both desktop builds. Team release now stages it. After a sync, compare upstream's `release.yml` bundle job with `team-release.yml`, and release a Beta before calling the sync done.

## 2026-12-09 sync to v0.1.15

155 conflict spots (about 376 with the old renames, measured on a trial merge); only 3 were pure renames. Upstream files we edit: 516 → 242.

- **Renames moved to the build** (see "How to keep syncs cheap"). To undo old renames in bulk, revert only source files to upstream's text; reverting test files too broke our identity tests (scheme, app name), which must keep our values.
- **GT 10** changed catalog hashing (strings hash as `MESSAGE_TREE`, not ICU) and added a build-time compiler that rejects a variable inside `<T>` unless it is wrapped in `<Var>`: put upstream's literal text back instead of `{APP_DISPLAY_NAME}`. Only `vp build` shows it.
- **Upstream's Welcome page installs and signs in** Claude, Codex and Antigravity. Ours now opens it (`/welcome?setup=<instance>`) instead of running its own install; we keep the plain-words rows, WSL, Git and the GitHub CLI, and the Windows PATH re-read.
- **Team RPC mocks** for upstream's `ws` and wire tests live in `apps/server/src/team/teamRpcMocks.testkit.ts`: one line per test file.
- **Team MCP tools** need `ToolFailures` now, like `McpHttpServer.layer`.
- **New upstream workflow disabled**: `mobile-nitro-cd`.
- **Release found two CI traps.** Team CI's `check:changed` killed its test step at 900 s on the sync's ~2,100 changed test files and skipped the team tests: `CHECK_CHANGED_TIMEOUT` is 2700 now. Team release's preflight did a cone-mode checkout then a non-cone one; on the runners' git 2.56 the second left out `.github/actions`. Both use the same patterns now.

## 2026-12-26 sync to v0.1.18 (v0.1.16, v0.1.17 and v0.1.18, one merge each)

- **Checks:** plain `vp lint` and `vp check` fail with an unknown `effecttsgo` plugin since v0.1.16. Use `npx effect-tsgo vp check <paths>`. The web typecheck shows 44 false errors in `packages/shared/src/wrappedReport.ts` (`Map.groupBy`); upstream's own check does not see them.
- **`@t3tools/contracts` has no barrel any more:** import from `@t3tools/contracts/<module>`. Rewriting our imports before the merge kept the clashes readable.
- **Tests hide the computer's Git settings** (`packages/shared/src/testing/gitEnv.ts`), so commits in our tests had no author. `apps/server/src/team/testing/gitRepo.ts` adds one.
- **New module mocks** must be listed: `oxlint-plugin-t3code/team-mock-soup-allowlist.json` is ours.
- **Usage data** was rewritten with levels. `TEAM_IDENTITY.usageData: false` still turns all of it off: no host, no settings section, no search entry. Our opt-in problem reports live in `apps/server/src/team/setup/problemReportSender.ts`.
- **Dropped ours for theirs:** the "file changed on disk" protection and the question before disconnecting a device.
- **Hidden:** the year in review page (`TEAM_IDENTITY.yearInReview`), because it is drawn around T3's logo on screen and on its share picture.
- **`Orchestrator.control-reads.test.ts` is a good alarm:** it fails when one of our hooks reads finished runs. Ask for the run statuses you need.
- **Live test on copied data:** copy `~/.t3-dev`, start the built server on the copy. The browser must pair again, because the cookie name depends on the folder. Every chat's first message then starts a new Claude session here, only because this server runs in WSL with Windows' Claude: the resume check looks for the conversation in WSL's home.
- **Before landing, run upstream's own check on the whole tree:** `npx effect-tsgo vp check` without paths. Three leftover imports got past a check of single files. Then compare every line Elbo had added with the merged tree, so a dropped edit is not mistaken for a leftover.
- **Team CI on a sync:** `gh workflow run team-ci.yml -R MouhssineElBoumshouli/elbo -f base=<commit before the sync>` checks the whole sync again after a fix.
