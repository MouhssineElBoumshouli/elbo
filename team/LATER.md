# Later: not in Elbo 1.0

One line each. Moving something into 1.0 needs a reason from [FINISH_LINE.md](FINISH_LINE.md)'s scope rule: it breaks a must-have, loses data, or is a security hole.

- Living plan (planning slice 7): plan section on Team home / Today, "Change the plan", the turn-note check, marking dropped decisions as replaced.
- Second opinion (planning slice 8).
- Mac build.
- Android APK and an iPhone web app.
- SignPath code signing for Windows.
- Splitting the big team files (GitTeamService and friends) into smaller ones.
- The remaining "thread" wording in the UI.
- An /init-style AGENTS.md setup for projects that have none.
- Removing tasks a failed plan save already added (the save can only name them).
- New-project folder choice on mobile.
- Planning answer drafts kept in the data folder instead of the browser.
- A smarter rule-conflict check than the keyword one.
- Starting Elbo from PowerShell 7 while the app terminal falls back to Windows PowerShell can pass PowerShell 7's module path to installers (seen in the first-run job).
- `/pair#token=` links from `elbo pair` failed in the dev browser while the same kind of token worked in the pairing form.
- The first-run job checks Antigravity's sign-in state only by assumption (a Google sign-in needs a browser).
- Crash reports in problem reports: not built yet (Part B shipped setup checked, setup step failed and first chat). The list on the welcome screen leaves crashes out until they are sent. A crash needs a hook that still flushes before the process ends, and on the web side an RPC for client errors.
- A decision file's "Picked:" line doubles the full stop when the pick already ends with one ("days.."). Fixing it changes how later saves compare decisions, so it needs a migration-safe comparison first.
- A shared plan is written to the checkout, not committed: the sharer must commit and push it before teammates can push back ("Pull the plan first"). A "Share" that also commits `.team/plan.json` would remove that step.
- The decision file keeps the plan's original "why" after a push-back changes the pick; only the push-back line explains the new pick.
- "Save for later" from inside a chat: today an agent writes `.team/later.md` because the AGENTS.md section tells it to; there is no chat button or team tool for it.
- "Not yet" on "Version 1 is done" lasts until the page reloads; it is not remembered.
- Planning runs are not kept across a server restart once saved ("only the 20 newest plans are kept" showed for a saved run after a restart).
- `team/planning/TeamPlanning.ts` is about 410 lines: split save and preview out before adding to it.
- After the decider takes a push-back's pick, the decision card still shows the plan's original reasoning (the decision file has the new one).
- "Get it" when blocked only explains what is in the way; merge help works on chat worktrees, not the project's own folder. An agent-assisted "combine them" for that case.
- Sharing and deciding push to the branch the project folder is on; a teammate on another branch does not see it.
- After "Make this a team project" the page showed Team home only after a reload in the one live test.
- Not tested with a real second GitHub account: accepting an invite and an invite that succeeds (only "no such user" was tried).
- The dev server's splash and icons are upstream's dev ("blueprint") icon; release and Beta builds use Elbo's.
- Agents sometimes answer in a PDF nobody asked for. Agent instructions could say "answer in the chat, with Markdown and $…$ math, unless asked for a file" (model-facing text: needs an eval first).
- Strings renamed to "Elbo" lose upstream's non-English translations.
- Speed: many chats working at once (measured 2026-12-09 against v0.1.15, 3 rounds): 5 chats run 9% fewer turns per minute (+154 ms before each request), 20 chats 6% fewer (+900 ms). One chat is even. Cause, counted with a logging `git` shim: each turn's after-turn team checks start about 7 more `git` processes than upstream (guard `rev-parse MERGE_HEAD`; stale view `ls-tree` and `hash-object`, which re-hashes the files the automatic note just hashed; automatic note `rev-parse HEAD` and `hash-object -w`; solo clash check `merge-base`, `merge-tree`, `diff`). They do not block the turn; they take CPU from the agents' own processes. Fix: one shared hash per turn, file checks instead of `git rev-parse` where Git's files can be read, and the clash check only when another chat holds one of the files.
- Speed: a solo edit turn takes about twice upstream's (team_plan costs one model round trip). Claiming files from the edits themselves (Claude's edit hook, the after-turn diff) would make team_plan optional in solo projects; a design decision.
- `mcp/toolkits/team/handlers.ts` is about 770 lines: split it (the solo-holders change added one call to it).
- The "navy map" look (`test-screenshots` branch, `2026-12-03-mockups/`) waits for approval before it is built.

## Most expensive upstream edits to keep (each upstream sync)

Measured on the v0.1.13 sync (523 conflict spots in 197 files).

1. **"T3 Code" → Elbo renames in about 250 upstream files**: about 400 of the 523 spots, because upstream's translation layer rewrapped nearly every string. A cheaper way needs a decision: rename at build time (one Vite transform over string literals, with the name guard's allowlist), or keep upstream's text and override English through the translation catalog.
2. **Simple mode inside upstream UI**: the "⋯" strip in `BranchToolbar`, the permission list in `ComposerFooterControls`, plain words in `CommandPalette`, `Sidebar`, `SidebarThreadRow`, `ChatHeader`, `PanelLayoutControls`, the settings nav. Upstream reshapes these files most releases (`SidebarThreadRow` was rewritten and re-hooked by hand this time).
3. **Team cards in the timeline** (`ThreadTimeline`, `MessagesTimeline.logic`, `ChatView`): upstream moves timeline code often, and a lost card typechecks and passes tests.
4. **`AnalyticsService.ts`** (Elbo's problem reports): rebuilt from upstream's file this sync.
5. **The prompt-text fix in `ProviderTurnStartService`**: upstream rewrote that code path this sync.
6. **`elbo.css`** relies on upstream's `data-slot` attributes and layout; a renamed slot silently drops the look.

- Redesign step 5 (2026-12-20), left out on purpose: a "+124 −18" count on the header's Changes button needs the totals `GitActionsControl` computes from Git status plus a branch-range diff preview; showing them in the header means a second Git query per open chat or lifting state out of a large upstream file. The newest-step "live line" means reshaping the work log in the timeline, which upstream changes most releases. Both are one click away today (the Changes panel, "Working for…").
