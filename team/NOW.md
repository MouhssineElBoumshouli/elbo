# Now: where we stopped (2026-12-31)

Read this first when a chat starts with "continue Elbo". Then read `WORKING_RULES.md` and the newest entry of `PROGRESS.md`. Code and git are the truth where they differ from this note. Rewrite this file when work stops; don't append.

## How to talk to the owner

Not technical. Short, plain sentences, one idea at a time, no jargon. Reason honestly and disagree when there is cause. Say what was checked and what was not. Neon High (Gemini 4) reviews the plan and the finished change of all real work; the owner asked for that. No other AI models or helpers unless asked. Never leave a bug that loses files on a "known" list. Betas and stable versions only when the owner says so.

## The product

1. Everyone works any time, in their own copy.
2. **Share** when happy; the AI puts both people's work together and checks it.
3. **Undo** is always there.
4. Later: "give my part to a teammate".

Stop signal: shared work keeps breaking unnoticed, or people avoid Share.

## State

- Newest Beta: `v1.0.1-nightly.20261231.22`, from `3d79f1e24ff`: no questions on Full access, the glass look, and the fixes of the 2026-12-30 and 2026-12-31 bug hunts (top entries of `PROGRESS.md`). Not yet confirmed by the owner in the installed app; neither are Beta 20's three fixes.
- Since Beta 21: agents try the web pages they change and show a card (2026-12-29 entry of `PROGRESS.md`). Next there: make slides cheaper to check, then documents and phone apps; the same program protection for the other AIs.
- On `main`, not in Beta 22: undoing far back keeps files an earlier undo kept, and sharing after such an undo no longer removes a teammate's work (top entry of `PROGRESS.md`). "Team first run (Windows)" was red from Beta 19 to 22 because it waited for old words; with the new ones Beta 22 passes (2027-01-01). The owner has not been asked yet whether to make Beta 23.
- The friends' test page exists: https://claude.ai/artifact/JxrRU2kQkVikgVygmHhSVg (private until the owner shares it). Its results come back as pasted text.

## Next, in this order

1. The owner updates to Beta 22, checks the three fixes from Beta 20 and the new card, uses it alone for a few minutes, then does the friends' test. Fix what it finds.
2. After 2 to 3 days of use without losing work: one more Beta, which could become the first stable version.
3. Test Share on a bigger real project, also with a weaker AI. If it passes, remove the "someone is on this file" card.
4. Build the handover ("give my part to a teammate").

## Saving usage

The owner and friends are on $20 plans and hit limits. Measured on the owner's PC over 14 days, weighted by relative API price (an estimate, not the plan's formula):

- 84% of the cost came from requests with over 100k tokens in the chat; five chats made 56%.
- Going back to a chat after more than an hour: 11%. Claude's cache lasted 1 hour here, not 5 minutes.
- A new chat starts at about 50k tokens. Skill and connector lists are roughly 40% of that (estimate).
- An outside test of CodeGraph on about 280 files: 55% fewer tool calls, cost +7%. Not worth it for small projects.

Built: **Fresh start** (2026-12-24 entry of `PROGRESS.md`). The AI gets a new session inside the same chat, from a note the person can correct. Not a second chat: two chats on one project copy break Undo. The owner should watch in real use whether the AI forgets things after one.

Agreed next, none approved for building yet: a one-page project map for team projects; CodeGraph on a separate copy of Elbo, measured with and without; lighter new chats, done by Elbo itself, because the owner wants to keep all apps connected.

## Hermes (phone assistant)

Idea only, after the friends' test. Elbo's "Use in another app" window needs T3 Connect, which is off in Elbo. The local server does offer the sign-in at `/mcp`; connecting Hermes to it is untested.

## Never tested

Creating a team, pull request or issue on the real GitHub; the installed Windows app; microphone; phones; two people on two computers.

## Known small limits

Two windows of one chat share a draft. Undo in one of two chats sharing a folder can leave its line. Ctrl+L does nothing in an empty chat. French is half translated. A missing project folder is only reported after a message is sent.

## Practical

- Save: put the commit message in `~/.cache/elbo-ci/msg`, run `~/.cache/elbo-ci/save.sh` (format, lint, types, translations, commit, push). It adds only `apps packages team`; stage `scripts/` yourself. It runs no tests and no knip.
- Tests must never write to the real GitHub. The owner's own app data (`~/.t3/userdata`, `~/.elbo/userdata`) is read-only.
- The machine has about 10 GB for WSL: don't run every suite at once.
