# Fork working rules

This repo is a fork of T3 Code. We are adding a team layer: a shared Brain, shared project memory, file claims, conflict warnings, and team features. Upstream rules in AGENTS.md still apply, except where this file says otherwise.

## Keep our code separate

- Put new code in new files and folders whenever possible.
- When you must edit an upstream file, keep the edit small and mark it with a comment starting with "team-layer:".
- This keeps it easy to pull in updates from upstream T3 Code.

## Code shape

- **Functional core, imperative shell.** Pure logic is small functions: data in, data out. Reading files, git, the network, the database and the clock happen in a thin outer layer that calls the core.
- **Core logic is testable with no database or network.** If a test needs a server, a repo or a fake network to check a rule, the rule lives in the wrong place.
- **Small files.** A team file past about 400 lines gets split before anything new is added to it.
- **No comments that repeat the code.** A comment says why, or names a trap the code can't show.
- **No duplicate implementations.** Before writing a helper, look for one; reuse it or move it somewhere both callers can reach.
- Apply this to the team code you touch, as part of the change. Never as a big rewrite.

## After every step

1. Run typecheck and tests only for what you changed.
2. Commit with a clear conventional commit message.
3. Push to origin main. Not pushed = not done.
4. Add an entry to team/PROGRESS.md with: date, what changed, files touched, how you checked it, what's left, anything you're unsure about.

## Manual tests

- Start the dev server with `--home-dir ~/.t3-dev`: `vp run dev --home-dir ~/.t3-dev`. Never use a home folder inside this repo (such as `~/code/t3code/.t3`): chat worktrees live under the home folder, and agents in demo projects walk up the folders, find this repo's CLAUDE.md and these rules, and follow them.
- Never use `~/.t3/userdata` (the real T3 install) for tests.
- Dev runs must never add `apps/server` as a project called "server" (a chat there would edit this repo). `vp run dev` turns that off by itself since M2.3 (`scripts/dev-runner.ts`); a repo-root `.env.local` with `T3CODE_AUTO_BOOTSTRAP_PROJECT_FROM_CWD=0` (gitignored, never committed) also works. Never set it to 1 here.
- Two dev servers from this checkout (host and member) each get their own Vite cache, `apps/web/node_modules/.vite-dev-<web port>`. If a page ever fails with "error loading dynamically imported module", stop that server and delete its cache folder.
- `T3CODE_TEAM_LOGIN_OVERRIDE` works only on a dev server and only for a team whose origin is on this computer (a folder or `file://` URL). A team on GitHub always uses the gh login, so the override can never write to a real team; testing two people on GitHub needs a second gh account.
- Each round uses a fresh project (`~/code/team-demo4`, then `team-demo5`...). Control tests use a separate plain folder, never this repo.

## Self-testing

The agent runs the manual tests itself in a headless browser, so a slice reaches you already tried. This overrides AGENTS.md's "ask before spinning up browsers" for the Playwright setup below. Every other rule here still applies.

- **Tool.** The Playwright MCP server, set up for this project in `.mcp.json` (`@playwright/mcp`, pinned version, headless Chromium, a fresh browser profile each session). It saves its files in `.playwright-mcp/` (gitignored). A new Claude Code session loads it; one already running does not see it until restarted.
- **Browser.** Playwright's own Chromium in `~/.cache/ms-playwright` (no sudo). WSL also needs three system libraries, installed once with sudo: `sudo apt-get install -y libnss3 libnspr4 libasound2t64`.
- **Dev server.** Same as manual tests: `vp run dev --home-dir ~/.t3-dev`, in the background. Note the PID at start and stop it by that PID (AGENTS.md rule 1). Read the web port from the `[dev-runner]` line.
- **Pairing.** Open the `pairingUrl:` the dev server prints, in the Playwright browser only. It is one-time and used up by that visit. Never write it into a file, a commit, PROGRESS.md or a chat summary, and never paste it anywhere else.
- **Screenshots.** Take them only after pairing has finished and the app has loaded. Never photograph a page that shows a pairing link, token, invite code or secret (pairing pages, Settings → Connections with a link open, terminal output with a URL). Look at every picture before keeping it.
- **Where pictures go.** The orphan branch `test-screenshots`, which shares no history with `main`. It is checked out as a separate worktree at `../t3code-screenshots`. One folder per test round, `YYYY-MM-DD-<round>/`, holding the PNGs and a `NOTES.md` (what was tested, the `main` commit, what each picture shows). Commit and push that branch after each test. Never commit screenshots to `main`.
- **Memory.** This laptop runs out of memory. Never run two dev servers and a full typecheck at the same time. Stop the browser (`browser_close`) when done.
- **Honesty.** A self-test is a real check, so report it like one: what you clicked, what you saw, which screenshot shows it. It does not replace your own manual test when a slice asks for one.

## Looking for small flaws

Taken from how Linear works (Quality Wednesdays, zero bugs) and from Emil Kowalski's "break the UI" method.

- **A Beta is out when "Team first run (Windows)" is green too.** It starts by itself after the release and plays a new user, from the installer to the first answer. It looks for words on the Welcome page: change those words and `scripts/team-first-answer.ts` together. It was red for four Betas (19 to 22) before anyone looked.
- **Look, then code.** Open the real screens before each Beta: wide and 900 px, light and dark, sidebar open and closed. Write down what looks off. Fix it now, or decide not to; no pile for later.
- **Break it.** Give each screen the worst real content: a very long name, an email, zero items, thirty items.
- **Test in the owner's conditions.** Installed Windows app, dark, Pixel Sharks on, Windows animations off, a taskbar that hides itself, chats without a project inside a repository, background work still running.
- **Every click answers.** A button shows that it is busy, cannot be pressed twice, and says so when it fails (`components/team/failureToast.ts`). Typed text stays until it is saved.
- **Old news is not news.** Whatever was already true when Elbo started does not pop up.
- **One solid button per list.** The rest are outlined.

## Usage budget

- At most 6 screenshots per round, only of things that are new or changed. Look at each once.
- Live tests use one provider (Codex by default), unless the change is about a specific provider.
- Run only the tests and typechecks for what you changed. The full server typecheck only at the end of a round, alone.
- Read files with targeted searches, not whole large files when a part will do.
- Keep rounds to one feature, and keep the final report short.

## Honesty

- Never say something works unless you ran it and saw it work.
- If you skipped a check or something failed, say so plainly.

## Progress log

- team/PROGRESS.md is allowed in this fork. It overrides the upstream rule against committing progress notes.

## Safety

- Never commit secrets, tokens, .env files, or pairing URLs.
- Don't pull from upstream unless asked.
- Ask before any big design decision that isn't in the plan.
