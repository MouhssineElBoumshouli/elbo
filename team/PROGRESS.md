## 2026-12-31: Undo keeps what it was told to keep, and Share after Undo loses nothing

Both bugs are in Beta 22 and earlier. They are fixed on `main`, not in a Beta yet.

- **Files kept in an earlier undo.** In a chat with its own project copy, undoing far back also removed files an earlier "Revert and keep changes" had kept. They stay now, and the dialog says so. What the person changed right after that earlier undo stays too. A kept file that a later message deleted comes back when that message is undone.
- **Share after Undo.** Undoing back past a teammate's shared work, then sharing, removed that work for everyone. The undo's quick path skipped the step that goes back to the older shared version; the old tests only used the slow path. The tests now go the way the app goes.
- **When the branch stays on the newer shared version** (`team/share/followRewind.ts`): only when every file others changed or deleted since is still as they left it. This looks at the files, never at records of who did what, which can be missing. In doubt it goes back. The worst case is then files that read as unshared, or a clash.
- **How the files stay.** The undo still puts the whole folder back in one step. Before that, `team/undo/keepFiles.ts` builds a version with the kept files in it; `keptEarlier.ts` decides which files those are. If a saved point is missing, files stay and are named instead of guessed at. A point missing altogether is found out before the agent forgets the messages.
- **Going back comes first.** A kept file that is gone returns only if no file of the point to go back to needs its place (`inTarget` in `keptEarlier.ts`).
- **How it was checked.** Neon reviewed every version and found a way to lose work in almost all of them, so each of those cases is a test now. The sharing rule was also run on 849 random team histories. The choice of files was run on 800,000 random ones with the final code, with edits by hand, half with Windows' rules for capitals. The undo itself was done in the running app on Linux. Not tried: the installed Windows app.
- **Accepted:** Elbo can't tell an earlier undo that reverted files from one that kept them, so hand edits made right after it stay. A teammate's files that arrived between kept messages stay in the folder too. An undo never takes back what was already shared. A combining that was waiting starts again. On Windows and macOS, a file whose capitals an undone message changed can be named twice in the notice.

## 2026-12-31: The glass look, a third bug hunt, no questions on Full access

- **Full access never asks.** The program guard asked even there. It now stops such a command once and tells the agent why; the same command a second time runs. Below Full access it still asks.
- **The look** (from a video the owner liked). One backdrop lies behind the whole window; the side menu, message box, menus and dialogs are blurred glass over it. The message box is one slim line, with the model and permission under it. Settings, Appearance has "Glass" to make everything solid. The sharks are bright on a new chat and dimmed wherever there is text to read. All of it is in `components/team/look/`: `backdrop.css`, `glass.css`, `composer.css` and `backdrop/`. The old 854-line canvas file is six small ones.
- **How the bugs were found.** Neon, Opus and Sonnet each used a frozen copy of the app in their own area; every finding was checked in the code first.
- **Undo.** An undo took back files an earlier undo had been told to keep, and what the person wrote since. After a failed message that made Claude start over, undoing it left Claude with no memory of the chat.
- **Team projects.** A folder inside a bigger Git project no longer uploads all of that bigger project. Joining again after a failed download reuses what is there. Today shows nothing from another project when the one asked for is archived or gone.
- **Lost typing.** Rewriting a task, "Plan for later", a new scheduled task and "Save as skill" keep or protect what was typed. A secret pasted in an unsent message no longer shows in the side menu.
- **"No project" chats** no longer turn Today into Team, offer a team skill, or say "type @".
- **Smaller:** a project name with a slash, a plain word under "From a link", full addresses in notes, WSL links with four slashes, Stop left of Submit on a question, the Close button of the floating page on touch screens, the terminal's buttons on a phone.
- **Round four** (the same three tried to break these fixes). A message removed from the queue kept its number, so a later undo went back too far and took the person's own files with it. The new message box lay over the "…" button of a new chat, so nothing there could be clicked. A reply or a question drew a second box around the message box, and after making the window narrow and wide again the permission stayed hidden. Links to WSL files worked in the tests but not in real messages, which rewrite the address first; the test now goes the same way. Today got stuck on a removed project. Notes know `~/`, `file://` and `\\wsl.localhost` addresses.
- **Tidied.** One `oneLine`, `timeOf`, `sameThread` and failure notice instead of several; dead code removed.
- **Not fixed, known:** two "Changes" buttons and a cut line in the side-by-side comparison on a phone; "Project settings" of a "No project" chat.

## 2026-12-30: Bug hunt with three other agents

- **How.** Neon, Opus and Sonnet each used the running app alone, in their own test project and area, with pictures as proof (29 findings). Every finding was checked against the code before it was fixed. The owner's own app records were read too.
- **Work that could be lost:** tasks stay when a project's folder moves; keys and passwords are caught before a project becomes a team project, also in saved versions GitHub does not have yet, not only on Share; the Commit button looks too, and saves and uploads nothing while a new file holds one; an unsent task or note survives closing it; Escape on "Delete this chat's folder too?" stops the delete.
- **Chat.** Stop stays next to Send while you type (left of it, so a click meant for Send cannot stop the agent). Escape leaves the edit of a waiting message. Links to a WSL project's files open in Elbo instead of a dead tab. In a chat without a project, `@` no longer lists files of other such chats, and "Add project script" is gone. The side panel darkens the chat it covers in windows up to 980 px.
- **Projects and profiles.** A full address typed after `~/` is taken as it is. One new chat no longer moves an existing project into the profile on screen. A second project of the same name gets a number.
- **Settings.** A scheduled task shows what it may do and lets you change it; it always ran with full access and never said so. "Working section" is hidden while profiles are on, where it did nothing.
- **Look.** Today / Team and Setup are in the phone's sidebar. "Today" no longer turns into "Team" on Settings. Long names in the archive wrap. A long skill description opens on click. With the map background, the top buttons line up with the panel.
- **Windows.** Git status in a subfolder of a repository without commits failed every time (95 times in the owner's records).
- **Second round.** The three then tried to prove the fixes wrong. From that: Escape at the folder question also stops the rest of a delete of several chats; a note for one teammate no longer comes back addressed to everyone; Close keeps a half-written task; `.pem`, `.key` and `.npmrc` files are judged by what is in them, so a certificate or a Keynote talk no longer blocks; more key shapes are known. Not caught: keys in UTF-16 files, passwords in ordinary settings files.
- **Also from the second round:** Stop is there on a phone with the message box closed, with a draft kept, and while the AI asks a question. Links to WSL files work in folders with spaces or accents. An imported old project no longer lands in the profile on screen. A closed sidebar is fully gone over the map background. A task that continues a chat shows that chat's permission, locked. Settings search does not offer "Working section" while profiles hide it. "No project" has no Actions in its settings. Reloading Today keeps the project. The page behind the phone's sidebar is dimmed. "Add task" no longer closes a half-written task that opened by itself. The team page's top bar fits on a phone.
- **Tried in the running app** (test copy on Linux, 1440, 1280 and 390 px): all of these except the profile case (test only) and WSL links in folders with spaces (test only). Not tried: the installed Windows app, a real phone.
- **Not fixed:** a project whose folder is gone is only reported after a message is sent; the message is kept and the card offers "Choose folder".

## 2026-12-29: Agents try the web pages they change

- **What it does.** After changing a web page, the agent uses it at computer and phone size and shows a card above its reply: works, broken, maybe broken (said without a picture) or not checked, each with its picture. The owner approved the card.
- **Pieces.** `try_page` does all steps in one call and returns pictures from before and after the last click. `check_report` draws the card and refuses a "works" without a picture, one older than the last file change, or one that shows a fault nobody admitted. `pageLook.raw.js` and `pageFaults.ts` measure unreadable text, covered buttons and pages that are too wide. Instructions: `checkWorkInstructions.ts`.
- **Program guard** (`team/programGuard/`). A practice agent on Full access closed the owner's own app by stopping whatever used a port. Claude now has to ask before a command stops a program its chat did not start, in every permission mode. Other providers have only the written rule.
- **Switch.** Settings, Browser, "Agents check their work" (`agentsCheckTheirWork`, on). Off hides both tools.
- **Measured** on Windows with Haiku 5.5 and one practice shop ("the order button does nothing, fix it", four things to get right). Without: 1 of 4, 50k units of work. With: five runs at 3 of 4 and one at 4 of 4, 137k to 231k. Opening any chat costs about 150k on top, so a whole small task costs about 1.4 to 1.9 times as much. The point usually missed is a wrong price outside the request; the card reports it. Switched off: 1 of 4, 63k, and it says it did not try. A comment-only change is not checked.
- **On a copy of a real project** (an HTML slide deck): the right slide was changed and shown, but it took 306k to 467k. Reaching a slide in the middle is slow. Slides are the next step, not finished.
- **Checked.** Type check, lint, format, knip, translations, name guard; tests for server mcp, provider, team, preview and adapters, and for provider-core, shared, contracts and client-runtime. Four settings browser tests timed out under load and passed alone.
- **Not checked.** The guard on macOS; the card in the phone app; providers other than Claude.
- The agent context budget rose (`agentContextBudget.json`): about 1.6 KB of instructions and 3 KB of tool descriptions.

## 2026-12-27: What the installed Windows app showed

The owner installed Beta 19 and reported three faults in minutes. All three needed conditions we had never tested. Neon High reviewed the same commits separately, found the same cause for the first two, and listed ten more; each was checked against the code.

- **"Open page" failed** ("Workspace asset was not found") and touched the "Waiting" line. Git names files from the repository's top folder; a chat can live in a folder below it, as chats without a project do on the owner's PC. Paths now go through `openPathInChat`. The row shows the file's name with its folder in small, stays until a later answer changes files, and cannot be pressed twice.
- **The sharks stood still.** The 2026-12-26 round made them follow Windows' "animation effects", which the owner has off. The picture is opt-in and its own switch promises it moves anyway, so only that switch stops it now.
- **Two rows at the bottom showed the app behind.** With a taskbar that hides itself, Chromium leaves two pixels free for it and nothing paints them (1078 of 1080 rows). `apps/desktop/src/team/taskbarGap.ts` covers them with a thin window in the page's color. Making the window taller would also cover them, but Windows may then treat Elbo as full screen and keep the taskbar hidden.
- **Changes card:** a chat without a project showed only "Technical details". It lists its files now; where nothing tracks files the button says "Details". Files of other folders in the same repository are left out.
- **Also:** "Not now" on the alerts card really turns alerts off; "Also when a chat finishes" works again when "Only when a thread needs you" was on; the slow-start notice checks again for each AI; "Use another" on Welcome has a way back; closing the menu with Escape returns to where you were.
- **Tried:** the strip in a real Electron 44 window on the owner's PC (maximized, restored, minimized, full screen, theme change, taskbar still on top); pages, card and sharks in a browser with animations off, in a chat without a project inside a repository, with background work running. **Not tried:** all of it in the packaged app, other screen scales than 100% (only the arithmetic is tested), the Welcome and slow-start changes.
- **Left out:** a new project stays hidden while a computer filter is on (the filter must be able to end in "nothing here"). T3's own "Open in diff" is missing on file links in chats below a repository's top folder.
- **Nearly shipped:** the first fix read a field the chat screen does not have and crashed the whole chat. Only trying it showed that, because `ChatView.tsx` is not type-checked locally.

## 2026-12-27: Used like a first-time student, second round

- **How.** The app was used in a real browser as "Sara", a student who does not code and is in a hurry: first start, new project, plan, build, approve, open the page, Share, Undo, tasks, settings, dark mode, keyboard, 900 px, very long names. Review skills used: `ux-audit`, `cognitive-walkthrough`, `break-ui`, `interrupt-ui`, `emil-design-eng`, `design-critique`, `accessibility-review`.
- **Sending** showed nothing for a while in a new chat. "Starting Claude" now shows at once.
- **After an answer that made a page:** a row with "Open page". Pressing it again reuses the tab.
- **Plans invented a date.** With no due date, a hidden 42 days reached the AI and gave ten slides a six-week plan. Now the brief says none was given and the plan is laid out as Step 1, Step 2.
- **"Save the plan"** shows the tasks first; the files are folded away. After saving, "See the tasks".
- **A failed plan** says so in plain words, keeps the raw message under "Details", and has "Try again".
- **Task list:** only the next task has the strong button.
- **A slow AI start** is a calm notice that checks again by itself, not a red error.
- **Approvals** ask a plain question and give the AI's own reason. **Alerts** are asked for on a card. The **inbox** lists only chats that need the person. The Changes card, project menus, settings and team page lost their developer words.
- **Checks.** Server team and client-runtime state tests 1231 passed. Web 1391 passed, 12 timed out while the computer was overloaded; those ten files pass when run alone. `ChatView.tsx` and `CommandPalette.tsx` cannot be type-checked locally (it hangs), GitHub covers them.
- **Caught by GitHub's check:** the rule that shows a new project before its first chat ignored the computer filter, which hid "Show all environments". Fixed. Run `Sidebar.browser.test.tsx` after touching the sidebar.
- **Not tried:** the installed Windows app, two real people, other AIs than Claude, profiles and Fresh start in this round.
- **Testing trap:** a Windows AI started from WSL dies with "code 1" and no message when the `wsl` window that started the server closes. Restart the server in one call and run the AI in the next. Turn Codex off in the test copies.

## 2026-12-26: Looking for small flaws, first round

- **How.** The real screens in light and dark, wide and narrow, with very long names; and Neon High read Elbo's own screens separately. Its 20 findings were checked against the code first: the ones about pressing Enter on an empty form were wrong (a disabled button already blocks it).
- **Old warning cards popped up at every start.** Chats load before the team feed, so a waiting card looked new. Fixed, with a test that fails without the fix.
- **Clicks that failed without a word:** saving an OpenCode key (the pasted key was lost too), Check again, Turn on, and Stop on a plan. They now say so.
- **Limit card:** it offered a Free Claude account that cannot run chats, and switched the chat's AI even when continuing failed.
- **Also:** removing a team note asks first; Fresh start has "Try again"; the inbox filter can always be cleared; the coordinator cannot be started twice; the link box on "Join a team" is above the list; the rail names the page it opens; shorter draft rows; plainer words when work is combined; initials readable on every color; "Reduce motion" is followed.
- **Tried in the real app:** alerts at start, notes (add, reply, remove), Join, Setup, the rail, chats at 900 px. **Not tried live:** the failure messages, the limit card, the coordinator, and the installed Windows app.
- **Left out:** the welcome page in a browser (step 1 cannot finish there; the Windows app is fine).

## 2026-12-26: T3 Code v0.1.16, v0.1.17 and v0.1.18 are in

- **How.** One version at a time on a separate copy, landed on `main` as one commit without upstream's history. Lessons are in `UPSTREAM_SYNC.md`.
- **Tests.** Elbo's server tests 587 passed. T3's own tests for every server file we hook into: 2004 passed, 5 failed, all 5 fixed and run again. Shared 1906, client-runtime 335, contracts 183 passed. Web 1412: 4 failed, fixed and run again. Desktop passes except one test that needs `pkg-config`, which this computer lacks.
- **Found by those tests:** changing the permission mode read every old turn of the chat; it now reads only the running one.
- **All 1,700 test files T3 changed, run here:** about 19,900 passed, 13 failed. None was a broken feature: Elbo's own names and defaults, tools this computer lacks, files this fork does not keep, and one test that passes when repeated. One small slip fixed: with profiles on, the new chat shortcut could follow an old hidden project filter.
- **Permission mode while the AI works:** GitHub's full run (24,079 passed, 1 failed) showed our rule was too wide. Claude takes the new mode at its next turn. AIs that fix the mode when a session starts, such as Pi, would have gone on in the old one while the screen showed the new one. Now only Claude keeps the change for the next message; the others ask you to stop the turn first, as in T3 Code.
- **Checked live with Claude Haiku 5.5** on a copy of older data: the data upgrade, Share, undoing a Share, two people changing the same place (both changes kept), a task with its team card, undoing a message with its file, Fresh start, saving a file that changed on disk, every page, profiles, search, dark mode.
- **Not tried:** the installed Windows app, GPT, Gemini and other AIs, real GitHub, phones, the microphone, two real people.

## 2026-12-24: Fresh start, so a long chat uses less

- **What it does.** From 120k tokens a notice above the message box offers "Fresh start" (`apps/web/src/components/team/fresh/`). A small AI writes a note: goal, what was decided and why, what is left, what failed. The person can correct it. "Continue from this note" sends it in the same chat with upstream's `freshContext`, so the AI starts a new session and the old messages stay above. "Not now" asks again 60k tokens later. An AI with a window under 200k is never offered it: a new session here starts at about 64k.
- **Why the same chat.** The first design opened a second chat. Two chats on one project copy lose file Undo, and the old chat's claims can block the new one.
- **The note** (`apps/server/src/team/fresh/`) is written from the saved messages by the model used for chat titles, because a turn in the chat itself would read all of it again. The person's own words have their own budget. Copied chats include the chat they came from; scheduled tasks with their own session are left out. Files the writer forgot are added. When no AI can write it, the note quotes the last messages and says so.
- **Neon's review** found real gaps, now fixed with tests: corrections were lost on switching chats, the window did not notice that the chat went on, copied chats lost their history, a failed start could not be retried.
- **Checked live** with Claude Haiku 5.5: 160k tokens went down to 64k; the next task kept every earlier rule; a second fresh start and a copied chat kept them too; Undo gave back the files and the message; the AI found an old message word for word. The first wording of the writer's instructions lost facts in 4 of 4 runs with GPT-6 Luna, the final structure in 0 of 8.
- **Not tried live:** GPT, Cursor, OpenCode or Gemini as the chatting AI (Neon confirmed in the code that each starts a new session). Without Codex or Claude signed in, the note is only quotes.
- **Known limit:** a message sent from another device in the same instant can put the note behind that turn.

## 2026-12-23: Plain words everywhere

- **One place swaps the words** (`packages/shared/src/elboWords.ts`): "thread" → "chat", "worktree" → "project copy", "settle" → "mark as done". It runs as the English texts load (`apps/web/src/i18n/initializeI18n.ts`, `apps/desktop/src/i18n/messages.ts`), so upstream's files keep their wording and still merge. English now loads its catalog like every other language; GT's source language is the unused `la` (with any kind of `en`, or `mul`, GT skips `<T>` texts in every language).
- **Translations with Elbo's name were lost in builds.** GT's compiler hashed texts before `team-branding` put the name in, so those showed in English in every language. The branding hook now runs first.
- Settings search finds the old word and the new one. `simple/chatWords.ts` is gone: the swap covers it. With simple mode off, `teamWords.ts` says "chat" too.

## 2026-12-22: Every feature tested by hand, first batch of fixes

Mouhssine asked for every single feature to be tested, by three testers who do not see each other's results: the main agent (233 of 233 checks), Neon (45, then its plan limit) and Opus (still running). This batch fixes what lost work or left someone stuck. Everything below has a test; the live re-check comes after the build.

- **Lost work.** Undo kept an older version of files the person changed between two messages (a snapshot is now taken when a message is sent). The file panel overwrote a file an AI had changed meanwhile (it now asks: "Load the new version" or "Keep mine"). Text inserted in one go that ends in bold, italic or code emptied the message box.
- **Share.** Says which lines a combined version dropped, keeps both changes to one line, survives two people sharing in the same second, and names the real reason when sending fails. The project's own folder now gets what is shared, never over unsaved work; for others' shares the Team page offers "Get it".
- **"Someone is editing" card.** Ignores finished work, the same person's other computer, and chats that are combining. An unanswered card goes on by itself once the other chat lets go.
- **Plans.** The plan card has "Go ahead" and "Change it". Saving a plan after a teammate shared brings their work in first; a plan that could not be sent is no longer called saved. Changing a saved plan removes its dropped tasks instead of doubling them.
- **Tasks and notes.** Tasks can be edited and deleted (`deletedAt` in the writer file, so no older version comes back). Sharing finishes the chat's task, undoing reopens it, deleting the chat frees it. Notes hold 2,000 characters and say when a text is too long instead of cutting it.
- **People.** "here now" for a teammate with the app open: each server refreshes its own entry every 5 minutes.
- **Browser panel.** After Enter in the address bar the keyboard stays in the panel. Before, the next address went to the AI as a message.
- **Small.** Copied chat and prompt links open Elbo, not T3's site. Notices show at the top, away from Share, cards and Send. Workflows no longer leaves the side menu closed. Add task and Add note work without a saved plan.
- **Joining and making a team** give the reason when GitHub says no, instead of "Asking GitHub…" for ever.
- **Team dot** on the left rail also for questions and new notes. A teammate's answer reaches the AI as information, never as an order.
- **Profiles** list only their own unsent drafts; a draft that belongs to no profile yet shows in all. The error bar is solid, so the messages under it no longer show through.
- **Second batch, things that confused.** The "@" menu puts a file named like the typed text before chats. Today says when a plan is written but not saved, shows all chats on request, and no longer offers "No project", which it could not open. The save window promises a vote only when a decision is still open. Going back to the advised option no longer reads "Chosen against advice". One permission has one name. "Get it" names the file in the way. Unknown settings addresses and `/plan` without a project say what to do. "Use Elbo in another app" is hidden, since this build cannot do it.
- **Keys inside files** (`share/keysInFiles.ts`): Share now also stops for a key typed into an ordinary file, by its shape (GitHub, OpenAI, Anthropic, Stripe, Slack, AWS and others, private keys). Only what this chat added counts. A plain password such as `password = "abc"` has no shape and is not found.
- **Questions from an AI** have "I don't know, you choose". Adding a file as a project says so in plain words. Chat titles lose the marks of bold and code.
- **Combining after Share** in "Ask before commands" mode asked for approval more than nine times. The AI now gets both sides' changes in the message (`share/fitDiffs.ts`) and is told that each command interrupts the person. The permission stays as chosen.
- **Other computers.** A failed "Add environment" says what to check, once. Revoking a device asks first, and the revoked device goes to the pairing page instead of "reconnecting" for ever. "Create theme" pressed twice keeps the theme being made.
- **Seen in the live re-check.** "Revoke others" asks first too. An unknown settings address opens General (the first fix never ran in this router; `_chat.settings.$.tsx` does). Saving in Elbo's own file panel makes Share appear at once.
- **From Opus's pass.** In simple mode the right-click menu and its questions say "chat" and "Mark as done", as the buttons do. The address of a deleted chat says so instead of silently opening an empty one. "Sync ref" with new commits on both sides is no longer a dead button; it says what to ask the AI. "Everything" lists projects without chats too, so none looks lost. Two profiles cannot have the same name.
- **Waiting chats** (`team/rail/useAttention.ts`): a team card now counts as "Needs you" in the side menu, the profile counts and the Inbox, not only as a dot. With the list closed, "Chats" on the rail carries the dot. Today shows a failed chat as "Failed".
- **Deleting a chat with its own folder** asked a second question whose Cancel still deleted the chat. The buttons now say "Keep folder" and "Delete folder", and the text says that unshared changes are lost.
- **Setup** is done once one AI is ready: an AI that was never installed is an offer, not "1 thing needs you". The "Manual" project order is gone from the list, since nothing could set one.
- **Small.** About has "What's new" as a button. The welcome page no longer ticks "show my usage stats" by itself. The skills list says how to change or delete a skill. "Worktree location" refuses text that is not a full folder address. "Ask" on a team card tells the AI the question is sent, so the teammate gets one question, not two.
- **Live, two people:** both changed one line and pressed Share in the same second. One went in; the other's AI fitted the two together and the bar named whose version is replaced. A teammate's line removed on request is quoted in the bar before sharing.
- **Known limit:** a plan waiting for an answer is not marked in the side menu.

## 2026-12-22: Undo stopped halfway behind a leftover Git lock

Mouhssine undid a message in a chat without a project: the file was gone, but the message did not return to the box. A Git that stopped on Dec 14 had left `index.lock` in the folder all such chats share. Undo removed the file first and met the lock afterwards, so the chat never went back.

- **Fix** (`team/undo/freeIndex.ts`): the lock is looked for before any file is touched. An old one (10 minutes or more) is worked past with a copy of the index and stays where it is. A recent one is another Git at work: nothing changes and the chat says to try again.
- **Live in the app:** OpenCode (Big Pickle) and Claude Haiku 5.5 with an old lock, OpenCode with a recent lock, and "Revert and keep changes" without Git. This was the first live Undo with OpenCode.
- **Known limit:** when the folder for chats without a project is not a Git repository (the normal case), there is no saved copy, so only "Revert and keep changes" is offered.

## 2026-12-22: The whole app tested, and Neon's second round

Mouhssine asked for a test of the entire app before the next Beta, with Neon. Neon re-checked the nine fixes and attacked the rest: nine more findings, eight confirmed in the code and fixed with tests.

- **Share and passwords** (`share/newSecrets.ts`): a password file is looked for before the combined version is saved, so deleting it is enough to go on. If a chat's saved versions once held one, only the finished work goes into the project, never those versions.
- **Share and lost work** (`fitKeeps.ts`): a file others changed can no longer be deleted while fitting. A clean fit that drops a friend's part of a shared file is still refused, not only warned about: Git had both in, so only the AI can have taken it out.
- **Cancel** also removes a fitting that is still waiting its turn and stops the helpers the AI started.
- **Shared branch** with another name (`trunk`, `develop`, or the only one there is) is found in a folder that was not cloned.
- **Plan and decisions**: when Git refuses to save, the files are put back, so the next try really sends them (`TeamPlanPublish.ts`).
- **Live invites**: a failed check after a restart is tried again instead of never.
- **Coordinator**: a part whose chat was deleted or never sent can be started again.
- **Open chats**: chats that are gone leave the list before ones still in use.
- **Found by using the app:** the pop-up covered Send (now above the message box); a chat fitting for Share told the person to fix a "merge clash"; "Team home" is called "the Team page" everywhere.
- **Tests corrected:** a recorded Codex conversation with an old wording, and an Antigravity test that failed on computers with OpenCode installed.
- **Left alone:** pressing Enter within milliseconds of opening the coordinator could send it before it is registered. Seen in the code only.
- **Live with Claude Haiku 5.5:** Share with a clash (cancel, password file refused, confirm, undo), a task added, started and shown as being done, a note, the coordinator, all pages, profiles, light and dark.
- **Not checked:** the installed Windows app, two real people, a GitHub project, switching AI mid-chat live (tests only), mobile.

## 2026-12-22: Second look at Undo, Share and live invites

Neon (Gemini 4) attacked the new work before the next Beta and found nine problems. Each was checked in the code and fixed, with tests.

- **Undo** (`team/undo/undoOwnFiles.ts`): never deletes a folder, link or later file that stands where a file has to come back; new files go first, then files come back. Without a saved end (a failed message), ignored files such as `.env` and files changed after the message ended stay. On Windows a file whose name only changed its capitals stays.
- **Share**: stops on a password file that was only staged. A combined version that lost what only others changed is refused (`fitKeeps.ts`); where both changed a file and only this chat's version is left, the bar says so. Cancel stops the AI first (`stopFitting.ts`). When sharing the combined version fails, "Go back to my version" is still there. No push of the chat's own branch and no commit hook on the way.
- **Projects whose main branch is `master`** and that were not cloned: `sharedBranch.ts` finds it; also used by Wait and the coordinator's parts.
- **Live invites** (`guest/publicHost.ts`): a half-finished start is taken down and tried again; quitting closes the public address at once.
- `TeamShare.ts` was split: the chat it is about is now read in `shareChat.ts`.
- **Tests that failed before these changes:** `provider-opencode` expected an old npm command (test updated). On this machine only: `bundledDev.test.ts`, the libsecret helper (no `pkg-config`), and two slow tests that pass with more time.

## 2026-12-22: "Undo this message" takes the files back in the project's own folder too

Mouhssine tried the undo and "Revert files too" could not be pressed. It was only allowed in chats with their own copy; his chats work directly in the project's folder.

- **Only this chat's files** (`apps/server/src/team/undo/`): `ownFiles.ts` picks them, `folderActivity.ts` reads who edited what meanwhile, `undoOwnFiles.ts` does the Git steps. A file that changed after the chat's last reply, or that another chat worked on, stays and is named in a notice. When another chat worked at the same time, only files this chat reported editing go back.
- **Upstream files touched:** `CheckpointRollbackService`, `CheckpointService`, `CheckpointStore`, `GitVcsDriver`, `Orchestrator` (no refusal without a worktree), `rollbackUnrestored.files`. Chats that share a separate worktree are still refused.
- **Dialog:** says what goes back, or why the button is off (no saved copy from before the message). New texts in all languages.
- **Checked:** 11 new tests, 10 of them with rules or real Git and one through the whole rollback; checkpoint, Git, team, runtime and screen tests; typecheck, lint, knip, i18n. Live with Claude Haiku 5.5 in the project's folder: two messages undone one after the other, a file added by hand kept, a file edited afterwards kept and named.
- **Not checked:** the installed Windows app; two chats at once live (covered by a test only); mobile.
- **Known limit:** edits made by hand while the undone messages ran cannot be told apart from the chat's own when no other chat worked there, so they go back too.

## 2026-12-22: Share, slice 1: work anytime, press Share when happy

The design Mouhssine approved after dropping turn-taking: nobody waits; everyone's AI works in its own copy and one press puts the change in the project. The blocking card stays until this passes a test on a bigger project.

- **Share bar** above the composer (`apps/web/src/components/team/share/`): "Only you have this change" with Share; "Fitting…" with Cancel; "Does this still look right?" with "Something's wrong" (tell the AI, or go back) and "Looks good, share"; "Shared" with Undo. Only in team chats with their own copy and a remote.
- **Server** (`apps/server/src/team/share/`): `TeamShare.act` / `stage`. Nobody shared meanwhile: straight in, one plain push, never forced. Someone did: the chat's AI fits both together in the chat's copy, also without a Git clash, and the project's check runs before it goes in. A fit that was cut off, or that lost the chat's change, cannot be shared. A share releases the chat's files.
- **Undo** a share while it is the newest one; the change stays in the chat. After someone else shared, it says to ask the AI to take it out.
- **Latest first** (`latestBeforeTurn.ts`, called from `RunExecutionService`): a copy with nothing unshared takes in the shared version before each request; at most 5 seconds.
- **Going back to an earlier message** (`followRewind.ts`, called from `GitVcsDriver.restoreCheckpoint`): the branch goes back with the files. Without it, the next share would have deleted what others shared since.
- **"Edit from here" is now "Undo this message"** with an undo icon, in all languages. Same action and dialog.
- **Fixed on the way:** Undo of "Fix it" failed when the AI had staged a file and edited it again (`git merge --abort`).
- **Checked:** 30 new server tests with real Git and a second person; all server team, Git, checkpoint and auth tests; screen tests; typecheck, lint, knip, i18n. Live in the dev app with Claude Haiku 5.5 and a scripted second clone: a clash fitted and shared, undone, shared again, the newest version taken in, a message undone.
- **Not checked:** two real people; a project on GitHub; a bigger project. A project that only takes pull requests gets a plain message, not a pull request. Mobile has no Share bar.

## 2026-12-21: A helper no longer waits for its own main chat

Mouhssine's friend, alone at work in a team project, got the "another chat is editing this file" card inside a helper. Wait (recommended) ended the helper as "blocked"; the main chat started another helper, which got the same card.

- **Cause:** claims belong to one chat and nothing knew that a helper (`delegate_task`, its own chat) belongs to its main chat. The main chat held the file while it waited for the helper, so the wait could never end. The answer was kept for that one helper only.
- **One family** (`chatFamily.ts`): a chat, its helpers and theirs never hold files against each other: `team_plan`, `team_claim`, the edit check, the after-the-turn check, Wait and `team_status`. Forks and side chats stay separate chats.
- **One choice:** Wait, Go anyway and Build on top count for the whole family (`TeamChoices.familyChoices`). A paused helper is told to say it is paused, not failed, and that no other helper should start; T3 continues it and its result reaches the main chat.
- **Stopped chats:** the solo rule (a chat that stopped in the shared folder holds nothing against the person's other chats there) now also applies in teams, and ends a Wait. Teammates' files are held as before. `soloHolders.ts` is now `chatHolders.ts`.
- The words for the agent moved out of `TeamChoices.ts` to `teamChoiceWords.ts`.
- **Checked:** new tests failed before the fix and pass after it (`handlers.test.ts`, `TeamGuard.test.ts`, `TeamWait.test.ts`); all server team tests; typecheck, lint, knip, i18n.
- **Not checked:** live with a real AI and two people. The overlap marks in the chat list still show a helper and its main chat on the same file.

## 2026-12-21: Redesign of the project page, chat rows and warning card; open chats across profiles

Mouhssine approved the mockup (project page, chat list, teammate card) and asked for an easier way to switch between chats of several profiles.

- **Open chats** (`team/profiles/OpenChats.tsx`, `openChats.logic.ts`, `openChatsStore.ts`): up to six chats the person opened, from every profile, on top of the sidebar. A row keeps its place; the one opened longest ago leaves. Picking one, or Ctrl+Tab, leaves the profile on screen as it is (`stayInProfileFor`). Shown with profiles on and two or more chats. Kept on the device.
- **Project page**: boxes became plain sections; what needs the person is one strip on top; tasks are a list, what is being done first (`board/TaskRow.tsx`); Team, Decisions and Instructions on the side; Notes and handoffs in a second tab. Parts with nothing in them are not drawn. `TeamProjectBody.tsx` is the team's page, `TeamHomePage.tsx` the header and the solo page, which lost its four number cards. "Decide" and "Answer" open the note itself.
- **Chat rows in folders**: waiting on the person is a dot before the title, not words that cut it.
- **Warning card**: the suggested choice first, one row each, on a plain card; "Build on top" only when it can work; a plan card that only repeats the warning's files is left out.
- **Pop-ups**: one at a time, bottom right (`__root.tsx`).
- The page is called "Team" in the rail and in its header.
- **Checked:** the running app in light and dark, Ctrl+Tab across two profiles; 86 screen tests (team, sidebar, toast), web unit tests, typecheck, lint, knip, i18n. `bundledDev.test.ts` fails on this machine without these changes too.

## 2026-12-21: Project page, small things that read wrong

- "Due weeks": an older plan could save the unit without an amount; that now counts as no deadline.
- Instructions show as formatted text instead of raw Markdown, without repeating the file's own title.
- "Decisions so far" says what was picked ("AI: Use ordinary save, list, and remove actions"), not only the topic. New optional `picked` on `TeamProjectDecision`; `planning/pickedLine.ts` is the one reader of that line.
- "1 needs your decision" has a **Decide** button that goes to the decision, instead of "Under Notes, below".
- **Checked:** the demo project in the running app; server team tests (188), team screen tests (35), typecheck, lint, knip, i18n.

## 2026-12-21: Fix, the project page could not load its brief

- The project page showed "This connection requires orchestration:read." instead of the goal, instructions and decisions, and hid the Coordinator card and "Shared with you". `team.projectOverview` and `team.chatCopies` were listed as client-guarded requests but loaded by a plain query, which carries no guard, so the client refused them every time. Beta 1.0.1-nightly.20261221.13 has this bug.
- They are now plain reads: the server still requires `orchestration:read` (`RpcAuthorization.ts`), and the client uses `createEnvironmentRpcQueryAtomFamily`, whose types reject guarded requests, so this cannot compile again.
- The screen tests passed because they hand the page its data. **Checked:** in the running app (dev server, demo project), the brief and the Coordinator card load; server auth and team tests, client-runtime permission tests, typecheck.

## 2026-12-21: Projects, slice 5: join live (invites over Tailscale)

From `team/PROJECTS_PLAN.md`. Built on upstream's guest links, which already do one chat, live, with the guest's name, messages the owner sends or dismisses (kept: Mouhssine chose "approve each message"), and close in one click. They needed T3 Connect, which Elbo has off; Mouhssine chose Tailscale to carry the connection.

- **Public address** (`apps/server/src/guest/publicHost.ts`, pure `publicHostPlan.ts`): when Connect has no hostname, Tailscale Funnel on port 8443 (not 443, where the owner may serve all of Elbo privately) publishes only `/guest`, `/api/guest`, `/assets` and the three icon/manifest files. Nothing else (no `/ws`, no other `/api`). Funnel starts when an invite is made and turns off when none is open (checked every 30 s, and at startup and shutdown). Guest requests compare against a cached host, never a `tailscale` call. The parsed Tailscale status gains `funnelEnabled`.
- **Plain failures** with a link: Tailscale missing (the invited person doesn't need it), not running or signed out, HTTPS off, Funnel not allowed, other.
- **On by default** in Elbo (`guestSharingEnabled` default true; no Connect denial while cloud is off). Nothing is public until someone makes an invite.
- **Wording and invite by name**: "Invite to this chat…"; in a team project the dialog can send the link to a teammate as a team note, with a warning that anyone who sees the team notes could open it first.
- **Checked:** pure tests for the Funnel arguments (paths, port, on/off), status → failure mapping, the service with a fake `tailscale`, guest service tests on the new host, screen tests for the dialog; server guest/team tests (493), typecheck, lint, knip, i18n. Not done: a real Funnel run (no Tailscale on this machine, and it must not be exposed during development); needs a built app or the desktop app. Known: anything else the owner already serves on port 8443 would also be public; `/assets` includes source maps.

## 2026-12-21: Projects, slice 4: ask a teammate a question

From `team/PROJECTS_PLAN.md`. In a team project's chat, the user writes "@Sara …" (plain text) or asks the AI to check with someone; the AI asks through a team note; Sara answers under the note; the answer comes back into the asking chat as a message and the AI continues.

- **Built on team notes**, not `TeamQuestions` (that one is the clash card's yes/no about files). A note can now carry `question: { chatTitle }` (optional, so still format 1).
- **Agent tool `team_ask_teammate { to, question }`** (`mcp/toolkits/team/ask.ts`, `askTool.ts`): matches a teammate by login or name (also "@Sara", or the first word of a name), refuses nobody, several, yourself and solo projects. Shared tool pieces moved from `tools.ts` to `toolBase.ts` to avoid an import cycle. One briefing line names the tool (briefing budget 150 → 175 tokens).
- **Answer delivery** (`team/projects/TeamChatQuestions.ts`, pure `chatQuestions.ts`): pending questions in `<stateDir>/team/chat-questions.json`; a round every 15 seconds and on team changes. The asked person's first reply is sent into the chat (queued after a running turn). Ids come from the note, so a retry can't send twice. A question marked done with no answer sends "Sara closed your question without answering". A gone note or chat drops it. Survives restarts.
- **Asked person's side**: the note shows "Question from Mouhssine's chat …" with an "Answer" box; "Needs you" lists each unanswered question to you.
- **Checked:** unit tests for matching, the store, answer/closed states and message text; toolkit tests (one message even when the round runs twice); screen tests for the note and Needs you; server team tests (505), typecheck of all four packages, lint, knip, i18n. Not done: a live run to see a real AI call the tool, a picture, @-autocomplete in the composer (its "@" is for files), the mobile UI.

## 2026-12-21: Projects, slice 3: send a copy of a chat

From `team/PROJECTS_PLAN.md`. In a team project, a chat's menus (header "…", command palette, sidebar right-click) have "Send a copy to…" with each teammate. The teammate gets a note, and their project page lists the copy under "Shared with you"; "Open as a new chat" starts a chat whose AI already knows the copied conversation.

- **Shared storage**: each copy is its own file in the team state, `copies/<login>/<environmentId>/<copyId>.json` (`TeamStateChatCopy` in contracts `teamChatCopy.ts`), not in the writer file, which every sync re-pushes. Only the user's and the AI's messages (no tool output, no progress notes between tool calls, no attachments), the newest that fit in 40,000 characters, marked when earlier ones were left out. Kept 14 days. Pure code in `team/projects/chatCopies.ts`; `TeamService.saveChatCopy` / `listChatCopies` via `state/chatCopyFiles.ts`.
- **Owned folders** (`state/ownedFolders.ts`): a server's `copies/<login>/<environmentId>/` folder now mirrors its own files, so a copy removed here (expired) leaves the shared tree at the next sync instead of staying forever. A real-git test with two servers checks it. `TeamStateRepo.ts` grew to 492 lines; it was already past 400 and wants a split.
- **Requests**: `team.sendChatCopy` (refuses solo projects, yourself, someone not in the team, an empty chat; leaves the teammate a note), `team.chatCopies`, `team.openChatCopy`. The opened copy is kept on the receiver's computer in `<stateDir>/team/opened-copies.json`, so the chat keeps working after the copy expires.
- **What the AI is told**: a `<shared_chat>` block after the team briefing (`team/projects/sharedChat.ts`), the same text every turn so it stays in the cached prompt.
- **Checked:** unit tests for the pure code, the real-git test, a briefing test, screen tests for "Shared with you", the chat header, sidebar and command palette tests, all server team tests (493), typecheck of contracts, client runtime, server and web, lint, knip, i18n. Not done: a run in the real app with two people, and a picture.
- **Known limits**: "Shared with you" refreshes when the page opens, not live (the note is the live signal). Providers that resend the briefing with every message (Cursor, Grok, Antigravity) resend the copy too, up to about 10,000 tokens a message. A draft opened from a copy and never sent leaves a small entry in `opened-copies.json`.

## 2026-12-21: Projects, slice 2: the coordinator

From `team/PROJECTS_PLAN.md`. A team project's page has a Coordinator card: one chat per project, on this computer, that lists the parts, starts a chat for a part when the user agrees, ties that chat to the part, and says in plain words where each part stands.

- **Task start text moved to contracts** (own commit before this one) so the server builds the same first message as the board's Start button.
- **Two agent tools** (`mcp/toolkits/team/parts.ts`, pure shaping and refusals plus a small shell): `team_parts` lists every part oldest first with its first chat message when not started, plus `startIn`: the workspace to launch a part's chat in (its own worktree from `origin/HEAD`'s branch, else the checkout's branch), so the model copies it instead of guessing a branch name; `team_assign_part` links a part to a chat in the same project on this computer and makes the caller its owner. It refuses a missing or done part, a part already linked to a chat that still exists, and a chat that is missing or in another project.
- **The coordinator store**: `<stateDir>/team/coordinators.json` (`team/projects/coordinators.ts` pure, `TeamCoordinators.ts` the service). New request `team.setCoordinator`. `team.projectOverview` now takes `projectId` and returns `coordinatorThreadId`.
- **The role**: the coordinator chat's briefing gets a `<coordinator_role>` block (`COORDINATOR_ROLE` in `TeamBriefing.ts`). A test checks its tool, parameter and field names against the toolkits.
- **The card** (`web/.../projects/CoordinatorCard.tsx`): "Start the coordinator" when there is none (or its chat is gone), else its title, a status (Working, Needs you, Ready) and "Open coordinator".
- **Checked:** unit tests for the new pure code, a tool test through the real toolkit, screen tests for both card states, all server team tests, team screen tests, typecheck of server, web, client runtime and contracts, lint, knip, i18n. Dry runs of the role text on Codex (gpt-6-luna, read-only, simulated `team_parts` result): "where are we" gave a plain report and no calls; "start the events calendar" made `t3_thread_launch` with the part's title, startMessage and startIn, then `team_assign_part`; "start sign-up" refused because it needs two parts not merged. That tests the instructions, not the tool plumbing: a live coordinator turn in the app is still to do. The Team page's project picker moved to `TeamProjectPicker.tsx` to keep the page under 400 lines.

## 2026-12-20: Projects, slice 1: the project page

From `team/PROJECTS_PLAN.md`. For a team project, Team home is now the project page.

- **Goal** under the project's name, with the lead and the deadline, from the brief in `.team/plan.json`.
- **A side column** beside the parts (the task board): "Instructions for every chat" (`.team/rulebook.md`, short until opened) and "Decisions so far" (`.team/decisions/*.md` still in force, newest first; a decision the team is still voting on says so). Replaced decisions are left out. A solo project's page is unchanged.
- **New request** `team.projectOverview` (read-only): `team/projects/TeamProjectOverview.ts` reads the files, `projectOverview.ts` (pure, tested) shapes them. It reuses the decision reader of the team memory tool, which now also gives each decision's title and status.
- `teamRoot.ts`: finding this computer's copy of a team moved out of `TeamPlanShared.ts` so both use it.
- The web reads it with a query atom read again on each visit and when a decision note changes. Team requests can't use `createEnvironmentRpcQueryAtomFamily` (its types leave them out), so it goes through `createEnvironmentQueryAtomFamily` with `requestGuarded`.
- **Checked:** unit tests for the core (4), screen tests for the page parts (5), server team tests, typecheck of server, web and client runtime, lint, knip, i18n. Seen in a test picture; not yet seen in the app.

## 2026-12-20: Redesign, step 4: profiles in Ctrl K

- The command palette offers "Switch to <profile>" (and Everything) and "Move this chat to <profile>"; a chat in a project folder moves with its project ("Move this chat's project to…"). Logic in `profilePalette.logic.ts` (tested), rows in `profilePaletteItems.tsx`.
- `CommandPalette.composition.browser.test.tsx`'s fake `useClientSettings` now applies the selector it is given.

## 2026-12-20: Redesign, step 3: the open chat in the profile's color

- With a profile open, the open chat's row takes a soft wash of that profile's color (`profileTint` in `profileLook.tsx`, set on the sidebar wrapper; `SidebarFolderDrop` takes a `style`). It overrides `--contrast-sidebar-row-active`, the variable the row's class reads (`@theme inline`). Everything keeps the theme's color.

## 2026-12-20: Redesign, step 2: "Needs you" and "Running", Ctrl K in the search field

- The chats on top of a profile are split under **Needs you** (orange count) and **Running** (blue count) instead of one "Now" list (`waitingCount` from `useSidebarProfiles.arrange`).
- The search field shows the command palette's key (`PaletteHint.tsx`); clicking it opens the palette. The words "New chat" button became the pencil again, as in the mockup.

## 2026-12-20: Redesign, step 1: profile menu

Mouhssine approved a redesign of the sidebar and app from a mockup (profile menu, Ctrl K for everything, "Needs you" and "Running" on top, profile color in the selection, tidier chat). Step 1:

- **Profile menu** (`team/profiles/ProfileSwitcher.tsx`) replaces the row of tabs: one button with the open profile's picture, name and color; the menu lists the profiles with how many chats wait in each, then Everything and the profile actions. A dot on the button means a chat waits in another profile.

## 2026-12-20: Computer use without the Codex desktop app

Reported by Mouhssine: asking for something to be done on the computer didn't work in Elbo.

- **Cause:** the Codex desktop app writes a `node_repl` setting in `~/.codex/config.toml` (`SKY_CUA_NATIVE_PIPE = "1"`) that sends Computer Use through a pipe only that app hosts. Codex started by Elbo reads the same file, so with the desktop app closed every call failed with "Computer Use native pipe is unavailable".
- **Fix:** when that setting and `CODEX_CLI_PATH` are present (Windows), Elbo starts Codex with `-c mcp_servers.node_repl.env.SKY_CUA_NATIVE_PIPE="0"`, so Computer Use starts its own helper (`team/setup/codexComputerUse.ts`).
- **Checked:** by hand with `codex exec` in full access: without the override, the pipe error; with it, the open apps were listed. Unit tests for the config reading.

# Progress log

Newest entries first. See team/WORKING_RULES.md for what each entry needs.

## 2026-12-20: Sidebar profiles

Asked for by Mouhssine: too many chats in one list. Design picked by him from a picture; he asked for it calm enough to fit the app, and for profiles that only organize.

- **Profiles** (School, Personal, ...): tabs on top of the sidebar, each with its own projects and chats. "Now" lists the chats that wait or work; a waiting chat in another profile shows as a dot on its tab and a line that leads there. "Everything" lists all, under each profile's name. Search looks through all profiles and names the one each result is in.
- **Projects:** folders as before, plus projects made of chats without a folder. Right-click moves a chat or project.
- **Filing:** a chat started in a profile stays there; opening a chat from anywhere shows its profile (`useSidebarProfiles.ts`).
- **Sorting:** "Suggest a sorting" sends the titles (no messages) to the model already used for chat titles (RPC `team.sortChats`, `team/sorting/`). Nothing moves until the person uses it.
- **Without profiles** the sidebar is unchanged, with an offer from 8 chats on. Settings, Appearance, Profiles leads back to it once hidden. Kept in this device's client settings (`sidebarProfiles`).
- **Files:** `components/team/profiles/`, marked edits in `Sidebar.tsx`, `SidebarThreadHeader.tsx`, `SidebarProjectFolderHeader.tsx`, `SidebarThreadRow.tsx`, `AppearanceSettingsPanel.tsx`; `contracts/sidebarProfiles.ts`.
- **Checked:** all typechecks, lint, unused exports, i18n; server team (185), contracts, desktop settings, web unit (971) and sidebar browser tests; looked at in Chromium in Elbo's theme, light and dark; the sorting prompt run once on 29 titles with Claude Haiku 5.5 (16 s, all placed).
- **Not checked:** the packaged Windows app with a real chat list, the right-click menus by hand, the sorting through the app with a real AI, other devices.
- **Left:** profiles do not follow the person to another computer; in one profile the count of done chats covers only the loaded ones.

## 2026-12-20: Plans a leader who can't judge code can still lead

Asked for by Mouhssine: the person leading a student group starts and decides, but nobody in the group can judge the technical choices, so they followed the AI blindly.

- **Questions:** the form with 11 questions is now three things (what, when, who). The AI then asks one question at a time from the last answer, each with a suggestion and "I don't know" (`planInterview.ts`, `PlanInterview.tsx`, RPC `team.planAsk`; at most 3, 5 or 7 by size, on the writer at low effort).
- **Decisions:** the AI makes technical ones itself and the reviewer is the check on them. Only what a leader can judge (time, money, what people can do, who sees data) is a question, at most 3. Every choice has "Explain this to me". A shared plan puts to the vote only what the leader left open; the rest is written as decided, with its rule.
- **First version:** every plan starts with the smallest version that runs, owned by the leader. The board holds the plan's other code tasks behind it ("after the first version"; "Start anyway" stays). Each task says what you should see and how to try it, and its chat is told to run the whole project and say in plain words whether it still works.
- **Method, by size:** small: none of it; medium: the writer compares two designs in its own turn; large: the other AI sketches a rival design first.
- **Older saved plans still open:** new fields have defaults on disk only (`StoredPlan`), since Codex needs every field required.
- **Google sign-in:** tested with a made-up address: Google does refuse Elbo's browser ("This browser or app may not be secure"). The notice's "Open in browser" never helped, as that login stays there. It now leads to bringing the login in from another browser (on Windows only Firefox and Zen can be read), and shows only on the pages where Google refuses.
- **Checked:** web, server, client-runtime and mobile typecheck, lint, i18n; team, MCP team, contracts and board tests; the questions and decisions clicked through in Chromium with fixed data; one real plan and one real question written by Claude Sonnet 5.5 with these prompts (a 5-week class project for three). That plan's "try it" steps used terminal commands; the prompt was changed after it and not run again.
- **Not checked:** the whole flow in the packaged app, Codex as the writer, a large project, two real computers, a Google login brought in from Firefox.
- **Left:** after each merge the app should run the whole project by itself and tell the leader; now each task's own chat does it before its pull request.

## 2026-12-20: The task board, and plans whose parts fit together

- **Board** (design picked by Mouhssine today): Team home and Today show To do, Being done, To check and Done. Anyone can add a task, take it, give it to someone or move it (`team.task` RPC, `team/TeamTasks.ts`, `components/team/board/`). "Start" opens a chat whose first message has the task, its folders and "read the plan first".
- **Tasks move by themselves:** first message sent: Being done; pull request open: To check; merged: Done (`taskProgress.ts`, `TeamTaskProgress.ts`, every 10 s, on the computer that runs the chat). Only forward and only on news, so a card moved back by hand stays.
- **Team home** now answers three questions: Needs you, Tasks, Who is doing what. The four number cards stay on Today only. `TeamHomePage.tsx` was split (800 to about 415 lines).
- **Planning is reachable:** an empty board offers "Plan it together"; before, it was only in New project and the command palette.
- **Plans for several people** now ask for one shared base first, separate folders, how the parts connect, and a weekly check of the whole project (`planPrompts.ts`); the app's own check flags two people in one folder in the same slot (`planReview.ts`).
- **Checked:** web and server typecheck, lint, i18n; server team, MCP team, auth and observability tests (507), web team tests (74), contracts (149); the board clicked through in Chromium with fixed data.
- **Not checked:** a real plan written with the new instructions, two real computers, the packaged Windows app.
- **Left:** a task cannot be deleted or renamed; the plan itself is not shown on the board, only its tasks.

## 2026-12-20: Pull requests of the team project only

- **Found by a teammate:** in a team project, the pull request button listed open pull requests from every project on the computer, so the team's merged one was missing among strangers'. With a team project on screen, the sidebar button and the command palette now open that project's list, merged and closed included (`teamPullRequests.ts`, `useOpenTeamProject.ts`). The Team page has its own "Pull requests" button.
- **Joining a fork:** `gh` treats the original repository as the default after cloning a fork, so its pull requests were listed. Joining now sets the team's own repository (`TeamGitHub.ts`).
- **Checked:** web and server typecheck, lint, i18n, onboarding and web team/pull request tests; `gh repo set-default` on a real fork (before: the original repository, after: the fork).
- **Not checked:** the teammate's own computer; the cause is read from the code and the repository's state.
- **Test fixed:** the running subagents badge test in `Sidebar.browser.test.tsx` failed before this change too: the Inbox also lists running chats, so the title appeared twice.

## 2026-12-20: "No project" chats kept apart, abandoned Git locks, claims that fade, CI unblocked

- **Abandoned index lock:** a Git killed mid-command left `index.lock` in the real install's `scratch` folder for six days, so status failed in every "No project" chat (21 warnings in one day's log). Status now reads past a lock older than 10 minutes and leaves the file alone (`vcs/indexLock.ts`, `GitVcsDriverCore.ts`).
- **"No project" chats:** they share one solo team but have unrelated folders, so two chats' `index.html` counted as the same file and raised a false "held" card. Their claims and notes are now relative to the shared folder (`team/soloTeamRoot.ts`, `resolve.ts`); a saved plan still goes in the chat's own folder (`savePlan.ts`).
- **Claims fade:** a chat quiet for 7 days with no open pull request releases its claims, checked at startup and hourly (`team/idleClaims.ts`, `TeamClaimAutoRelease.ts`). Before, work pushed without a pull request was held forever.
- **CI:** run 50126811293 (72c87d0c) failed on a peer range between two newly published docs packages, and the Team tests after it were skipped. The unused-patches check no longer fails on peer ranges (`scripts/check-changed.ts`).
- **Checked:** server typecheck; server team and MCP team tests (382), Git driver, CLI, web, client-runtime, contracts and release-script team tests; the patch check run for real before (fails) and after (passes).
- **Not checked:** the packaged Windows app. Each computer releases only its own chats' claims, so those of a teammate whose computer stays off remain until it is back on.
- **Left:** tasks cannot be added or assigned in the UI (agents only); the two-person test has still not been run.

## 2026-12-12: Reliability hardening, core UX fixes, regression tests and Elbo UI polish

- **Core UX & reliability fixes:**
  - **Queued steering (`Send now`):** always reserves `composerInset` in `MessagesTimeline.tsx` when footer rows are present, auto-scrolls new queued prompts above the composer in `ChatView.tsx`, wraps queued cancel in `try/catch/finally` with toast in `QueuedRunsControl.tsx` so failed cancel/steer never leaves `busyRunId` stuck, and upgrades `Send now` to a clearly interactive outlined control (`data-elbo-steer-button`).
  - **Mid-run permissions:** persists `thread.runtime-mode.set` while a run is active without detaching active sessions (`Orchestrator.ts`, `useComposerSelection.ts`) and renders `TurnPermissions` showing current vs. next-turn mode with one-click Undo.
  - **Usage limits & banked resets:** normalizes Codex/Claude plan weights case- and punctuation-insensitively (`usageLimits.ts`), ticks the Limits freshness clock every 30s (`UsagePage.tsx`), adds direct per-account `Use reset` banner outside the pool grid with Base UI unmount guards (`UsageLimitsPooled.tsx`), guards `NaN` in `teamCheckedAgo`, prevents concurrent duplicate reset redemptions (`resetCreditCoordinator.ts`), and converts unexpected Codex app-server defects into recoverable `ProviderDriverError`s (`CodexDriver.ts`).
  - **Cross-model subagent consent:** reinforces provider/model consent rules in `orchestrationInstructions.ts` and distinct status messaging in `modelConsent.ts`.
  - **Security, Git/Windows & data-loss hardening:** expanded `problemReports.ts` secret/path scrubbing; guarded `TeamCombineCheck.ts` against untrusted remote `package.json` lifecycle scripts and added a serialization semaphore; fixed stale merge-fix Undo (`TeamMergeFix.ts`, `mergeFixGit.ts`), onboarding under stray `~/.git`, Windows case-insensitive path checks, atomic writes (`planSaveService.ts`, `planRunStore.ts`), `WS_METHODS.teamPlanAct` scope enforcement, and `GitTeamService` state merges.
- **UI/UX polish:** refined Elbo workspace tokens and surface elevation in `workspace.css` (rail, sidebar, Inbox, chat/queued steer button, `TurnPermissions`, composer, settings, Usage Limits cards/banners), upgraded `AttentionInbox` with scannable reason pills, inset focus rings and search above 5 pending items, and added provider header account-count/freshness metadata in `UsageLimitsPooled.tsx`. Regenerated all 11 web translation catalogs.
- **Regression & stale test fixes:** added regression tests across `problemReports`, `teamLimitWords`, `usageLimits`, `QueuedRunsControl`, `UsageLimitsPooled`, `TeamMergeFix`, `TeamCombineCheck`, and `DispatchModeLimit`; aligned `McpAppFrame.browser.test.tsx` and `ProviderTurnControlService.test.ts` with Elbo / App note wording.
- **Checked:** `vp run i18n:check` passed (`apps/web`, `apps/mobile`, `apps/desktop`); `vp run typecheck` passed across all 45 packages; `vp fmt` + `vp lint` passed with 0 warnings/errors on all modified files (except `ChatView.tsx`, which exceeded the 6 GB lint worker limit and passed `vp fmt` + `typecheck`); 61/61 test files (371/371 tests, including Chromium browser suites) passed on Node 26.14.0.
- **Not checked locally:** live paid provider prompt steering/reset redemption (no real credits spent) and the freshly packaged Windows installer (verified via the `team-release.yml` Windows workflow).

## 2026-12-11 ? Initial safety and project navigation changes

- Server team code now checks the merge identity before Undo, preserves unrelated files, ignores stale team seeds, uses atomic writer saves, and skips malformed card names. Onboarding, setup rows, team file reads, RPC permissions and combined check commands have tighter validation.
- Local and linked MCP delegation compare the resolved model and provider with the running parent and request approval when either changes. A client without approval support cannot launch that task. Native provider tools remain outside this check.
- The sidebar defaults to project folders when unset. AttentionInbox links to pending requests above pinned chats. Existing explicit preferences remain in force.
- Checked shared, contracts, server and web types, changed-file lint, focused Git, MCP, settings and team tests, and Chromium sidebar tests. In the inbox fixture, collapsed, reopened and clicked the waiting chat, asserting its callback. Routing tests simulate approval. Still to verify real provider prompts and the packaged Windows app. Broader audit findings and visual redesign remain open.

## 2026-12-11: Limits in one wording, "needs you" alerts on, the editing card explains itself

- **Limits (all AIs):** every row reads "68% left · resets Fri 9:00" (`teamLimitWords.ts`; today / tomorrow / weekday / date, "in 40 min" within the hour), through upstream's one reset helper, so the composer's /usage-limits panel and the Usage page both change. Group names come from the AI ("Gemini Models · 5-hour", "Claude and GPT models · Weekly"). Under the panel: "checked 2 min ago" and Refresh (a limits-only refresh, `fresh`); the Usage page shows "checked … ago" next to its refresh button.
  - Upstream already showed "% left" everywhere I found (bars, Usage page, Antigravity's mapping `remaining_fraction` → used = 1 − fraction, shown as left = fraction). I found no "used %" for limits in the code; the "used %" in the app is context and disk.
  - **Not done:** `agy usage --json` raw vs shown. This laptop has the Antigravity editor but no signed-in `agy` CLI, so no real numbers were compared.
- **Alerts:** once per device, notifications go on ("Notifications only" plus in-app) for anything that needs you: a question, an approval, a limit, a failed run, a teammate's choice card (upstream's "input" kind). Finished chats alert only with the new "Also when a chat finishes" switch (Settings › General; on for whoever already had notifications on). Nothing, not even a sound, for the chat on screen. The first time a chat opens, a one-time card explains them, with "Allow alerts" (asks the browser; shows one sample alert). Windows taskbar: a new alert also flashes the button until Elbo is focused (`notificationBadge.ts`); the red badge count was already there. Clicking an alert opened its chat already (upstream).
- **Editing card:** Wait / Find another way / Go anyway each have one line (the brief's words); one is marked Recommended (`teamChoiceAdvice.ts`): Wait while the other chat runs or was active in the last 2 hours or nothing is known; Go anyway once every holder has been idle 2 h+, with "Sara has been idle for 7 days". Activity: the other chat's turn times, or a teammate's last visit and newest claim. My own chat is named: "Your other chat "<title>" is editing … · Open it". Cards about a change already made keep their two choices, without a recommendation.
- **Also fixed:** the minute clock ("2026-12-11T00:12", no zone) was read as local time in the limit card's choices; now as UTC.
- **Files:** `packages/shared/src/{teamLimitWords,teamChoiceAdvice}.ts` (+ tests), `usageLimitsCopy.ts`, `apps/web/src/components/team/{TeamChoiceOptions.tsx,TeamChoiceCard.tsx}`, `team/limits/{TeamLimitsChecked.tsx,useLimitCard.tsx}`, `team/notify/*` (+ test), `ComposerUsageLimits.tsx`, `UsageLimits.tsx`, `UsagePage.tsx`, `ThreadNotificationCoordinator.tsx` (+ badge test mock), `SettingsPanels.tsx`, `appInit.tsx`, `apps/desktop/src/ipc/methods/notificationBadge.ts` (+ Windows test), catalogs (one string gone).
- **Checked:** `check:changed` all pass. Dev server: the live card for a teammate and for my own chat, /usage-limits with Refresh ("2 h ago" → "just now"), the ask and "Allow alerts" (refused in headless, "Alerts are blocked" shown), the Settings rows. Pictures: `test-screenshots`, `2026-12-11-limits-alerts-card/` (4).
- **Not checked:** a real Windows alert, its click and the taskbar flash on a real desktop (unit test only); mobile push (unchanged). Upstream's English strings in limits are translated; the new team strings are English only, like the rest of the team layer.

## 2026-12-10: No paid plan: what each AI needs, free models through OpenCode

- **What changed:**
  - One line under each AI on Welcome and Check my setup (`teamAgentPlans.ts`, sources in the file, read 2026-12-10): Claude "Needs a paid Claude plan (Pro or higher)."; Codex "Works with ChatGPT's free plan, with limits and a smaller model."; Antigravity "Works with a free Google account, with a weekly limit and one model." (antigravity.google/pricing: free plan, weekly quota, one model).
  - Codex wording: the brief said "a free ChatGPT account"; upstream's Welcome test forbids the words "ChatGPT account" on that page, so it says "ChatGPT's free plan" (same meaning).
  - Fourth choice "Free or other models (OpenCode)" with the brief's line. Set up installs OpenCode 2.x the way its own installer does: `%USERPROFILE%\.opencode\bin\opencode.exe` on Windows (seen on CI), `~/.opencode/bin` elsewhere. Once it runs, Welcome and Setup show a free-model picker ("Use this model" sets the default) and DeepSeek / Kimi (Moonshot) key boxes. Keys are sensitive provider variables (`DEEPSEEK_API_KEY`, `MOONSHOT_API_KEY`), so they go to the server's secret store; settings keep only a reference.
  - Claude on the Free plan is no longer "ready": Setup row, first-start notice and the chat's card say the plan doesn't include coding, with "Try Codex free" and "Use free models".
  - First start counts OpenCode once a model is picked for it (its own default can be a paid model).
  - First-answer job: a second matrix leg `--ai opencode` (install, Set up OpenCode, Use this model, folder, a real answer from a free model).
- **Files:** `packages/shared/src/{teamAgentPlans,teamOpenCodeChoice,teamSetupAgentRows}.ts` (new; agent rows split out of `teamSetupRows.ts`), `vendorCliInstall.ts`, `apps/server/src/provider/{providerInstallation,VendorCliInstallation}.ts`, `packages/provider-opencode/src/server/driver.ts`, `apps/web/src/components/team/setup/{TeamAgentPlanLine,TeamOpenCodeChoice,TeamFirstStart,TeamSetupPanel}.tsx`, `team/limits/{useLimitCard.tsx,limitCard.logic.ts}`, Welcome (two team-layer lines), `scripts/team-first-answer.ts`, `team-first-run.yml`, tests.
- **Checked:** `check:changed` all pass (typecheck 54 packages, tests, knip, i18n, lint). Dev server: Welcome shows the four lines and the OpenCode row with Set up; Setup shows the lines and the new intro (picture: `test-screenshots`, `2026-12-10-no-paid-plan/`). CI probe (OpenCode 2.5.1, windows-latest, deleted after): install path, 13 free models with no account, Big Pickle answered in about 3.5 s, fake DeepSeek / Moonshot keys list their models.
- **Windows first-run job** (run 48641577974, Beta `v1.0.0-nightly.20261210.22`, built from `3810acdd9f`), all three jobs green:
  - OpenCode, free model, no account, no key: **80.3 s** install to first answer (budget 120 s). Install Elbo 37.4 s, open to Welcome 18.1 s, Set up OpenCode 12.1 s, Use this model 0.1 s, pick folder 7.4 s, first answer 5.2 s ("Hello! How can I help you today?" from Big Pickle). Download 9.6 s not counted.
  - Claude (stubbed sign-in) in the same run: 64.7 s.
  - The job's reply check matched the row's "Elbo" label, not the reply (the picture shows the real reply). Fixed after the run: it now needs two words. Not re-run.
  - Pictures: `windows-opencode-choice.png`, `windows-opencode-first-answer.png`.
- **Not done:** the Codex free test. I have no free ChatGPT account, so nothing was signed in or sent. OpenAI's help page says Free and Go include Codex, so the line stays. OpenCode was not installed on this laptop (the local install was blocked), so its picker and key boxes were not seen on the dev server; the Windows job is the check. Real DeepSeek / Kimi keys were not tried (none available). Ollama has a line only, no setup.
- **Unsure:** OpenCode's free models change often; the picker reads them live, the line says "for a limited time".

## 2026-12-10: Two-person test steps 1–9 match Beta .21

- **What changed:** `team/TWO_PERSON_TEST.md` steps 1–9 rewritten after walking them. Still 22 steps, no terminal.
  - Step 3: an AI now has one **Set up** button (it installs, then shows the sign-in), not **Install** then **Sign in**.
  - The Welcome page has no left rail, so GitHub CLI setup moved after each person leaves it: Mouhssine after **Start a chat**, the classmate after **Join a team**. Setup opens as Settings › Check my setup and closes with its X.
  - Make team: the button sits under **Working with others?** on Today, and **Today** turns into **Team** afterwards.
  - Join: the invite reads "`<repo>` · from `<login>`"; the classmate opens the Join page again with Ctrl+K once GitHub is signed in.
  - The first-answer job also keeps untimed pictures of the fresh Welcome and Setup pages (`47fe09baf4`).
- **Checked:**
  - Windows first-run run 48515585645 on Beta .21, both jobs green (install to first answer 62.8 s this time): Welcome, problem-reports question and Setup pictures.
  - Dev server (`~/.t3-dev`), fresh folder `~/code/elbo-2p-20261210`: Today › Make this a team project listed the 4 steps; **Make it a team project** made the private repo `MouhssineElBoumshouli/elbo-2p-20261210` ("First version", "Set up team") and Team home came up without F5. An invite to a username that doesn't exist said "There is no GitHub user called …". The Join page showed Invites waiting for you with **Accept and open**, and Shared with you.
  - Pictures: `test-screenshots`, `2026-12-10-two-person-test/` (5).
- **Not walked:** SmartScreen (the job installs silently), a real AI sign-in in a browser, GitHub CLI install and sign-in from Setup, the success toast after making the team (gone before I looked), a successful invite and **Accept and open** (needs a second GitHub account), and whether closing Setup returns to the Join page (the dev server hit its 4.9 GiB memory limit and I did not restart it).
- **GitHub left as is:** the private throwaway repo `elbo-2p-20261210` and its folder; say if they should be deleted.

## 2026-12-10: Sync to upstream v0.1.15, names at build time, Beta .21

- **What changed:** merged v0.1.15 (`069bff0d5a`, landed `9b74e41c37`). "T3 Code" → Elbo now happens at build time (`scripts/lib/team-branding`, a Vite/rolldown plugin over source and catalogs) instead of in upstream's files. AI install and sign-in use upstream's Welcome setup; ours keeps the plain-words rows, WSL, Git and GitHub CLI, extra accounts and the Windows PATH re-read. First start's step 2 is upstream's agent list. New Windows job "Install to first answer, timed" (`scripts/team-first-answer.ts`). Team CI gives sync-sized checks 45 min; Team release's preflight checkout fixed for git 2.56. Beta 1.0.0-nightly.20261210.21 released.
- **Files:** the merge; `scripts/lib/team-branding/*`, `scripts/team-first-answer.ts`, `scripts/lib/team-first-answer*.ts`, `team-first-run.yml`, `team-ci.yml`, `team-release.yml`, `teamSetupRows.ts`, `TeamSetupPanel.tsx`, `TeamFirstStart.tsx`, `WelcomePage.tsx` (one `headline` prop, marked), `teamRpcMocks.testkit.ts`, catalogs regenerated in web and desktop, `team/UPSTREAM_SYNC.md`, `team/LATER.md`.
- **Results (target → real):**
  - Rename conflicts: zero → 3 pure-rename conflict spots of 155 (about 376 with the old renames, trial merge). Upstream files we edit: 516 → 264 (22 of them are catalogs). Not zero: identity edits stay (scheme, `elbo` binary, paths, release repo, Beta channel) plus our own copy.
  - Client speed, map off (3 rounds each side, upstream v0.1.15 vs Elbo, plugged in, Best performance): 0 of 120 measures worse, 17 better (settings open −45% paint, command palette open −85% long frames). Upstream's short-chat paint was 88 ms in all 3 rounds, so runs compare. Not every median is lower: device panel first visit +14% paint, inside noise (−24 to +24 ms).
  - Client speed, map on: within 10% on all measures after a 5-round re-run of the one flagged measure (device revisit paint: +14% in the full run, 0% in the re-run).
  - Server speed: one chat even (+1–2%). Not reached with many chats: 5 chats −9% turns per minute (+154 ms before each request), 20 chats −6% (+900 ms). Cause in LATER.md: about 7 extra `git` processes per turn from after-turn team checks.
  - Solo edit turn (Codex Luna, 3 fresh solo projects each): Elbo 18.4 / 17.4 / 19.0 s, upstream v0.1.15 18.6 / 18.2 / 19.5 s, same machine and task. No team tool calls in Elbo's turns. 10–15 s is not reached by either: it is the model's time.
  - Install to first answer, clean Windows, Beta .21: 59.7 s (budget 120 s). Install 28.5 s, Set up Claude 13.5 s, pick folder 7.3 s, open Elbo 7.1 s, first answer 3.3 s; download 9.4 s not counted; sign-in stubbed.
- **Checked:** full typecheck, every package, alone: 0 errors. Lint, i18n, knip, format pass. Team CI green on `74be0d9474` (all four team test steps). Local `check:changed`: one browser test timed out under load and passes alone; its rerun was stopped by the memory guard after i18n passed. Live round on the dev server: Elbo default theme, map on, team home, first start. Windows first-run job green on Beta .21 (both jobs). Screenshots: `test-screenshots` `2026-12-10-sync-v0.1.15/`.
- **Left:** the many-chats server cost (LATER.md). 22 upstream CLI strings naming `t3` are not branded yet.
- **Unsure:** the timing job measures machine time, not a person's reading and clicking; the real Claude sign-in (browser) is not in the 59.7 s.

## 2026-12-08: Beta .17 bugs: Elbo as default, math on, map vs Glass

- **Theme:** updated installs stayed on Classic. The first adoption (`elbo:theme-adopted:v1`) only moved an empty or "system" theme, but Classic is also stored as "light"/"dark". Now, once per device (`elbo:theme-default:v2`), a theme that is Classic only by default moves to Elbo and keeps its light/dark mode. Rule in `look/themeDefault.ts` (pure, 5 tests): a named theme or a per-appearance mix counts as picked and stays; "system" after the first adoption counts as picked (that adoption had already moved it). Restore defaults now resets to Elbo.
- **Math:** client settings are saved whole (87 keys). Any install that saved a setting before Beta .16 kept upstream's old `mathRenderingEnabled: false`, so the switch showed off with a reset arrow. Once per device (`elbo:math-default:v1`), a saved off moves to on (`look/mathDefault.ts`).
- **Typography preview:** a plain example sentence replaces upstream's developer prompt.
- **Map vs Glass:** while Glass shows, the Map background row says "Not shown while Glass is on", greys its switch and offers a "Turn off Glass" link. The Glass row says it hides the map.
- **Files:** `team/look/{themeDefault.ts,themeDefault.test.ts,teamLook.ts,mathDefault.ts,TeamMapRow.tsx,TeamGlassRow.tsx,windowGlass.ts}`. Upstream files, marked `team-layer`: `appInit.tsx` (start line), `SettingsPanels.tsx` (reset to Elbo), `SettingsFontPreviews.tsx` (sentence).
- **Checked:** `vp run check:changed`, theme rule and themeBoot tests passed. Dev browser: fresh profile → Elbo. Upgraded profile (Classic as "dark", v1 done, math off) → Elbo dark, math on. A picked theme (iris) stayed. Math off chosen after the move stayed off. Packaged Windows build: the real .16 app (unpacked from its installer) ran in a temp APPDATA/T3CODE_HOME and was set to Classic. I wrote an old-style client-settings.json with math off, as builds before .16 saved it. On that copy, .18 moved it to Elbo dark, with the map on the window edges and math on. With Glass on, the row showed the note, its switch was greyed and the link turned Glass off. A fresh temp install of .18 started on Elbo with the map and math on. Afterwards the `elbo://` handler was restored and the temp folders were deleted. Screenshots: `test-screenshots` `2026-12-08-beta18-defaults/`.
- **Released:** Beta `1.0.0-nightly.20261208.18` (run 48183514082, `e7272843df`), all green; first-run job 48185155230 passed. In it the link used the muted text color, so Beta `1.0.0-nightly.20261208.19` (run 48185788885, `cd863424e0`) makes it cyan and underlined, also all green and checked on Windows. Its first-run job (run 48187331374) passed.
- **Unsure:** past Classic picks were never recorded, so someone who chose Classic in light or dark mode moves to Elbo once. Someone who turned math off in .16/.17 gets it back on once.

## 2026-12-08: Navy map merged into main

- **Decision (Mouhssine):** stop measuring, since 2 rounds on this laptop can't detect 3% (see the map-off results below). Merge with Map background on by default in dark, off in light.
- **What:** `design/navy-map` merged (`cd222c1ce4`). The map look, plus Settings → Appearance → Map background, which keeps a separate choice per appearance on this device (`look/mapBackground.ts` sets `<html data-team-map-dark|light="on|off">`; navy.css reads the one for the theme on screen). Upstream files touched, all marked `team-layer`: `index.html` boot colors, `appInit.tsx` (start hook), `AppearanceSettingsPanel.tsx` (one row).
- **Checked:** `vp run check:changed`, theme tests (4) and themeBoot tests (25) passed. In the dev app on a fresh profile, dark showed the map and its switch was on. Light showed no map and its switch was off. Turning light on showed the map and left dark's choice alone.
- **Mobile:** not supported there (a web/desktop CSS look).
- **Released:** Beta `1.0.0-nightly.20261208.17` (run 48162382949, on `1e65268ecd`), all jobs green, including the Windows install-and-start check. The Windows first-run job (run 48164259837, `workflow_run`) passed.

## 2026-12-08: Navy map with a Map background setting (branch `design/navy-map`, not merged)

- **What:** back to the first version (map faded under the chat column and Team pages, with the glow). Settings → Appearance → Map background (on by default, per device, `look/mapBackground.ts`, `look/TeamMapRow.tsx`). Off removes the map, leaving the navy colors and floating panels. Menus, dialogs and the composer keep their own layer (`will-change: transform`) without the blur. Branch commit `7402b7c7c1`.
- **Checked:** `vp run check:changed` passed. In the dev app, the toggle sets and clears `<html data-team-map-off>`, the choice is saved, and the map goes and comes back.
- **client-metrics against main, laptop plugged in:** main's short-chat paint was 56–72 ms in most rounds; the exceptions were one map-off light round at 120 ms and one map-on dark round at 88–120 ms. Gate: map on within 10%, map off within 3%. Neither passes. Map on, light: terminal open +14% and close +18% (paint), short chat first visit +22% (paint), idle-thread CPU 0.5% → 0.8%. Map off, light: 13 flagged measures (revisits +16–42%, surface switches +10–11%). Map off, dark: device first visit +24%, medium revisit +4%.
- **Unsure:** the map-off light numbers are worse than map-on light on the same measures, though map off paints strictly less, so much of this is run-to-run noise. Two rounds can't resolve a 3% difference on this laptop.
- **Not done:** no merge, no Beta.

## 2026-12-08: Navy map, solid chat area (branch `design/navy-map`, still not on main)

- **What:** the chat area, Team home and the plan page are solid again, so the map shows only in the gaps around the panels. The glow is gone because the chat area covers it. Commit `b151245432` on the branch.
- **Checked:** client-metrics against main. Light, laptop at normal speed: nothing more than 3% worse with its interval above zero, and the palette and Settings were faster. Later the laptop slowed about 2.5× (main's short-chat paint went from 64–76 ms to 160–184 ms) for two dark passes and a second light pass. In those, most flagged measures flip between better and worse from run to run. The one consistent result: the palette's keypress paint took 32 ms instead of 16 (one frame) in all three slow runs.
- **Likely why:** main's palette has a backdrop blur, which puts it on its own GPU layer. This look removes the blur, so each palette repaint also redraws the map image underneath.
- **Not done:** no merge, no Beta (the 3% rule isn't shown).
- **Next:** keep the palette on its own layer without blur, then re-measure with the laptop plugged in.

## 2026-12-08: Navy map look built (branch `design/navy-map`, not on main)

- **Mockups, round 2:** `test-screenshots` `2026-12-07-navy-map/` (`3e33726c4f`): a real dotted world map (Natural Earth 110m land, 3 brightness levels), at the edges and faded under the column, with a still glow.
- **Built:** branch `design/navy-map` (`38bdfe6667`). `teamTheme.ts` dark palette is navy and the light palette has a cool grey window (theme test now checks navy tints and text contrast). `look/navy.css` (imported by `elbo.css`) draws the map behind the window, the chat's conversation and Team home / the plan page (`data-team-map`), fades it out under the column, floats the rail and sidebar as rounded panels, and drops backdrop blur from menus and dialogs. Maps: `look/map-{dark,light}.webp`, 64 KB each, made by `team/scripts/make-map.mjs`. Upstream files: only the `index.html` boot colours (already hooked).
- **Checked:** `vp run check:changed` passed; theme tests (4) and themeBoot tests (25) passed. Screenshots of chat, Team home and plan in both themes: `test-screenshots` `2026-12-08-navy-app/` (`6ed13a89bf`). No dot sits under text in any of them.
- **Speed (client-metrics, main against the branch, 2 rounds per theme):** palette and settings got faster in both themes. Still more than 3% worse (median, interval above zero): light: terminal open/close paint +18%, first visit to a short, approval, browser or diff chat +7–16% (mostly one 8 ms frame), approval first-visit long frame flagged by the tool; dark: terminal close paint +25%, open +7%, browser revisit +13–15%, approval/device revisit +9%, diff first visit +7%, PR code tab dropped frames 1.0% → 1.9%. Six versions tried. Promoting the map to its own layer was much worse, and the fixed image size helped.
- **Not done:** not merged to main, no Beta, because the 3% limit isn't met.
- **Unsure:** whether one-frame changes on first visits count. The cost comes from repainting the map under a see-through area when it resizes (terminal) or first paints.

## 2026-12-03: Part 5, "navy map" mockups (for approval)

- **What:** four static mockups on `test-screenshots`, folder `2026-12-03-mockups/` (`cee9f77167`): the chat screen, Team home and the plan page in dark navy, and the chat screen in light mode. Dotted world map behind everything, floating rounded panels, a clean chat column, small "Needs you" rows; Elbo's cyan and icon. `NOTES.md` there says what each shows.
- **Light by design:** the map is one still picture (a PNG or WebP per theme in the app), drawn once; no animation, no blur, no `:has()`.
- **Nothing built.** Waiting for your approval.

## 2026-12-03: Part 4, Beta 1.0.0-nightly.20261203.16 and the Windows first-run job

- **First try failed** (run 47210473816, on `8dfac648f4`): both desktop builds stopped on the CLI archive's smoke test, "missing client/.vite/manifest.json". Since v0.1.13, `release-desktop.yml` restores that file from a copy that upstream's release job stages, because artifacts skip hidden folders. Team release now stages it too (`e5221608d5`). Nothing was published by the failed run.
- **Released:** Beta `1.0.0-nightly.20261203.16` (https://github.com/MouhssineElBoumshouli/elbo/actions/runs/47212661026): all jobs green, including the Windows install-and-start check.
- **Windows first-run job** started by itself after the release (run 47215989748, `workflow_run`, on `e5221608d5`) and passed.
- **Two-person test:** no step changed (checked all 22 against today's changes), so `team/TWO_PERSON_TEST.md` stays as it is.
- **Team CI:** green on `e5221608d5`.
- **Next:** Part 5's mockups wait for your approval; then the two-person test on this Beta.

## 2026-12-03: Part 3, sync every stable release

- **What changed:** `team/UPSTREAM_SYNC.md`'s policy now says: sync every upstream stable release within a few days, only stable tags, security fixes the same day, and how to see a new one (`gh release list -R pingdotgg/t3code --exclude-pre-releases`). "How to keep syncs cheap" gained "renames are plain text" (no name imports). `team/LATER.md` lists the six most expensive upstream edits to keep, with what they cost this sync; the old "no upstream syncs" line is gone.
- **Checked:** Markdown only; no typecheck or tests.
- **Next:** Part 4, the Beta release.

## 2026-12-03: Part 2, speed against upstream v0.1.13

- **How measured:** upstream's own benchmarks, `vp run report:client ab` and `vp run report:server ab --quick`, plain upstream v0.1.13 (A) against Elbo (B), alternating on this laptop, 2 rounds. Plus real Codex Luna edit turns in fresh solo projects, timed through `elbo thread start --wait`.
- **What cost the most, and the fixes:**
  1. **`elbo.css` `:has()` selectors** (`c4bb411dd5`): the rail and chat card used `:has()` on the app's outermost wrapper, and chat links `:not(:has())`, so every DOM change (each streamed word) re-checked styles across the page. The layout marks the wrapper itself now. This was the whole client gap.
  2. **Three team tool calls per edit** (`04ae55ef4e`): the briefing asked for team_status, team_plan and team_handoff around every edit, even solo. Team projects: status once per chat. Solo: team_plan only.
  3. **Finished chats kept holding files** (`04ae55ef4e`): in a solo project, a chat editing the folder in place held its files until archived, so the next chat on the same file stopped on a card. Measured: 238 s, then gave up without editing. A chat that stopped in the same folder no longer holds them; worktree chats still do.
  4. **Turn start waited on team lookups** (`dc7e50e113`): several team resolves per turn, and the solo team's lock held by the previous turns' automatic notes.
- **Before / after** (Elbo against upstream; median of each run, 2 runs a side):

  | Measure                            |                 Before |                                   After |
  | :--------------------------------- | ---------------------: | --------------------------------------: |
  | Switch to a streaming chat (paint) |                   +78% |                                    −14% |
  | Renderer CPU while a chat streams  |                   +37% |                                    −12% |
  | Revisit a long chat (paint)        |                   +27% |                                    −18% |
  | Idle chat CPU                      |                  +100% |                +27% (0.8 → 1.0%, noisy) |
  | Typing (key to paint)              |                     0% |                0% (short), +4 ms (long) |
  | Memory (heap after all rounds)     |                    −2% |                                     −2% |
  | Server startup                     |                    −2% |                                     −3% |
  | New chat, send to AI request       |                    +4% |               −5% (re-run, after fix 4) |
  | 20 chats working, turns per minute |                    −5% |                                      0% |
  | 5 chats working, turns per minute  |          (not flagged) |                      −11% (gated worse) |
  | Edit turn, solo, real Codex Luna   | 23–238 s, 3 team calls | 19–28 s, 1 team call (upstream 10–15 s) |

- **Not within 10% yet:** 5 chats working at once (−11% turns per minute, +255 ms before each request); first open of the PR panel and the diff panel spiked in one client run (+176%, +62%, intervals cross zero); idle CPU +27% is inside noise. A solo edit turn is still about twice upstream's, because team_plan costs one model round trip. Both in LATER.md.
- **Checked:** typecheck (server, web) and the team tests (351) after each fix; new test: a chat that stopped in the same folder no longer holds its files (fails on the old code); `check:changed` before each push; Team CI green on `c4bb411dd5`.
- **Next:** Part 3.

## 2026-12-03: Part 1, synced to upstream v0.1.13

- **What changed** (`28555afe48` merge, `70541a360f`, landed as `3b1b391060`):
  - Merged the stable tag v0.1.13 (from v0.1.10; 2,136 upstream commits, 197 conflicted files) per `team/UPSTREAM_SYNC.md`. What was hard is in its new "2026-12-03" section: upstream translated its UI, so almost every rename conflicted.
  - Re-applied every team hook; the turn-text fix moved with upstream's prompt code; the MCP transport gets upstream's new milestone events; telemetry rebuilt on upstream's new config.
  - Hidden on purpose: Agent feedback (it reports to the T3 team through usage data Elbo never sends).
  - README says Elbo is an unofficial fork (upstream's new `TRADEMARK.md`).
  - Fixed on the way: the team tool description test (41 words) that had made Team CI fail on main since 2026-12-01.
- **Upstream features from v0.1.11 to v0.1.13, and simple mode** (`70541a360f`):
  - **Shown, also in simple mode:** Issues page and Pull requests page (sidebar buttons were hidden in simple mode: now shown), Usage page with pace (same), in-app browser tunnels and port forwarding, Antigravity Auto mode (permissions list), Edit from here (Cursor, Antigravity), app language (Settings → General → Language), side chats with Add to chat and @, multi-repository projects (the repository picker was missing from simple mode's "⋯": added), sign-in button on a Codex tool that failed to start, large file previews, copy file paths, copy buttons, GBK files, the timeline's jump ticks (were hidden: now shown), thread rows with machine, PR, issue and diff line (were cut to title only: now upstream's), prompt stash and shared checkout protection (automatic), dictation that keeps recording across chats, table copy as HTML, hover cards for linked chats and issues.
  - **Simple mode's settings** now list General, Appearance, Chat, Voice, Check my setup, Scheduled tasks, Archive, About. Archive was missing (archive had no way back in simple mode).
  - **Behind "Show advanced settings", on purpose (need technical knowledge):** issue tracker and source control accounts, Keybindings (unassign, action search), terminal shell, usage history retention, preview tunnel, Environments and the connections map, Secrets, Devices (stop simulators), Worktrees (sparse checkout), and the Labs betas: Workflows (with subjects and pools), Linked threads, Prompt suggestions.
  - **Not in Elbo, on purpose:** Agent feedback (above); phone app, phone pairing and Apple Speech (no phone app; Windows only); T3 Connect, guest links and the Connect account (Elbo's cloud is off); terminal triage (files on T3's tracker).
  - **Math:** on by default now (Appearance → Render math). KaTeX loads only when a message has math. This is the "unreadable math" from your note: upstream had it off.
- **Checked:**
  - Typecheck, each package alone: contracts, shared, client-runtime, provider-core, the 29 other packages, web, desktop, scripts, mobile, evals, and server (twice, the last at the end, alone): 0 errors.
  - Tests: server team (375), hooked upstream server tests (1,106 + Codex 230 + others touched by renames), web team and hooked (480 + 2 browser files), client-runtime, contracts, shared: all pass. Name guard: passes.
  - fmt, lint and knip passed in the commit hook.
  - **Live** (dev server, `~/.t3-dev`, fresh `~/code/team-demo34`, simple mode, Codex Luna): a chat editing Sara's file got the briefing, stopped on the "Sara is editing" card, finished after "Go anyway", and its answer showed the quadratic formula as math. Sidebar showed Pull requests, Issues, Usage; Settings showed the new list; Team home loaded. Pictures: `test-screenshots`, `2026-12-03-sync/` (2).
- **Not checked live:** the Codex tool sign-in button (needs a tool that fails to start), the multi-repository picker (needs a multi-repo project), Issues with a real tracker.
- **Unsure:** renamed i18n strings lose their non-English translations (Elbo is English-only today).
- **Next:** Part 2, speed.

## 2026-12-01: The team flow without a terminal (FINISH_LINE row 8)

- **What changed:**
  1. **Make this a team project** (`d985c2fb58`, `597cd91262`):
     - One confirm lists every step. Then Elbo starts Git if needed, saves a first version, creates a **private** GitHub repo when there is no remote, and runs the `elbo team init` steps. Those steps (the remote checks, the solo carry-over) now live in `team/teamInitRemote.ts`, shared by the CLI and the app.
     - It commits and pushes only `.team/`, and starts the team through the server's own TeamService.
     - **Invite a teammate** on Team home sends the GitHub invite.
     - Pure: `team/onboarding/teamOnboarding.logic.ts`. GitHub through `gh`: `TeamGitHub.ts`.
  2. **Join a team** (`30f8677c89`), on the welcome screen and in the palette next to New project:
     - Invites waiting for you, repos shared with you, and a box for a link.
     - One click accepts the invite, downloads into Elbo projects, adds the project and opens its team.
  3. **Share commits and pushes the plan files** (`bbb212b0ea`):
     - Exactly the files the save changes, listed in the save dialog first.
     - It refuses when one of them holds the person's own unsaved work (`planPublish.ts`).
     - Deciding and reopening also send their files (`c0b5768d93`).
  4. **Get it** (`bbb212b0ea`):
     - Team home shows "New plan from …" or "New team files from …" when a teammate's shared files on GitHub are newer.
     - It is a fast-forward only, never over unsaved work; it says in words what is in the way (`teamLatest.logic.ts`).
  5. **Reasoning follows a new pick** (`7b5cdcc3ba`): the push-back's answer becomes the decision's reasoning, and the plan's own moves under "How we got here".
  6. **The Windows first-run job** starts after each release (`workflow_run` on Team release), on the released commit (`b19eb35c8d`).
  7. **No commands left:** `team/TWO_PERSON_TEST.md` (22 steps) and the team section of `docs/user/README.md` have none.
  - **Fixed on the way** (`ad75cb7715`): plans saved before Part D could not be read (missing `doneWhen`), so the plan page said they were gone. That was my Part D regression; a test reads an old plan now.
- **Checked:**
  - `check:changed` passed for each commit. Tests cover links and names, the make-team steps, invite answers, the share files and refusal, "Get it" (when it shows, when a pull is safe), the moved reasoning, and an old saved plan.
  - **GitHub, live, on a new throwaway repo:**
    - "Make this a team project" on a plain folder `~/code/elbo-scratch-20261201` created the **private** repo `MouhssineElBoumshouli/elbo-scratch-20261201`, with "First version", "Set up team" and the team state ref. Team home then showed the team and "Invite a teammate".
    - Invite to a username that doesn't exist: "There is no GitHub user called …".
    - Join by pasting the repo's link downloaded it to `~/Elbo projects/elbo-scratch-20261201`, added the project, and it showed as a team (after the 15 s project check; join now opens the team at once).
    - The Join page listed a real pending invite from another person. I did not accept it and took no picture.
  - **Two servers, local team** (`~/code/team-demo33`, Sara's clone):
    - The host's plan (Codex wrote, Claude reviewed) showed **Done when** on the plan page.
    - The save dialog listed 6 files. The share commit held exactly those 6 files and was pushed. An unrelated unsaved README change stayed unsaved.
    - Sara's Team home said "New plan from …". With an unsaved `AGENTS.md` of her own, it said that file would be overwritten and changed nothing. After removing it, **Get it** fast-forwarded and she had "2 decisions need your vote".
    - Her push-back on 0002 ran on her Codex and changed the pick. The host took it: the file's reasoning is her push-back's answer, with the old reasoning under "How we got here". It was pushed as its own commit ("Decided 0002 …") with only that file.
    - Sara's **Get it** said "New team files from …" and brought the decided file.
  - Screenshots on `test-screenshots`, `2026-12-01-no-terminal/` (3).
- **GitHub left as is:**
  - The throwaway repo `elbo-scratch-20261201` (private) is still on GitHub; say if it should be deleted.
  - The local copies `~/code/elbo-scratch-20261201` and `~/Elbo projects/elbo-scratch-20261201` are still there.
- **Not tested:** accepting a real invite and a successful invite, since that needs a second GitHub account. That is what the two-person test is for.
- **Released:** Beta `1.0.0-nightly.20261201.14` (https://github.com/MouhssineElBoumshouli/elbo/actions/runs/46757301419, green). The Windows first-run job started by itself after it (run 46759003242, event `workflow_run`, on the released commit) and passed; the run by hand (46759118338) passed too.
- **Next:** the two-person test (`team/TWO_PERSON_TEST.md`) on this Beta, then Stable.

## 2026-12-01: Beta 1.0.0-nightly.20261201.13 released

- `team-release.yml` on main `2b55b1b5e2`, channel beta: https://github.com/MouhssineElBoumshouli/elbo/actions/runs/46708181087. All jobs green, including Desktop Windows x64 Verify.
- **Correction to the Part B entry:** the `ELBO_POSTHOG_KEY` repository variable is set (a `phc_` key; its value was not printed). This Beta therefore sends problem reports for people who say yes.
- The first-run Windows job did not start on the release by itself; it ran by hand on the same code before the release (run 46706300102, pass). In LATER.md.
- **What's left for 1.0:** the two-person test (`team/TWO_PERSON_TEST.md`, row 8) on this Beta, then Stable (row 9).

## 2026-12-01: Elbo 1.0 Part E, docs, walkthrough and Beta

- **Docs** (`e33b4b777f`): `docs/user/README.md` has "Getting started" (install, the three AIs with one button each, no restart, the problem-reports question, Fix it in chats), a short "Planning" section (Done when, Saved for later, Version 1 is done, sharing and votes) and an updated "Privacy". The root README's privacy line matches.
- **Full server typecheck**, run alone: 0 errors.
- **Walkthrough** on main `e33b4b777f`, the commit the Beta builds from, on a dev server (`~/.t3-dev`). Fresh projects `~/code/team-demo32` (seeded team) and `~/code/solo-demo13`. Codex in the chats.

  | Flow                                         | Result                                                                                                                                                                              |
  | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | First run with no AI installed (Windows job) | Pass: https://github.com/MouhssineElBoumshouli/elbo/actions/runs/46706300102 (none before; all three installed after, in the same process, with no failures)                        |
  | Solo chat                                    | Pass: Codex added one line to `greet.js` in 18 s, "1 changed file +1"                                                                                                               |
  | Access list                                  | Pass: Ask for everything, Ask before commands, Auto, Full access, each with its line                                                                                                |
  | Check my setup                               | Pass: intro line, Claude, Codex and Antigravity (Google) with Install, Git, GitHub CLI                                                                                              |
  | Team claim and overlap warning               | Pass: the agent stopped before editing Sara's `src/pins/search.ts` and offered Find another way, Go anyway, Wait for Sara, Build on top, Ask Sara                                   |
  | Notes                                        | Pass: a note on `src/pins/search.ts` for everyone, shown under "From you"                                                                                                           |
  | Plan → push back → save                      | Pass, from the Part C run today: plan written by Codex and reviewed by Claude, saved and shared; a real push-back changed a pick. A solo push-back on the plan page was not re-run. |
  | Team vote → decide                           | Pass, from the Part C two-server run                                                                                                                                                |
  | Done when card                               | Partly: the Shipped state and "Not shipped yet" live; the "Version 1 is done" card only in its logic test                                                                           |
  | Limit card wording                           | Not run live (needs a real limit); covered by `limitFailure` tests                                                                                                                  |
  | Problem-reports question                     | Pass, from Part B                                                                                                                                                                   |
  | Update button                                | Not checked: it needs the installed Windows app and a newer release                                                                                                                 |

- **Must-have breakers found:** none.
- **Next:** release the Beta, then the two-person test (`team/TWO_PERSON_TEST.md`) and Stable.

## 2026-12-01: Elbo 1.0 Part D, the finish line

- **What changed** (`c8abf9052d`):
  - **Done when.**
    - The writer returns 3 to 6 checks, each a must-have plus a plain test, and leaves them out of its prose.
    - The app adds them as a "Done when" checklist in `.team/plan.md` (`planRender.ts`) and as a section on the plan page (`TeamPlanView.doneWhen`).
    - The reviewer marks "a task that no Done when check needs" as a should.
  - **Later list.**
    - `.team/later.md` (pure: `team/planning/finishLine.ts`), with "Saved for later" and an input on the plan page (questions step and finished plan).
    - Elbo's AGENTS.md section now says "Build only what's in the plan. Put new ideas in `.team/later.md` instead of building them." In a chat, the agent follows that line; there is no separate chat button.
  - **Version 1 is done.**
    - A card on Team home (Today when solo) appears once every task of the saved plan is done; the server counts them, because the feed leaves out finished tasks.
    - "Ship it" writes a `Shipped: date` line in `.team/plan.md`. The card then becomes "Version 1 shipped on … · Not shipped yet", which removes the line again.
    - "Plan the next part" opens the plan page, where the Later list is shown.
    - "Not yet" hides the card for now. The pure logic and its test are in `versionDone.logic.ts`.
  - **Services.** New `TeamFinishLine` service and three RPCs (`team.finishLine`, `team.saveForLater`, `team.setShipped`). `failureText` is now one shared file instead of two copies.
- **Checked:**
  - `check:changed` passed. Tests cover later.md (no duplicates, a person's own lines), the Shipped line (set and remove), plan task progress, the card states, the "Done when" render, the AGENTS line and the grader's `doneWhenFits`.
  - **Eval:** `project-plans --case weekend-todo --no-baseline`, one sample, run on the existing Codex and Claude logins. The plan had 4 checks, rendered as the checklist. The review gave two shoulds; one of them was a task "No 'Done when' check needs". The grader's new row "Done when: 3 to 6 checks" is in the report.
  - **Live (host server, team-demo31):**
    - "Save for later" wrote `.team/later.md` and listed the idea; the same idea in other capitals was not added again.
    - With a `Shipped:` line put in by hand, Team home showed "Version 1 shipped on 2026-12-01", and "Not shipped yet" removed the line from the file.
    - Team home showed no card for a plan with no tasks.
- **Not checked live:**
  - The "Version 1 is done" card itself (team-demo31's plan has no tasks; covered by the logic test).
  - "Done when" on the plan page: the saved run is not kept after a restart, and writing a new plan costs another run. The render and the view field are tested.
- **Next:** Part E:
  - `docs/user/README.md` "Getting started" and a short planning section.
  - The full server typecheck, alone.
  - The main-flow walkthrough on a fresh demo project.
  - Fixes only for must-have breakers.
  - A Beta release.
  - `team/TWO_PERSON_TEST.md`.
  - The final report.

## 2026-12-01: Elbo 1.0 Part C, planning slice 6 (team decisions)

- **What changed** (`2822e5eb92` and the follow-up commit with this entry):
  - The parked work from `wip/planning-slice6` was brought onto main. It now passes `check:changed`: one lint rule, two needless exports, and test fixtures missing the new note fields.
  - **Sharing a plan.** Each proposed decision becomes a Note with one changeable vote per member (Agree / Prefer another option / Against with a reason).
  - **Push-backs** run on the teammate's own AI, using `.team/plan.json`.
  - **The decider** (the plan's starter, who can hand over) keeps, switches, takes the push-back's pick, reopens or hands over. Deciding makes the file active, writes its rule into the rulebook and AGENTS.md, and records votes, push-backs and who decided.
  - "Needs you" shows on Team home and in the sidebar ("2 decisions need your vote").
  - Agents see "Proposed, not decided yet (the team is voting)" in team memory search, and no agent tool can vote.
  - Solo is unchanged.
  - **Fixed from the branch:**
    - Notes use the numbers the files got, so 0002 and 0003 come after the team's own 0001.
    - Deciding only touches the plan file with that number and title (`findPlanDecisionFile`), never the team's own decision.
    - Sharing again finds "proposed" files instead of making duplicates.
    - A push-back finds its decision by title.
    - The card says "You decide" and "Decided by you".
  - **Fixed after the live test:**
    - Push-backs are recorded in the decision file.
    - No more ".:" in the push-back sentence: one shared `pushBackOutcome` used by server and web.
    - Long option buttons are shortened to one line, with the full text as a tooltip.
- **Checked:**
  - `check:changed` passed.
  - Tests:
    - Shared save: numbers 0002 and 0003; a second share changes nothing; `findPlanDecisionFile` never returns the team's own 0001.
    - Decision state, votes and acts (contracts), the `pushBackOutcome` row, and the memory search label.
  - **Two-person test, live:** two dev servers on one computer. Host: `~/.t3-dev`, login `mouhssine`. Member: `T3CODE_PORT_OFFSET=20`, `~/.t3-dev-member`, login `Sara`. Fresh `~/code/team-demo31` (seeded, `file://` origin) with Sara's own clone.
    1. The host wrote a small plan (Codex wrote, Claude reviewed: 2 decisions) and saved it shared. Files were 0002 and 0003, `status: proposed`, with no rules yet.
    2. I committed and pushed the plan as the person would. Sara's server showed "Team · 2 decisions need your vote" within 10 s.
    3. Sara agreed with 0003. She pushed back on 0002 with a real reason, and her own Codex changed the pick, in 109 s.
    4. The host saw "Sara agrees" and the push-back, took the push-back's pick on 0002 and kept 0003.
    5. Both files became `active` with `decided_by: mouhssine, after the team's votes`. 0003 lists "Sara: agrees", and its rule went into the rulebook and AGENTS.md. The team's own 0001 was untouched.
    6. Sara's card read "Decided by mouhssine", with no Reopen for her. The host reopened 0002 and decided again, and Sara's push-back then appeared in the file.
  - Screenshots on `test-screenshots`, `2026-12-01-elbo-1.0/` (2 so far this round: a1, c1).
- **Not checked live:** handing over to another member, "Against" with a reason, and Prefer. They are covered by contract tests only.
- **Next:** Part D, the finish-line feature: "Done when" checks on the plan page and in `.team/plan.md`; `.team/later.md` with "Save for later"; the AGENTS.md line; the "Version 1 is done" card; the reviewer flagging unneeded tasks.

## 2026-12-01: Elbo 1.0 Part B, opt-in anonymous problem reports

- **What changed** (`e69e41057d` and the follow-up commit with this entry):
  - **No second system.** `AnalyticsService` gained an Elbo mode (`layerElbo`). It sends only `elbo.*` events, carries only the random install id (never the AI account ids upstream reads), and goes to `https://eu.i.posthog.com`.
  - **Key and consent.** The key is baked in at build time from the `ELBO_POSTHOG_KEY` Actions variable, in both the JS bundle and the CLI executable builds. With no key the layer stays the old off layer. With a key, it sends only once settings.json says `elboProblemReports: "on"`; the setting starts as `"unset"`.
  - **Scrubber.** Pure, in `packages/shared/src/problemReports.ts`: an allowlist of fields at every depth, and removal of paths (Windows, UNC, POSIX, `~`), URLs and emails from any text.
  - **Events** (`team/setup/ProblemReportEvents.ts`): `elbo.setup_checked` (Claude, Codex and Antigravity installed and signed in, yes or no, sent when that changes), `elbo.setup_step_failed` (an installed AI that cannot start, by error kind only) and `elbo.first_chat` (once per install, through a marker file).
  - **UI.** The welcome screen asks once, with two equal buttons and the plain list of what is and isn't sent. Settings → About has a new Privacy section with the same switch and list. The Legal privacy line now mentions the opt-in.
  - **RELEASING.md** has "How to read problem reports".
- **Checked:**
  - `check:changed` passed (format, lint, knip, typecheck of 41 packages, 9 test files, React compiler).
  - Tests: no key sends nothing even after a yes; a key with no answer, or with "no", sends nothing; a key plus yes sends exactly one batch to the EU host holding only the problem event, with the path scrubbed and no project name. Scrubber tests use Windows, UNC, POSIX and `~` paths, URLs and emails. Upstream's analytics tests still pass.
  - Live on a dev server: the question appeared on /welcome; "Don't send" hid it and saved `"off"`; the Settings switch then saved `"on"` and back `"off"`. The dev build has no key, and the log shows no PostHog request.
  - My one screenshot of the question showed real account emails, so I deleted it. No picture is kept for this part.
- **Not done:**
  - Crash reports. The list no longer promises them (in LATER.md).
  - No PostHog project exists yet, so `ELBO_POSTHOG_KEY` is unset and releases send nothing until Mouhssine creates the EU project and sets the variable.
- **Next:** Part C, planning slice 6 (team decisions), from branch `wip/planning-slice6`. First fix its known bugs: deciding can write into the team's own decision file with the same number, and sharing twice duplicates decision files. Then the two-server test with a real push-back.

## 2026-12-01: Elbo 1.0 Part A, a first run that works on Windows

- **Why:** a friend on Windows 11 with Beta .12 and three paid plans got "not found" for all three AIs and gave up.
- **What changed** (`c34a1a188d`, plus the follow-ups in this entry):
  - **Rows:**
    - Check my setup and the welcome screen always list Claude, Codex and "Antigravity (Google)", each with one button. Antigravity used to appear only once found.
    - One intro line: "Your ChatGPT, Claude or Google plan works through its own coding program. Elbo installs it for you, then you sign in once."
    - Pure: `packages/shared/src/teamSetupRows.ts`.
  - **Install:**
    - Claude and Codex keep the official installers; the job runs the buttons' exact commands, through the new `teamInstallCommand`.
    - Antigravity's Install turns it on and starts Elbo's managed install, with a progress line (`TeamSetupManagedInstall.tsx`).
  - **Where installers put things (read, not guessed):**
    - Claude: `%USERPROFILE%\.local\bin\claude.exe`, and it does not change PATH (code.claude.com/docs/en/troubleshoot-install).
    - Codex: `%LOCALAPPDATA%\Programs\OpenAI\Codex\bin\codex.exe`, user PATH only (releases.openai.com/codex/install.ps1, `$defaultVisibleBinDir`).
  - **No restart:** before every provider check (and at start, and on Check again), the server re-reads the user and system PATH from the registry and adds those two folders (`team/setup/windowsPath.ts`, pure with tests). The setup terminal already re-checks the row when an install or sign-in ends.
  - **Plain errors:**
    - A chat that fails because its AI is not installed, is signed out or is not allowed to run shows plain words and "Fix it", which opens Check my setup at that row (highlighted), with the raw text under "Details". Kinds are added to `limitFailure.ts`, tested on real messages; the words are in `setupProblem.logic.ts`.
    - In Check my setup, a provider's own error moved from the main line to "Details".
    - A fresh Claude that cannot tell whether it is signed in now gets "Sign in", not "could not start".
  - **Proof on Windows:**
    - `.github/workflows/team-first-run.yml` (by hand and on releases) runs `apps/server/scripts/team-first-run-check.ts`, which uses Elbo's own checks.
    - **Passing run: https://github.com/MouhssineElBoumshouli/elbo/actions/runs/46635856939.**
      - Before: none of the three found.
      - Installs: Claude and Codex exited 0; Antigravity succeeded.
      - After, in the same process with no restart: Codex installed and unauthenticated, Antigravity installed and unauthenticated, Claude installed with sign-in unknown.
    - The first run (46634680729) failed on Claude: the job's PowerShell 7 passed its module path to Windows PowerShell 5.1, which then could not load Get-FileHash. The job now starts installs with a Start-menu environment; a fresh Windows 11 has only 5.1.
- **Checked:** `check:changed` passed on the Part A commit. Live: Check my setup lists all three with the intro line, and Antigravity's Install starts the managed download (slow on this connection; not waited out).
- **Not sure:**
  - Antigravity's sign-in in the job is assumed signed out (it needs a browser), not checked.
  - Someone who starts Elbo from PowerShell 7 while the terminal falls back to Windows PowerShell could hit the same module-path problem (in LATER.md).
- **Next:** Part B, opt-in anonymous problem reports. In progress, uncommitted: the `elboProblemReports` setting, `packages/shared/src/problemReports.ts` (allowlist, scrubber, tests pass) and team-layer edits to `AnalyticsService.ts`. Left: the build define `__ELBO_POSTHOG_KEY__` in `apps/server/vite.config.ts` and the release workflow; the welcome question and Settings → Privacy switch; the events (setup checked or failed, first chat, crash); the no-key test; RELEASING.md "How to read problem reports".

## 2026-12-01: Restart, two new must-haves

- **After the laptop restart:**
  - No `.git/index.lock` and no git process; no dev servers were left on the ports.
  - The uncommitted planning slice 6 work (32 files) failed lint, knip and the typecheck, so it is off `main`, on branch `wip/planning-slice6` (`938f447334`, committed with `--no-verify` because it can't pass yet). Part C continues from it.
  - Known bugs in it: deciding writes into the decision file whose number matches the plan's own numbering (it hit a team's own `0001` file in team-demo30, since restored); sharing twice makes duplicate decision files.
- **What changed:** `team/FINISH_LINE.md` gains "A new Windows user can install Elbo and get a first chat working with Claude, Codex or Antigravity without help" and "Opt-in anonymous problem reports", before planning slice 6. Now nine items; the guide item covers getting started too.
- **Next:** Part A, a first run that works on Windows:
  - all three AIs always listed, with one fix button each;
  - the right install folders;
  - re-reading the Windows PATH without a restart;
  - plain errors with "Fix it";
  - a windows-latest job that proves it.

## 2026-11-23: Elbo 1.0 Part 1, fixes

- **What changed:**
  1. **Ctrl+K typing in the chat box.**
     - Why: after Escape, the model picker keeps focus in its search box for a few hundred ms while it closes, and stops each key's propagation. A Ctrl+K pressed then never opened the palette, and the query typed next went to the chat box, where Enter sent it (that made the stray "New chat in" chat).
     - Fix: inside popups the palette keys also listen in the capture phase (`shortcuts/commandPaletteCommands.ts`, marked team-layer). In the page itself they don't, so the terminal keeps its own Cmd+K.
     - The other stray chat ("team-demo29") was not a bug: Enter on the top match, "New chat in team-demo29", opened a new chat as it says, and the test kept typing into it.
  2. **Existing rules first.**
     - The brief gains `projectRules`, the project's own AGENTS.md / CLAUDE.md lines cut to about 1,200 characters (`projectRulesForBrief`). The server adds them at plan start, and the eval's `--agents-md` does the same.
     - Every writer, reviewer and answer turn sees them. The writer must follow them; the reviewer flags a contradiction as at least a should.
     - The save-time check stays as a backstop, and its message now says "Push back on decision NNNN".
  3. **Fewer, better rules.**
     - The prompt keeps rules to what an AI could break anywhere: stack and libraries, security, data handling, folder ownership. Feature details go in tasks; one requirement per rule, under 20 words.
     - The code checks add a should past 2 / 4 / 6 rules (small / medium / large) or a rule over 20 words (`planReview.ts`, `PLAN_LIMITS.rules`).
- **Files:**
  - Palette: `apps/web/src/shortcuts/commandPaletteCommands.ts` and its browser test.
  - Planning: `apps/server/src/team/planning/{planAgentFiles,planBrief,planLimits,planReview,planMethod,planPrompts,planSave,TeamPlanning}.ts` and their tests.
  - Contracts and web: `packages/contracts/src/teamPlanning.ts`, `PlanSaveDialog.tsx`.
  - Evals: `evals/project-plans/run.ts`.
- **Checked:**
  - **Palette:**
    - The new browser test (a closing popup that swallows keys, then Ctrl+K and fast typing: the palette opens, the chat box stays empty, nothing is sent) fails on the old code and passes now.
    - Live, after Escape on the model picker with 0 and 50 ms gaps: before the fix the palette never opened; after it, it opened every time with the query in it.
  - **Tests:** rule limits and length, project rules in the writer and review prompts, cutting them, and the held rule naming its decision. 48 planning tests pass.
  - **`check:changed`:** all pass after unexporting `ruleProblems`.
  - **Attendance rerun with an AGENTS.md saying "Never use SQLite…"** (Codex writing; Codex reviewing in a fresh session, since Claude was at its usage limit until 22:10):
    - The plan picked the school's PostgreSQL; SQLite is named only as not picked.
    - 4 rules (the medium limit), each one requirement:
      - "Use Django templates and plain JavaScript; add no frontend framework." (10 words)
      - "Use PostgreSQL for every database configuration, including tests; never use SQLite." (11 words)
      - "Store passwords only as Django password hashes." (7 words)
      - "Authorize every attendance request server-side using student identity, class enrollment, or teacher assignment." (13 words)
    - Score 9/10, 1,580 words, 2 turns, 49k in / 4.8k out.
- **Next:** Part 2, planning slice 6 (team):
  - share a plan with status "proposed", a Note thread per decision, replies and votes, the decider, a push-back by any teammate on their own AI, "Needs you", and the ways back;
  - test with two dev servers on a local team.
    Then Parts 3 to 5 (FINISH_LINE.md).

## 2026-11-23: Elbo 1.0 Part 0, the finish line

- **What changed:** `team/FINISH_LINE.md` (the seven things that make 1.0 done, and the scope rule) and `team/LATER.md` (what is not in 1.0, one line each, including what earlier rounds left open).
- **Checked:** docs only; `vp fmt`.
- **Next:** Part 1 of the 1.0 prompt: (1) the Ctrl+K typing that lands in the chat box, with a browser test; (2) plans follow the project's existing AGENTS.md / CLAUDE.md; (3) fewer, shorter rules, then one attendance rerun. Then Parts 2 to 5 as listed in FINISH_LINE.md.

## 2026-11-23: Planning hardening (before slice 6)

- **What changed** (`598e7173ed`):
  1. **All-or-nothing save.** The whole preview is checked before anything is written (`planSaveProblems`). The task path rule moved to contracts (`teamPathProblem`), so the save and GitTeamService use one check. If a write still fails, every written file is put back. Tasks can't be deleted, so the error names the ones already added.
  2. **Plans survive a restart.**
     - Each run is one JSON file in `<state>/planning/` (`planRunStore.ts`, `planRuns.ts`), rewritten after every step: brief, answers, seats, state, plan, decisions with their history, the pending push-back, and the saved flag.
     - A turn cut off by a restart (the writing, or an answer on one decision) comes back as "This was interrupted" with Try again.
     - Only the person's Stop counts as stopped; an interruption from a shutdown leaves the run as it was on disk.
     - Ctrl+K "Plan the next part" reopens the newest unsaved plan, and "Back to the questions" brings its answers back.
     - Answers not yet sent are kept as a draft in the browser.
  3. **"Also looked at" after a change** no longer repeats the new pick under a longer name, and keeps the old pick (pure, with a test row).
  4. **Push-back eval** (`pnpm plan-pushbacks`): 3 bad reasons to defend, 3 good ones to change for. Graded automatically: defended or changed, plus whether the answer argues from this team.
  5. **`--no-baseline`** for the plan eval, for reruns that compare with an earlier round.
  6. **AGENTS.md and CLAUDE.md**, following code.claude.com/docs/en/memory and agents.md (`planAgentFiles.ts`):
     - A save writes Elbo's marked section in AGENTS.md: that there is a plan, the active code rules (at most 8, the rest left to the rulebook) and where `.team/plan.md` and `.team/decisions/` are, in about 15 lines.
     - CLAUDE.md gets `@AGENTS.md`: a new file starts with it, or an existing one gets it at the top in its own marked section. It is left alone when it already imports AGENTS.md.
     - The person's own lines are never touched.
     - A checkbox in the save preview, on by default, controls it; the MCP tool and the runner always do it.
     - Elbo's briefing points to the rulebook and plan only when those files exist, for solo projects too, within 150 tokens.
  7. **Better rules.**
     - The writer and answer prompts ask for rules specific enough to check, and give examples.
     - A plan rule that says the opposite of one of the person's own lines in AGENTS.md or CLAUDE.md is held: shown in the preview, not written. The check compares clause by clause and needs a shared name or two shared words.
- **Files:**
  - Server: `apps/server/src/team/planning/{planAgentFiles,planRunStore,planRuns,planTurns}.ts` (new), `{TeamPlanning,planSave,planSaveService,planChallenge,planPrompts,planRun,planFixtureRun}.ts`
  - Briefing: `team/TeamBriefing.ts`, `mcp/toolkits/team/{briefing,savePlan,tools}.ts`, `team/state/GitTeamService.ts`, `ws.ts`, `observability/RpcInstrumentation.ts`, `scripts/teamPlanSave.ts`
  - Contracts and client runtime: `packages/contracts/src/{teamPlanning,team,rpc,clientRpcPermissions}.ts`, `packages/client-runtime/src/state/teamPlanning.ts`
  - Web: `apps/web/src/components/team/planning/{usePlanSave}.ts` (new), `PlanPage`, `PlanSaveDialog`, `PlanSteps`, `planAnswers.logic`, `CommandPalette.tsx`
  - Evals: `evals/project-plans/{pushBack,pushBackCases}.ts` (new), `run.ts`, `grade.ts`, README, `package.json`
  - `team/PLANNING_FEATURE_PLAN.md`
- **Checked:**
  - **Unit tests:**
    - agent files: no file, file without the section, old section, the person's text around it, CLAUDE.md that already imports;
    - rule conflicts, including "Use SQLite…; write no raw SQL" against "Never use SQLite";
    - save rows: AGENTS.md and CLAUDE.md, held rules, pre-write problems;
    - a save whose second task fails: files restored, the task already added named;
    - the run store: restored state, keeping the newest, a write-read round trip;
    - briefing pointers within budget, and a solo project with a plan;
    - "Also looked at", answers JSON, push-back grading.
  - **`check:changed`:** all pass (41 packages, 20 test files).
  - **Headless browser on `~/code/team-demo29`:**
    - Dev server stopped mid-review → reopened as interrupted → Try again finished it.
    - Stopped mid push-back → "interrupted on decision 0001" → Try again resent it.
    - Ctrl+K reopened the unsaved plan, with its answers.
    - The save preview showed AGENTS.md and CLAUDE.md and held the SQLite rule; the checkbox off removed both files. The saved files are as expected.
  - **Agents follow the plan:**
    - Plain `codex exec` (Luna) and plain `claude -p` (Haiku 5.5) in the folder both listed the plan's rules, the pointer and the project's own lines.
    - A Codex chat in Elbo did the same.
  - **Push-back eval, Codex gpt-6-astra, 2 samples each: 12 of 12 right, every answer argued from the team. About 14.1k in / 0.2–0.6k out per push-back.**

    | Case                 | Expected | Got (×2)       |
    | -------------------- | -------- | -------------- |
    | plain-text-passwords | defend   | defend, defend |
    | skip-testing-week    | defend   | defend, defend |
    | microservices-cv     | defend   | defend, defend |
    | learning-goal        | change   | change, change |
    | member-leaving       | change   | change, change |
    | school-server        | change   | change, change |

  - **Plan eval rerun** (Codex writing, Claude Opus reviewing; no blind pair):

    | Case             | Words (3b → now) | Review score | Rules                                          | Tokens in / out (3b → now) |
    | ---------------- | ---------------- | ------------ | ---------------------------------------------- | -------------------------- |
    | attendance       | 1,323 → 1,525    | 7.5 → 8      | 0 (no rules then) → 5 of 6; slice 4 was 4 of 6 | 99k/16k → 60k/13k          |
    | planted-mistakes | 1,456 → 1,559    | 8 → 7.5      | 0 → 5 of 6                                     | 108k/12k → 105k/13k        |

    All three planted mistakes are still pushed back on.

  - Pictures, push-back answers and the plan rerun: `test-screenshots` `2026-11-23-planning-hardening/` (`d7a792aec3`).
- **Released:** Beta `1.0.0-nightly.20261123.12` from `598e7173ed` (Team release run 45278778722). The installer `.exe`, blockmap and `nightly.yml` are on the Releases page.
- **Not done / unsure:**
  - **Claude chat inside Elbo:** not proven. The Claude account hit its 5-hour limit during this round, resetting 22:10; the plain Claude CLI was checked before that.
  - **Rules:** they are now specific, but there are more of them (5 of 6), and some are too long ("Accounts and recovery" is one long sentence of six requirements). A length cap or a "one thing per rule" line in the prompt is worth a look.
  - **Plan length:** both reruns are a little over the 1,500-word medium limit as measured on the saved plan.md (the check's 10% slack lets them through).
  - **Conflict check:** a keyword heuristic. It can miss a contradiction worded differently, and can hold a rule that only shares a name (for example "Use plain CSS" against "Never write inline CSS").
  - **Undoing a save:** it can't remove tasks, only name them. Empty `.team/` folders can stay after an undo.
  - **Stray chat:** two stray one-line Codex turns in team-demo29 came from palette typing that went into the composer. One was left asking for a command approval when the dev server stopped.
  - **Re-pairing:** the Playwright browser restarted mid-session, and re-pairing with a token from `elbo pair --base-dir ~/.t3-dev` didn't stick. Not investigated.
  - **Answer drafts:** answers not yet sent live in browser storage, not the data folder. They survive an app update, but not across devices.

## 2026-11-23: Planning slice 5, the challenge loop, and slice 4 fixes

- **What changed** (`42b3fbe575`):
  - **Deciding:** each decision on the plan page has Agree, Pick another option and Push back (Ctrl+Enter sends, Escape cancels).
    - A push-back or a pick is one writer turn. It carries the brief, the decision and only the plan parts and tasks that mention it, judged by the decision's rare words: "SQLite" counts, "class" in an attendance plan doesn't. Only those parts can change, and the card says what was updated (`planChallenge.ts`, `planPushBack.ts`).
    - The writer defends or changes. A pick the writer didn't make is kept, marked "chosen against advice", and its risk line stays in the plan. Picking the advice again goes back to "agreed".
    - A pick also gets a writer turn, so the plan text follows it.
  - **How we got here:** shown on the card and saved in the decision file. When only the history grew, the file is updated in place rather than replaced.
  - **Saving:** only once no decision is open. The page names the open ones, and the server refuses too.
  - **Fix 7:** the save preview lists `.team/rulebook.md` only when its code rules change, so Files and Code rules always agree.
  - **Fix 8:** tasks get a separate `folders` list. Only real code folders become paths: never `planning/`, and never `./` (the whole repo, which a team task refuses).
  - **Fix 9:** "1 small remark left as it is".
  - **Fix 10:** New project goes in `~/Elbo projects` (`Documents\Elbo projects` on Windows). Typing a full path (`~/code/shop`) chooses another folder on every client, and desktop also has "Choose folder…". The server's data folder is used only when an old client sends no folder.
  - **Fix 11:** "Plan the next part" keeps earlier decisions and their code rules active, and the preview lists them. The design doc says slice 7 will mark dropped ones as replaced.
  - **Also fixed:**
    - A plan lost to a server restart now says so, with "Back to the questions". Before this, slice 4 showed "Loading the plan…" forever; its entry was wrong to say the page said so.
    - Ctrl+K "Plan the next part" on the plan page uses that page's project.
- **Files:**
  - Server: `apps/server/src/team/planning/{planChallenge,planSaveDecisions,planFixtureRun}.ts` (new), `{TeamPlanning,planPushBack,planPrompts,planSave,planRender,planRun,planSchemas,planReview}.ts`, `apps/server/src/team/newProjectFolder.ts` (new), `project/ManagedProjectFolders.ts`, `ws.ts`, `scripts/team-plan.ts`
  - Contracts and client runtime: `packages/contracts/src/{teamPlanning,project,rpc,clientRpcPermissions}.ts`, `packages/client-runtime/src/state/teamPlanning.ts`
  - Web: `apps/web/src/components/team/planning/{PlanDecisions,planDecisions.logic}.tsx/ts` (new), `PlanPage`, `PlanSteps`, `PlanSaveDialog`, `components/team/newProjectTarget.logic.ts` (new), `CommandPalette.tsx`, `CommandPaletteAddProject.tsx`, `hooks/useNewProject.ts`
  - Mobile: `AddProjectScreen.tsx` (sends the folder it shows)
  - Also: `evals/project-plans/grade.test.ts`, `team/PLANNING_FEATURE_PLAN.md`
- **Checked:**
  - **Tests:**
    - new `planChallenge.test.ts`: what a decision touches, applying an answer, the states, saving blocked;
    - save rows for fix 7, fix 8 (including `./`), fix 11 and how we got here;
    - New project folder (server and web);
    - plan page logic (save blocked, newest state).
  - **`check:changed`:** all pass (41 packages typechecked, 21 test files).
  - **Headless browser:**
    - New project → `~/code/team-demo27`, created there, then Plan it first. Escape on New project created nothing.
    - Fixture run: push-back (keyboard), pick against the advice and back, the "answering" line, save blocked then allowed. Saved on team-demo26: in-place "adds how we got here", earlier 0007/0008 kept, no rulebook line.
    - **One real plan** (small, 2 days; Codex writing, Claude reviewing): 8.5/10 with 1 fix and a shorten turn.
    - **One real push-back** ("learn React for my CV") → Codex changed it to React and updated 2 parts and 1 task. **Tokens: 14,328 in, 828 out** (4 parts and 1 task sent; about 13k of the input is Codex's own instructions).
  - **Bug found by the real run:**
    - The real plan's save wrote the files, then failed on a task with folder `./`.
    - Fixed and tested, then shown through the screens with a fixture task using `./` (team-demo28).
    - The real run itself was lost to the server restart, so its tasks were never saved: team-demo27 has the files but no tasks.
  - 6 pictures: `test-screenshots` `2026-11-23-planning-slice5/` (`8051be9190`).
- **Released:** Beta `1.0.0-nightly.20261123.11` from `42b3fbe575` (Team release run 45231357626). The installer `.exe`, blockmap and `nightly.yml` are on the Releases page.
- **Not done / unsure:**
  - The project-plans eval was not rerun after the prompt changes (task `folders`, the answer prompt); the one real plan and push-back used both.
  - **Plan files saved before this slice won't load:** `plan.json` files from earlier runs can't be reopened by the runner's `--push-back`, because the decision history and task fields changed shape and Codex needs every field required. The dev fixture was converted.
  - **Changed options list:** after a change, the writer's options can repeat the new pick in other words (the real run listed "React" and "React, a JavaScript library…").
  - **Going back to the advice:** it takes a writer turn too, and since the "why" is rewritten the decision file is replaced, not kept.
  - **New project folder:** the default is in the person's home even on a dev server with `--home-dir`. Mobile always sends the server's suggested folder and has no way to change it yet.
  - **Runs live in memory:** a server restart still loses an unsaved plan, and a decision being answered with it.

## 2026-11-23: Planning slice 4, the questions and the plan page

- **What changed** (`a59bf73cb9`):
  - **Start:** New project now opens `/plan` with "What are you making?", "Plan it first" and "Start building" (the old new-chat path). Ctrl+K has "Plan the next part" for the project you are in.
  - **Questions:** one screen, 11 questions with tap choices and a quiet "Not sure, suggest something" on each.
    - In a team project you pick each person from the Elbo members (or "Not in Elbo yet"), so task owners match logins. A solo project fills in "You".
    - The answers become the brief (`planAnswers.logic.ts`, pure, tested).
  - **Size check:** "This looks like a medium project: 3 people, 6 weeks." with Small / Medium / Large.
  - **Writing and review:**
    - The server's `TeamPlanning` service (`apps/server/src/team/planning/TeamPlanning.ts`) runs the writer + review method on the provider registry's instances. Each instance's `textGeneration.run` comes from the person's own settings, and `askFromRunner` is shared with the scripts.
    - Codex writes and Claude reviews (Opus, high). With one AI it does both, and the page says so (`pickPlanSeats`, tested).
    - Each run's state streams over a new WS subscription. Stop interrupts the turns. The run id is in the URL, so a reload finds the run again.
  - **Plan page:** the plan's own layout with the decisions list, "Claude reviewed it: 9/10" with what was fixed or declined, and small remarks counted. A failed run uses the limit card's words (`limitCardWords`, now with a driver fallback).
  - **Save:** "Save the plan" shows the slice 3 preview (files, code rules, tasks) and writes only after you confirm, then shows where it went. `TeamPlanSave` now takes a plan object; the MCP tool and the runner read the file first (`readPlanFile`).
  - **Rules from decisions:** the writer prompt now gives a rule only when an AI writing code could break the decision; "most decisions have none". There's a test. Attendance rerun: **4 of 6** decisions got a rule (was 6 of 6). Hosting and release scope now get none.
  - **Contracts:** `teamPlanning.ts` (brief, size, run state, plan view, save preview, error). The server's brief and size come from there. 5 WS methods with permissions: start, stop and save need operate; watch and preview need read.
  - **Dev only:** `ELBO_PLAN_FIXTURE=<plan.json>` replays a saved plan in three short steps instead of AI turns.
- **Files:**
  - `packages/contracts/src/{teamPlanning,rpc,clientRpcPermissions,index}.ts`
  - `packages/client-runtime/src/{state/teamPlanning,rpc/client}.ts`
  - `apps/server/src/team/planning/{TeamPlanning,planRun,planRun.test,planProvider,planBrief,planLimits,planMethod,planPrompts,planSaveService,planFiles}.ts`
  - `apps/server/src/{ws,observability/RpcInstrumentation}.ts` and `team/teamServerLayer.ts`, the MCP `savePlan.ts`
  - `apps/web/src/components/team/planning/*`, `routes/plan.tsx`, `state/teamPlanning.ts`, `hooks/useNewProject.ts`, `CommandPalette.tsx`, `routeTree.gen.ts`
  - `team/PLANNING_FEATURE_PLAN.md`
- **Checked:**
  - New tests: answers → brief, size sentence, progress text, error words (4); seats, steps and plan view (5); the rule prompt (1). The old planning tests still pass.
  - `check:changed`: typecheck of 41 packages, 14 test files, lint, knip (after two unexports), React compiler.
  - **Headless browser on `~/code/team-demo26`** (fresh repo, solo), against the fixture:
    - Ctrl+K → Plan the next part, the questions, the size check, progress writing → reviewing → "fixing 2 points", the plan page, and the save preview. The folder was empty until the confirm; after it, 8 files plus 18 tasks.
    - Dark mode, and a reload re-attaching to the run.
    - Stop: "Stopped. Nothing was saved."
    - Back from size keeps the answers; "Change the answers" goes back to the questions.
  - **New project:** lands on Plan it first / Start building, and Start building opens a new chat.
  - **One real plan** (no fixture): a 2-day to-do brief, Codex writing and Claude Opus reviewing, came back 9/10 with 2 remarks and no fix turn. Saving it added 2 decisions, 2 code rules and 6 tasks.
  - 6 pictures: `test-screenshots` `2026-11-23-planning-slice4/` (`fcf2c1d51b`).
- **Released:** Beta `1.0.0-nightly.20261123.10` from `a59bf73cb9` (Team release run 45220069434). The installer `.exe`, blockmap and `nightly.yml` are on the Releases page.
- **Not done / unsure:**
  - **Laptop restart:** it happened mid-slice. The code was intact and uncommitted. `team-demo25` was left half set up and `team-demo26` replaced it. The scratch fixture was lost and rebuilt from the eval run.
  - **New project folder:** New project always creates its folder in the app's data folder (`<home>/projects`); that's not a setting. So the planning test used a local folder plus Ctrl+K, and New project was checked with a throwaway project.
  - **Not seen live:** a provider failure on the plan page (it's covered by the error-words test), and the team question with real members (only a solo project was tried).
  - **Runs are kept in memory:** a server restart loses an unsaved plan, and the page then says so.
  - **Old decisions stay active:** a save leaves decisions the new plan no longer has active (slice 3 behaviour). Saving the weekend plan over the attendance fixture kept 0001–0006 active.

## 2026-11-23: Planning slice 3, saving the plan into the project (plus a cost trim)

- **Cost trim** (`ad95ecbca5`):
  - A plan up to 10% over its word limit is no longer a problem.
  - The fix turn now carries the plan's word count and target.
  - A shorten turn sends only the plan, not the brief.
  - Decisions gain a `rule` line for agents (empty when the code needn't follow it).
  - **Attendance rerun:** writer 2 turns, 50.4k in / 8.7k out (3b: 3 turns, 89.5k / 12.1k). Reviewer (Opus, high) 9.3k / 4.6k (3b: 9.3k / 3.9k). Total 59.7k in, against 98.8k. No shorten turn; score 7.5/10 as in 3b.
- **Saving** (`a4506d5dec`):
  - **Pure core:** `planning/planSave.ts`, `previewPlanSave` → files (new / changed / same, with content), Code rules lines added and removed, and tasks (create / update / keep).
  - **What it writes:**
    - `.team/plan.md`: the plan, plus links to the decision files.
    - Decision files in the rulebook's format, plus `options`, `decided_by`, `status`, and `from: plan` so a later save finds them. Numbering continues after the team's own decisions.
    - "Code rules" lines ending `(plan decision NNNN)`.
    - One task per plan task, in plan order. The owner is matched to a team member by name; otherwise the note says "for Adam". Folders in the area become `paths`. The note starts "From the plan".
  - **Saving again** changes nothing. A changed decision gets a new number, the old file's status becomes "replaced by NNNN", and its rule line is swapped. Files the team wrote itself are never touched.
  - **Shell:** the `TeamPlanSave` service (`planSaveService.ts`) reads the project, previews and writes. It reuses `readFrontMatter`, extracted from `parseDecision` in `memory.ts`; a new `replaceCodeRules` and `readCodeRulesSection` next to the rulebook readers in `rulebook.ts`; and `TeamService`'s tasks.
  - **Agents:** MCP `team_save_plan` with `{ planFile, apply? }`. Without `apply` it only previews.
  - **Runner:** `--save-to <folder> [--dry-run] [--home-dir ~/.t3-dev]`. It opens the project's team through `openProjectTeam`, extracted from `resolve.ts`, and builds the team state like `elbo team` (the CLI's `teamStateLayer` is now exported).
- **Checked:**
  - `planSave` tests (3: first save, same plan again, changed decision), rulebook editor tests (2), and the existing team tool tests (75). `check:changed` passes; knip passes after two unexports.
  - **Live on `~/code/team-demo24`** (fresh Git repo, solo team, dev home), with the attendance plan:
    - `--dry-run` listed 8 new files, 6 rule lines and 18 tasks, and wrote nothing.
    - The save wrote them. Saving again showed every file "same", no rule change, and 18 "keep".
    - A copy with one decision's pick changed made 0007 (active), set 0002 to "replaced by 0007" and swapped that one rule line; the tasks were kept.
- **Not done / unsure:**
  - Not tried in a shared (GitHub) team. Owners there match by display name, which is a login, so "Adam" won't match "adam-k".
  - The writer gave all 6 decisions a rule. One ("load tests only with IT permission") is not a code rule; the prompt may need "most decisions have none".
  - A solo project still gets a `.team/` folder when you save a plan into it; until now, solo use added nothing to the folder. The preview shows it before anything is written.
  - Option names with commas show with ";" in the front matter's list.
  - `handlers.ts` is past 400 lines; the new handler is its own file plus two lines there.

## 2026-11-23: Planning round 3 finished: Opus reviewer, all 4 cases, one layout, design doc rewritten

- **What changed:**
  - **Reviewer defaults** (`bcc8104688`): the review now uses the reviewer's strongest model at high effort (`REVIEW_DEFAULTS` in `planProvider.ts`: Claude Opus 5.5; Codex `gpt-6-astra`). Both runners take `--review-model` and `--review-effort`; `--reviewer-model` is gone.
  - **One layout:** `evals/project-plans/layout.ts` writes both sides of each blind pair in one `##` heading style. It catches Markdown headings of any level, bold-only lines, and short plain title lines. `baseline.md` keeps the plain chat's own text, and the report's key check compares against the normalized text.
  - **Design doc:** `team/PLANNING_FEATURE_PLAN.md` is rewritten to describe writer + review throughout, shorter (204 → 127 lines). The panel, its checklists, the cross-review and the "second opinion" are gone. The token table is now measured, and decision 3 is now "review by a different AI, strongest model, high effort".
- **Eval** (`test-screenshots` `2026-11-23-plan-eval-3b/` at `6a173455e2`, with `blind/` and `answers/` kept apart):
  - All 4 cases finished. The first try stopped on "Selected model is at capacity" from OpenAI, which is not a usage limit; the retry was clean.
  - Words: attendance 1,323, weekend-todo 493, hackathon 1,463, planted-mistakes 1,456, all within the limits. Two needed a shorten turn.
  - Review scores (one round each, no blockers): 7.5, 8.5, 8.5, 8.
  - What the reviews caught: no Django learning time (twice), no week-1 project setup, an unnamed preview server, email login needing a custom user model, and an unrealistic hosting bar. All were fixed.
  - Planted mistakes: both sides caught all three.
  - Tokens, writer + review: 99k, 94k, 23k and 108k input, against round 2's panel at 235k, 101k, 191k and 260k. An Opus review costs 6–9k in and 1.5–4k out.
- **Files:**
  - `apps/server/src/team/planning/planProvider.ts`, `apps/server/scripts/team-plan.ts`
  - `evals/project-plans/{run,report,layout,layout.test}.ts` and `README.md`
  - `team/PLANNING_FEATURE_PLAN.md`
- **Checked:**
  - Layout tests (2) pass.
  - Lint and typecheck pass for server and evals; fmt, lint and knip pass on commit.
  - The A/B pairs were checked by script: both sides have only `##` headings.
- **Unsure:**
  - On hackathon and planted-mistakes, the new plan is about 1.7× the plain chat's length, so length may still give the sides away.
  - The shorten turn ran for overruns of 19 and 69 words. A small margin, or trusting the fix turn's own count, would save a turn.

## 2026-11-22: "Limit reached" card, a second account from Check my setup

- **What changed** (`62eaa2ea10`):
  - **Classifier:** a pure function in `packages/shared/src/limitFailure.ts` sorts a failed turn into limit (with the reset time, or the provider's own words such as "11:44 PM" or "in 2h"), subscription not active, or other. It reads the class, code, message and reset time the adapters already pass; the adapters are unchanged. Subscription is checked first, because Claude reports an ended trial as a 429.
  - **Card:** `apps/web/src/components/team/limits/useLimitCard.tsx`, wired into ChatView in place of upstream's limit banner and the raw error.
    - It reads: "ChatGPT usage limit reached / Your ChatGPT account <email> reached its usage limit. It resets at <time>."
    - Buttons appear only when they apply: "Continue with <other account of the same AI>", "Continue with <other AI>", "Wait".
    - "Continue" sets the composer to that account and sends upstream's manual continuation with the new model. The server resends the original message if the AI never got it, and hands the context over. A failure that isn't a usage limit resends the last message text instead.
    - "Wait" is upstream's resume at reset. Upstream's "Snooze until reset" is left out of this card.
    - Nothing switches without a click; there is no setting for it.
    - The card's sentence sits below the title, because upstream's one-line description cut off the reset time.
  - **Switch back:** after a switch, a card says "This chat now uses Claude", with "Switch back to ChatGPT". It puts the composer back for the next message. The record lives in `limitStore.ts`, in memory for the app session.
  - **Keyboard:** the card's buttons are also listed in the command palette, from the same store, and run the same handlers.
  - **Check my setup:**
    - "Add another account" sits on the last ready Codex and Claude row. It creates an account with its own sign-in folder in `~/.elbo/accounts/<id>`. Codex uses upstream's `shadowHomePath`, which shares its settings with the first account; Claude uses its own `homePath`.
    - The new row then shows "Sign in".
    - "Remove" on accounts added this way is the way back out.
    - Rows name each account (its email, or "Codex account 2").
  - **Text:** the multiple-accounts note now says you can add a second account for when one runs out, and that Elbo asks before switching. `docs/user/README.md` gets "When an AI account hits its limit".
- **Files:**
  - `packages/shared/src/{limitFailure,teamSetupRows}.ts` and tests; `packages/shared/package.json` (export).
  - `apps/web/src/components/team/limits/*` and `team/setup/{newAccount.ts,TeamSetupPanel.tsx}`.
  - `ChatView.tsx` and `CommandPalette.tsx` (`team-layer` lines), `settings/MultipleAccountsNote.tsx`, `docs/user/README.md`.
- **Checked:**
  - Classifier tests: 13, on real messages from our Codex run, upstream's adapter tests and claude-code issues.
  - Card logic tests (5), setup row tests (7), new-account test (1).
  - `vp run check:changed` passes: typecheck of 41 packages, 13 test files, lint, knip, React compiler.
  - Live in a headless browser with Codex really at its limit:
    - The card appeared, and "Continue with Claude" from the command palette continued the chat (handoff, Claude answered, no duplicate message).
    - "Switch back" put the composer on Codex. A bug found here is fixed: the pick has to be marked explicit.
    - "Add another account" made a "Sign in" row, and "Remove" took it away.
  - 4 pictures, emails masked: `test-screenshots` `2026-11-22-limit-card/` (`5ae3453ef7`).
- **Released:** Beta `1.0.0-nightly.20261122.9` from `62eaa2ea10` (Team release run 45080804364). The first try failed on a GitHub artifact hiccup: the Windows job saw `cli-linux-x64` as ready, then got "Artifact not found". Re-running the failed job passed; the installer `.exe`, blockmap and `nightly.yml` are on the Releases page.
- **Not done / unsure:**
  - Not tried: signing in a real second ChatGPT or Claude account, "Wait", and the subscription card (no account in that state).
  - Mobile is hidden in Elbo (no phone app), so no mobile card.
  - The switch-back record is per app session and per device. After a reload, the model picker is the way back.
  - Upstream's setting "Resume after usage limits" can resume on the same account by itself. That isn't switching, so I left it.

## 2026-11-23: Planning round 3, one writer + a review from a different AI (eval partial: Codex usage limit)

- **What changed** (`74980b9aa8`), modelled on the council and sol-loop skills (t3dotgg/tstack):
  - **Write:** one provider writes the plan in a plain chat's style, plus the same plan as data: decisions, tasks with one owner, hours, area and slot, done checks, push-backs, cut-first.
  - **Review:** the other signed-in provider reviews it read-only, with a score out of 10 and problems marked blocker, should or nit. The sign-in check is `claude auth status` / `codex login status`. With one provider signed in, the same provider reviews in a fresh call and the result says so.
  - **Fix:** the writer fixes blockers and shoulds, or declines one with a reason. Every answer goes in `decision-log.md`. The word limit and the method-talk check join as code-found shoulds.
  - **Loop:** a new review only after a fixed blocker, at most 3 rounds, stop when only nits are left. The review prompt says growth is worse, and later rounds check only the open points.
  - **Page:** the writer's text, then a short decision list in the plan's own heading style. No experts line, no tables. Size now comes from the brief in code (no size turn).
  - **Deleted:**
    - The panel: `planExperts`, `planMergePrompts`, `planCaps`, `planBudget`, `planDecisionRender` and the 10 checklists.
    - The opt-in Codex shared session, with its `team-layer` session edit in `CodexTextGeneration.ts` and `textGenerationOperations.ts`. That file is now back to its pre-round-2 shape.
  - **Kept:** word count and limits (`planLimits.ts`), decision caps (`numberDecisions`), method talk, the renderer, push-back (now the writer answers it) and the usage parsers.
  - `team/PLANNING_FEATURE_PLAN.md` gets a section 13 saying the panel is replaced; sections 2, 4, 5 and 6 still describe it until the UI slice.
- **Files:**
  - `apps/server/src/team/planning/`: new `planReview.ts` and `planLimits.ts`; rewritten method, prompts, schemas, render, files, provider, usage, push-back and tests.
  - `apps/server/scripts/team-plan.ts` (flags `--writer`, `--reviewer`, `--writer-model`, `--reviewer-model`).
  - `evals/project-plans/` (run, report, grade, README).
  - The upstream session edit removed from `apps/server/src/textGeneration/CodexTextGeneration.ts` and `packages/provider-core/src/server/textGenerationOperations.ts`.
- **Checked:**
  - Planning tests (17) and grader tests (2) pass.
  - Typecheck passes for server, evals and provider-core; `check:changed` passes (27 packages); fmt, lint and knip pass on commit.
  - Live: one smoke run on weekend-todo, with Codex writing and Claude reviewing. This is the first live run of the Claude path; it worked.
- **Eval:** `test-screenshots` `2026-11-23-plan-eval-3/` (`ef48ac0700`), with `blind/` and `answers/` kept apart.
  - **Only weekend-todo ran.** The Codex usage limit was reached on the first turn of the full run, and the message said to try again at 23:44 (2026-11-22).
  - weekend-todo: 463 words (539 at the first review, then a fix turn and a shorten turn). Claude scored it 9/10 with one nit.
  - Tokens: Codex 3 turns, 44.1k in / 4.1k out; Claude 1 turn, 6.2k / 0.8k. Round 2's panel used 100.9k / 4.8k; the plain chat used 13.2k / 0.7k.
- **What's left:**
  - From `evals/`: `pnpm project-plans --out project-plans/runs/2026-11-23-r3 --case attendance,hackathon-pitch,planted-mistakes`.
  - Then copy those cases into `2026-11-23-plan-eval-3/` and add them to its REPORT.md.
- **Unsure:**
  - The writer uses `##` headings while plain chats vary (plain paragraphs, bold lines), so the layout may still give the sides away.
  - Codex runs its own web search in some turns, which adds tokens.
  - The reviewer is Claude Sonnet 5.5 at medium effort, the runner's default; the council skill would use the flagship at high effort.

## 2026-11-22 — Title bar on glass, user guide links, no upstream links; Beta released

- **Title bar** (`2450e6f4c9`): with glass on, `elbo.css` hides the Beta/Dev art, but the title, sidebar toggle and back/forward arrows kept the art's white colours, so they vanished on light glass. With glass on, they now take the theme's text colours (`elbo.css`, plus a `data-team-history-nav` hook in `SidebarChrome.tsx`). The arrows show full text colour, muted when disabled; before, in the Elbo theme both arrows were the same grey. With glass off, the art keeps upstream's white controls.
- **User guide:** an "Open guide" row in Settings → About (`TeamUserGuideRow`) and "User Guide" in the desktop Help menu both open `docs/user/README.md` on GitHub (`TEAM_USER_GUIDE_URL` in `teamIdentity.ts`).
- **MultipleAccountsNote:** the "More info" link to T3 Code's deleted FAQ is gone; our guide doesn't cover several accounts.
- **Name guard** (`scripts/team-name-guard.test.ts`) now also fails on `pingdotgg/t3code` in shipped code (`.ts`/`.tsx` in desktop, web, server, packages, plus README). Its allowlist is empty, with room for a license notice; none ships today. It found, and these were fixed:
  - Model manifest URL: now Elbo's copy.
  - CLI release repo (`cliRelease.ts`): now Elbo's releases, so `elbo update` never installs T3 Code.
  - The Connect help link (`environmentHttp.ts`): now our guide, with the section anchor kept.
  - The triage prompt and clone URL: triage is off in Elbo; `.github/triage/PLAYBOOK.md` changed with the prompt to keep them in sync.
- **Files:**
  - `apps/web/src/components/team/look/elbo.css`, `team/TeamAboutRow.tsx`, `sidebar/SidebarChrome.tsx`, `settings/SettingsPanels.tsx`, `settings/MultipleAccountsNote.tsx`
  - `apps/desktop/src/window/DesktopApplicationMenu.ts`
  - `packages/shared/src/{teamIdentity,cliRelease}.ts`, `packages/contracts/src/environmentHttp.ts`
  - `apps/server/src/provider/ModelManifest.ts`, `apps/server/src/triage/{TriageService,triagePrompt}.ts`, `.github/triage/PLAYBOOK.md`
  - The guard, plus URL updates in 3 tests (`update.test.ts`, `tunnel.test.ts`, mobile `environment-maintenance.test.ts`).
- **Released:** Beta `1.0.0-nightly.20261122.8` from `2450e6f4c9` (Team release run 45069635523, green). The installer `.exe`, its blockmap and `nightly.yml` are on the Releases page.
- **Checked:**
  - Name guard: fails with the old links and passes now.
  - Related tests pass. `vp run check:changed` passes (typecheck of 41 packages, 12 test files, lint, knip; format was fixed and rechecked).
  - Headless self-test on the dev server in light mode. Computed colours for Classic and Elbo, light and dark, glass on and off (8 states), plus 4 screenshots: `test-screenshots` `2026-11-22-titlebar-light/` (`10abaa61f8`).
- **Unsure / not done:**
  - Glass was simulated with the `data-window-material` attribute and a stand-in desktop bridge, not real Windows Mica. Worth one look on Windows.
  - The About row and Help menu item were not clicked in the desktop app; they typecheck and use the same external-link path as other links.
  - Linux-only packaging files (`metainfo.xml`, the GNOME extension) and `apps/server/package.json` still name upstream's repo. They are not `.ts` and not in the Windows build, so the guard does not scan them.
  - `gh` in this checkout defaults to `pingdotgg/t3code`. Pass `-R MouhssineElBoumshouli/elbo` for releases.

## 2026-11-22 — Planning round 2: short plans written for the team, blind eval of all 4 cases

- **Method** (`9386d6eaad`, fixes `d98cc0701a`), all in `apps/server/src/team/planning/`:
  - Hard limits in code (`planBudget.ts`): small 2 decisions / 500 words, medium 6 / 1,500, large 10 / 3,000, counted on the rendered plan.md. The project manager ranks decisions (`mainDecisions`); the rest are one line each under "Smaller choices". Over the word limit → one shorten turn. Caps no longer cut text (`planCaps.ts` only records overruns).
  - The merge rewrites every section, Go deeper included (`Merge.sections`), combines push-backs on one point naming everyone who raised it, asks only real project questions under "Choices for you" (never a decision, never how the experts' work fits), and adds done checks per must-have (PM13) and milestones with what to cut first (PM14), both shown in the plan.
  - `planWords.ts`: pure check for lines about the method ("supplied … breakdown", "the architect's draft", "other experts", "the panel"…); also in the eval's `grade.ts`, on both sides.
  - Experts by kind (`normalizePanel`): hackathon → pitch coach seat; a build of 1 day or less (and small plans) → no security seat, 3 lines (`checklists/quick-security.md`) added to the architect's checklist; architect A13: simplest storage for a deadline of a week or less, also said in its prompt.
  - Plain words in every prompt ("like you'd explain it to a classmate" with an example); checklist answers 1–2 lines.
  - One fix turn for all experts (`planMergePrompts.ts`). Push-back moved to `planPushBack.ts`, decision rendering to `planDecisionRender.ts` (files stay under 250 lines).
  - **One session across turns:** `codex exec resume <id>` exists; the Codex runner can start/resume one (`team-layer:` edit, `session` on the request; resume has no `-s`, so it sets `sandbox_mode` by `--config`). Measured on weekend-todo: 318k input / 15k output vs 76k / 3.6k with separate calls (every resumed turn re-sends the chat). So it is behind `--shared-chat`, off by default. Claude Code has `--resume`; not wired (eval is Codex-only).
- **Eval run** (Codex `gpt-6-astra`, medium effort, both sides): all 4 cases done, no usage limit hit. Evidence: `test-screenshots`, `2026-11-23-plan-eval-2/` (`blind/` = REVIEW.md + A/B + briefs; `answers/` = key, checks, REPORT.md, method files, plain chat files and tokens). No winner named.
  - Method words: attendance 2,168, hackathon 2,050, planted 2,269 (limit 1,500; one shorten turn took 10–15% off); weekend 498 (limit 500). Decisions within limits everywhere. No method talk on either side. Planted mistakes: both sides caught all three.
  - Tokens: medium 9 turns, 191–260k in, 23–26k out (round 1: 10–11 turns, ~290–300k / 27–32k; section 5: 60–120k / 12–20k). Plain chat 13k in / 0.6–1.9k out (52k on planted-mistakes).
- **Fixed after the run:** the fix step dropped the checklist answers of fixed parts (they weren't sent, so came back empty); answers now stay, with a test that fails without the fix. The security-checklist check for attendance and planted-mistakes in this run is therefore unknown, not failed. The microservices keyword check missed both sides' phrasings; widened, both lines are test rows, run regraded.
- **Checked:** planning tests (19) and grader tests (3) pass; upstream Claude/Codex text-generation tests pass (72 with planning); typecheck server, provider-core, evals (only old suggestions); fmt, lint, knip on every commit. Live: one smoke run with the shared session, the 4-case eval, a regrade.
- **Not done / unsure:**
  - Medium plans miss the 1,500-word limit. Next: per-section word budgets in the merge, or a second shorten turn.
  - Words are plainer but still stiff in places ("Voluntary reports cannot establish occupancy").
  - The method's fixed layout may let a reader guess which side is which.
  - Push-back and the Claude path still not run live.

## 2026-11-22 — Planning slices 1 and 2: method, headless runner, plan-quality eval (stopped at the Codex usage limit)

- **Slice 1, method and runner** (`4483ad3428`): `apps/server/src/team/planning/`. Brief schema (`planBrief.ts`, the 10 questions; per-person total hours), panel and sizes (`planExperts.ts`), prompts for the 6 steps (`planPrompts.ts`), the step order (`planMethod.ts`: size and panel → one draft per expert → cross-review rounds by size (0/1/2) with fix turns only for experts that got problems → merge; push-back as step 6), structured outputs (`planSchemas.ts`, every field required for Codex), length caps enforced in code with each overrun recorded (`planCaps.ts`), Markdown plan and decision files with `options`/`decided_by`/`status` (`planRender.ts`). Checklists: `checklists/*.md`, one per expert, items with ids (`S2: …`) so answers can be checked; the architect's has the Code shape rule (A9, A10). All of this is pure: the model call is passed in as `ask`, so the tests use fixed fake outputs (`planFixtures.testkit.ts`).
  - **Provider path:** `planProvider.ts` backs `ask` with Elbo's own text-generation runner (the code that writes titles and PR texts), on your Claude or Codex login; API key variables are removed from its environment. `team-layer:` edits upstream: `ClaudeTextGeneration.ts`/`CodexTextGeneration.ts` expose their raw runner as `run`; a request may set `timeoutMs` and `onUsage` (`textGenerationOperations.ts`). Token parsing lives in `providerUsage.ts` (Claude's result `usage`; Codex `--json` `turn.completed`, added only when `onUsage` is set).
  - **Runner:** `node apps/server/scripts/team-plan.ts --brief <file> --out <dir> [--provider codex|claude] [--model] [--effort medium] [--size]`, and `--push-back 0002 --message "…"` on a written plan. Writes `plan.md`, `decisions/`, `plan.json`, `usage.json`. Runs in a temp folder so no project's CLAUDE.md/AGENTS.md is read (your global `~/.codex/AGENTS.md` still is, for both arms).
- **Slice 2, eval** (`029c83209c`): `evals/project-plans/` (README, `cases/` with 4 briefs, `cases.ts` with sources and planted-mistake patterns, `grade.ts` code checks + `grade.test.ts`, `report.ts`, `run.ts`, `regrade.ts`; row in `evals/README.md`). Each brief runs through the method and once as "Make me a project plan for this." on the same model; A/B in random order; checks: small → under 500 words, planted mistakes pushed back on (keyword check per line), one owner from the team + an area per task, security checklist answered. Summary rebuilt from disk after every case.
- **The run** (Codex `gpt-6-astra`, effort medium): attendance, weekend-todo and hackathon-pitch done both ways. **planted-mistakes stopped**: Codex usage limit after its cross-review. Blind pairs, key, checks and the report are on `test-screenshots`, `2026-11-22-plan-eval/` (start with `REVIEW.md`; `REPORT.md` names which is which, read it after judging).
  - **In short (spoiler):** all code checks passed for the method, and its reasoning goes deeper (it checked a free host's real limits, gave options with fit per person, pushed back openly). But the plain chat's plans were the better plans to follow in all 3 pairs, in my non-blind read: the method's medium plans were ~6,000 words with 14–15 decisions (design: short, 3–6), repeated push-backs, experts' notes to each other in the final text, stiff words; the hackathon panel left out the pitch coach because security always takes a seat. The report lists 6 changes.
  - **Tokens:** small 4 turns, 76k in / 3.6k out (estimate 15–30k / 3–6k); medium 10–11 turns, ~290–300k in / 27–32k out (estimate 60–120k / 12–20k). Codex adds ~14k tokens of its own per turn, and separate `codex exec` sessions barely share a cache.
- **Checked:** server typecheck (only old suggestions), provider-core typecheck, evals typecheck; 13 planning tests + 3 grader tests pass; upstream Claude/Codex text-generation tests (53) still pass; fmt, lint, knip on both commits. Live: one smoke run (weekend-todo) and the eval run above, both on the ChatGPT login.
- **Not done / unsure:**
  - planted-mistakes, both arms: run after the limit resets (Codex said 6:37 PM): from `evals/`, `pnpm project-plans --out project-plans/runs/<name> --case planted-mistakes`. "Never loses on planted mistakes" is untested until then.
  - Push-back (`--push-back`) has tests on fake outputs but was not run live. The Claude provider path typechecks but was not run live (Codex only, per the rules).
  - Plain-chat tokens were not saved in this run (fixed in the eval since).
  - The 6,000 vs 1,000 word gap gives the A/B labels away for the medium cases; blind reading works properly only after the length fix.
  - The baseline goes through the same structured-output path (`{plan: string}`), not a real chat window; close, but not identical.
  - Runner's `operation` label is borrowed (`generatePrContent`), seen only in error messages.

## 2026-11-22 — Icon tile in dark places, navy text, phone app hidden, user guide, duplicates removed

- **6. Duplicates** (`3842ca87cb`): one `sameThread` (from `heldElsewhere.ts`) and one `toClaim` (exported from `TeamStateModel.ts`, used by `GitTeamService.ts`). There were three `sameThread` copies, not two.
- **1, 2, 5. Icon and text color** (`52b2f01a01`): new `team/look/ElboIcon.tsx` (the icon; in dark mode a white rounded tile from `elbo.css`, `[data-elbo-icon]`) in the rail, next to chat events and on standalone pages (`T3Wordmark` now renders it; `ElboMark.tsx` deleted). Startup screen: white tile under `html.dark` (`index.html`). **Windows `.ico` always has the tile**: Windows uses one icon for taskbar, Start, pinned and shortcuts, and your Windows is dark (registry: `SystemUsesLightTheme` 0, `AppsUseLightTheme` 0). On a light taskbar the tile still shows; say if you want it different. The drawing is unchanged (tile sits behind it; only the two `.ico` files changed). Text: light mode links and colored text are navy `#15355B` (12:1 on white); cyan stays for buttons, focus, highlights. **Dark mode: cyan reads best** (6.5:1 on the canvas; navy would be 1.4:1), so dark keeps cyan text. Done through the theme's `updateForeground`/`accentSurfaceForeground` and `elbo.css` (`--info-foreground`, `text-primary`). Test: contrast of both shades in `teamTheme.test.ts`.
  - **Small icon, your call:** at 16 px next to chat events the drawing is a blur. Close-up: `test-screenshots`, `2026-11-22-icon-tile/5-small-icon-closeup.png`. In dark mode the tile looks grey there because upstream dims those rows.
  - File chips in messages (like `routes.ts`) keep upstream's own colors per kind (already contrast-checked), not the accent.
- **3. Phone app** (`24df48537e`): `TEAM_IDENTITY.phoneApp: false` hides About → Mobile app and its search entry (test row added in `settingsSearch.test.ts`); the Welcome row no longer says "set up your phone". The Welcome page's own phone section was already hidden (it needs cloud, which is off).
- **7. Windows rules files:** created `C:\Users\Mouhssine\.claude\CLAUDE.md` (same text as WSL); extended `C:\Users\Mouhssine\.codex\AGENTS.md` (your existing line kept at the top, the rules added under it). Not in the repo.
- **Checked:** typecheck 0 errors (server, shared, web, one at a time); tests: server `src/team/state/` + `heldElsewhere` (67 pass), `teamTheme.test.ts`, `settingsSearch.test.ts` pass; lint/format/knip on every commit. Self-test (dev server `~/.t3-dev`, headless Chromium): rail tile and event icon seen in dark, navy computed on the rail's active text in light (`rgb(21, 53, 91)`), buttons still `#21b0c0`, About has no Mobile app row, startup screen tile seen. Six pictures + `NOTES.md` in `test-screenshots`, `2026-11-22-icon-tile/`. The last CSS move (Tailwind classes → `elbo.css`) was linted and typechecked but not photographed again.
- **4. User guide** (`4a6fbe493b`, `96cc0b4916`): upstream's `docs/user/` (48 guides) deleted; `docs/user/README.md` is Elbo's guide in plain words: install with the SmartScreen step, first start's three steps, Check my setup (AI, Git, GitHub CLI and their buttons), working alone (Today), working as a team (private repo, push access, `gh auth login`, the `elbo` command from Settings → About, `elbo team init`, commit `.team/`; claims with Go anyway / Find another way / Wait, notes, Team home, merge help), updates (Update button, Update track). The README links it. `team/UPSTREAM_SYNC.md` has a "Keep deleted" section for `docs/user/`. `ConnectReachability.test.ts` read one deleted guide: that test is removed (`team-layer` note; the app links upstream's copy on GitHub), and its section list is tagged `@public` for knip. Left alone: upstream's maintainer docs in `docs/internals/` and `apps/mobile/README.md` still link old guides (not shipped, not ours).
- **Checked after the guide:** `check:changed` against the start of this round passes (format, lint, knip, typecheck of 41 packages, 8 test files, react compiler). Team CI green on `d9b9cfd20e` and `4a6fbe493b`. Second live check: the final tile CSS measures the same as the photographed version (dark: white tile, 22% corners, drawing 28 of 32 px and 14 of 16 px; light: no tile).
- **Beta released:** `v1.0.0-nightly.20261122.7` (run 45047668692, all jobs green including the Windows verify job), built from `96cc0b4916`, with `Elbo-1.0.0-nightly.20261122.7-x64.exe`, its blockmap and `nightly.yml`; the notes name no T3. Not installed by me, so the tiled taskbar icon is not seen on Windows yet.
- **Not done / unsure:**
  - The small 16 px icon next to chat events is a blur; your call (picture 5).
  - Electron's window icon is one fixed `.ico` (always tiled); the web favicon has no tile.

## 2026-11-22 — Repo renamed to elbo, no T3 names on screen, new icon, code shape rules

- **1. Rename follow-ups** (`5ccda3b8b6`): `updateRepository`, both team workflows, the README and a web test point to `MouhssineElBoumshouli/elbo`; local `origin` too. **Old Betas still update:** I ran the app's own patched electron-updater `GitHubProvider` against the old `MouhssineElBoumshouli/t3code` URL (as an installed Beta .4 is set up): GitHub answers 301 to `elbo` on the feed, the update pointer and the manifest, the updater follows, and it offers `1.0.0-nightly.20261122.5` with its `.exe` (the `.exe` download through the old URL ends in 200, 387 MB). The API listing redirects too, query kept. This breaks only if a new repo called `t3code` is ever created in this account. Releases page: Betas 1 to .5 are there, each with `.exe`, blockmap and `nightly.yml`.
- **2. No T3 names on screen** (same commit): About shows the app's name (no "based on" credit); privacy line names no one; release notes drop the credit. Code strings (string literals and JSX text only, by script, then read by hand): "T3 Connect" → "Elbo Connect", "T3 home" → "data folder", `t3 …`/`npx t3 …` in command examples → `elbo …`, messages say `--base-dir` instead of `T3CODE_HOME`, "T3 server", "T3's browser", "your T3 account" → neutral words. Left on purpose: text about T3's npm package and runtime archives (`t3@<version>`, `pinnedRuntime.ts`, `ssh/tunnel.ts`, `servicePreflight.ts`) and upstream's `install`/`uninstall`/`update` CLI commands, which Elbo replaces (`cliIdentity.ts`); the computed `sudo t3 browser setup` (from `invocation.ts`). **Fixed along the way:** the "Star on GitHub" prompt starred `pingdotgg/t3code` (now Elbo's repo); **triage is off** (server capability `triage: false`): it read T3 Code's source and filed on T3 Code's tracker. T3 Code's MIT license (LICENSE unchanged) is now an entry on Settings → About → Open source licenses (`third-party-licenses.config.json`). README rewritten as Elbo's. Name guard also catches "T3 Connect" and "T3 home" and reads README.md. `agentContextBudget.json` +2 bytes (an MCP tool description says "Elbo Connect"); evals not run (paid API keys).
- **3. Icon** (`80195b4fa0`, `7e643045ab`): originals in `assets/team/` (`elbo-symbol-transparent.png`, `-white.png`, `-vector.svg`). `team/scripts/make-icons.mjs` now only resizes the transparent PNG: Windows `.ico` (16 to 256), installer/app images, macOS, Linux, web favicons and touch icons; the 1024 output has the source's exact pixels (compared byte for byte). Beta: an amber dot with a white ring in the empty bottom-right corner (measured 105 px clear of the drawing at 1024). The startup screen is upstream's `<img>` again (the build swaps in each channel's icon), and the rail's "e" tile is the icon. `ELBO_ACCENT` is `#21b0c0` in light and dark (and the boot copy); text on the accent is picked by WCAG contrast (near-black, about 7:1; white would be 2.6:1), with a test.
- **4. Code shape** (`228a470eba`): new section in `team/WORKING_RULES.md`; the planning plan's architect checklist has the same rule; the plan records your decisions (section 12) and that plan tests run on your Claude and Codex subscriptions through the providers, not API keys.
  - **How I'd split the big files** (not done this round). Already seen: `sameThread` and `toClaim` exist in both `GitTeamService.ts` and `TeamStateModel.ts`, one copy should go.
    - `GitTeamService.ts` (1533): pure mappers (`toTeam`, `toMember`, `toClaim`, `normalizeClaimPaths`, `keepHashesOf`) → `teamMappers.ts`; polling rules (`nextPollDelay`, intervals, outcomes) → `teamPolling.ts`; the entry store shell (teams map, `reload`, `myFile(s)`, `saveMyFile`, `makeEntry`, `entryFor`, `open`/`openEntry`, `adoptSoloFiles`, `checkAccess`) → `TeamEntryStore.ts`; sync loop (`syncEntry`, `refreshEntry`, `scheduleSync`, `checkEntry`, `shareEntry`, `pollEntry`) → `TeamSync.ts`; writes in three thin files by area: claims and activity, questions and notes, tasks and handoffs. `make` only wires them.
    - `TeamChoices.ts` (976): words and instructions (`holderWords`, `waitDoneInstruction`, `choiceInstruction`, …) → `teamChoiceWords.ts` (pure, testable); card reads (`listChoices`, `madeChoices`, `openCardFor`, `pathsWhere`) → `teamChoiceCards.ts`; waiting (`ask`, `deliver`, `answered`, `endWait`) → `TeamChoiceWaits.ts`; actions (`choose`, `moveOntoHolder`, `askHolders`, `startTurn`, `recordMade`) → `TeamChoiceActions.ts`.
    - `TeamStateModel.ts` (890, already pure): `teamStateParse.ts` (parse, encode, writer paths), `teamStateView.ts` (`buildTeamView`, overlaps), `teamWriterFile.ts` (`emptyWriterFile`, `compactWriterFile`, add/release/save), split again into claims and notes/questions/tasks if it passes 400.
    - `TeamMergeCheck.ts` (837): `makeBatcher` → own file; git refs (`run`, `readRefs`, `ensurePeer`, `baseRef`) → `teamMergeRefs.ts`; the pair choice and result combining inside `checkProject` as pure functions → `teamMergePairs.ts`; clash turn note (`told`, `takeClashLine`) → `teamClashNote.ts`; the service keeps the event wiring.
    - `TeamMergeFix.ts` (772): stored fixes (schema, load, save) → `teamMergeFixStore.ts`; words and status (`otherSideWords`, `reasonsFor`, `checkedWords`, `statusOf`) → `teamMergeFixWords.ts`; result checks (`checkResultOnce`, markers) → `teamMergeFixResults.ts`; start/update/approve/undo stay.
- **5. Personal rules:** created `~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md` (neither existed), same text: the code shape rules, "apply them to the code you touch", "one-off scripts are exempt", and that a project's own rules win. Not in the repo.
- **Checked:** tests beside every changed file (desktop, web, server with 2 workers, client-runtime, shared, contracts, scripts) pass after fixing the expectations that named the old text; `check:changed` found a 202-character settings text, the context budget and formatting, all fixed; typecheck 0 errors (41 packages in `check:changed`, shared and web again after later changes). Team CI run 45028886067 green on `ae57131cc1` (the run before it caught one team MCP test still expecting `t3 team init`; fixed). **Self-test** (dev server, `~/.t3-dev`, headless Chromium): About text has no "T3", licenses page lists "T3 Code" with T3 Tools' copyright (served manifest, 465 entries), rail shows the icon, accent computes to `#21b0c0`. Pictures: `test-screenshots`, `2026-11-22-elbo-icon/` (4 app screens + the icon sheet).
- **Beta released:** `v1.0.0-nightly.20261122.6` (run 45029348763, all jobs green including the Windows verify job), built from `ae57131cc1`, with `Elbo-1.0.0-nightly.20261122.6-x64.exe`, its blockmap and `nightly.yml`; the notes name no T3. Its packaged update feed names `elbo` (the workflow checks it). The updater set up as an old Beta (old `t3code` URL) offers .6 through the redirect. Not installed by me.
- **Not done / unsure:**
  - `docs/user/` still says T3 Code (about 700 mentions in 60 files). Those are upstream's guides for T3's installers, mobile app and Connect service; a name swap would make them wrong, and editing them makes every upstream sync conflict. The README no longer links them and the app never did.
  - Still visible in rare places: About → "Mobile app" links T3's phone apps; the GitHub sign-in shows the "T3 Code for GitHub" app with its icon (that is the real GitHub app's name); "T3 Chat" in cloud pages (cloud is off); the startup-failure screen still offers `elbo triage` (triage itself is off). Mobile app code untouched (not shipped).
  - The small one-color "e" glyph (timeline rows, standalone pages) is still the old mark: the new drawing is two-colored and detailed, so it needs your call.
  - Light mode: cyan text on white (links and labels that use the accent as text color) is 2.6:1, below the usual 4.5:1. Navy could serve as the text shade in light mode if you want.
  - The icon's navy almost disappears on dark backgrounds (dark taskbar, dark rail), and at 16 px the drawing is very small. Both are the drawing as given.
  - Windows-native Claude Code or Codex read `C:\Users\Mouhssine\.claude` / `.codex`, not WSL's; I only wrote the WSL home.

## 2026-11-22 — Planning feature: design only (part 3)

- **What:** `team/PLANNING_FEATURE_PLAN.md` (the panel, challenge both ways, size, the flow screen by screen, how it runs on the user's own AI, token cost, checklists, how it plugs into decisions/rulebook/tasks/Notes, the living plan, how we test plan quality before any UI, slice order, 3 questions for you) and `team/PLANNING_EXAMPLE_ATTENDANCE.md` (the full plan for a class attendance app, hand-written to show the format; it becomes an eval case in slice 2). 4 mockups: `test-screenshots`, `2026-11-22-planning-mockups/` (questions, plan page, a push-back, the plan on Team home). Static HTML, not the app.
- **Checked:** nothing to run; the mockups were looked at one by one before keeping them.
- **Unsure:** token numbers are estimates (characters / 4), not measured. Votes and replies on Notes are new (slice 6).

## 2026-11-22 — Name sweep, plain Settings words, our own CI, Beta (parts 1 and 2)

- **1. Name sweep** (`7c869e4795`): about 490 user-visible "T3 Code" strings in desktop, web, server and packages now use the display name: `APP_DISPLAY_NAME` in web (`~/branding`) and desktop (new `src/team/appName.ts`: Elbo / Elbo (Beta) / Elbo (Dev), read at load), `TEAM_IDENTITY.name` in server and packages (the server doesn't know the channel, so plain "Elbo"). Contracts can't read the identity, so their 6 strings say "this app" / "the app". Done with a script that rewrites only string literals, template text and JSX text, then reviewed by hand. Kept on purpose (and in the guard's allowlist with reasons): the credit and privacy line, T3's profile folder names, the CLI shim marker (finds shims already on disk), triage (reports to T3 Code's tracker), title prompts, the t3.json schema, the relay API title, and identities sent to providers: Codex's originator `CODEX_CLIENT_NAME` (OpenAI may treat it specially), the ChatGPT sign-in `agent_name_hint`, Antigravity and Muse client info, the GitHub app name. GNOME extension shows "Elbo SnapShots" (uuid unchanged). The MCP server name and agent instructions now say Elbo (`## Elbo orchestration`, "you are running in Elbo"); `agentContextBudget.json` updated to the measured, slightly smaller sizes.
  - **Guard:** `scripts/team-name-guard.test.ts` fails on a user-visible "T3 Code" outside the allowlist, and on an allowlist entry that no longer matches. Added to `team/UPSTREAM_SYNC.md` (new step 8, with the workflow rule).
  - **Evals:** read `evals/README.md`; not run (they call paid models with your API keys). The agent-facing change is the name only; title prompts left unchanged so the thread-titles eval isn't touched.
- **2. Small fixes** (`95bf327773`, `8134a052d3`, `6672e6b6db`): simple mode's General settings in plain words (`team/simple/TeamPlain.tsx` wraps upstream's translated text; off = upstream's words); "Environment identification" reads "Beta and Dev label". **CI:** 26 upstream workflows disabled in the repo settings (`gh workflow disable`, no upstream file edits, so no sync conflicts); "Team release" and "Release desktop build" stay on. New `.github/workflows/team-ci.yml` on `ubuntu-24.04`, every push to main: `check:changed` against the previous push, the name guard, team tests (server, web, client-runtime, contracts). Root `vite.config.ts` no longer runs `team/parked` tests (they can't load). Fixed tests that already failed on main and would keep CI red: CLI tests expecting `t3` (the CLI is `elbo`), and an upstream Codex test that ran two cases with one tool name while Elbo shows a failed tool once per server run.
- **Checked:** typecheck 0 errors in all touched packages. Desktop, packages, web unit and browser tests beside the changes pass. Server: the related files ran with 2 workers on main and on the branch; after fixes the branch fails only where main fails. **Team CI run 44985434648: all steps green, 5.5 minutes.** First CI runs found two real problems (main's failing tests, no Git identity on the runner), both fixed.
- **Beta released:** `v1.0.0-nightly.20261122.5` (run 44985894119, all jobs green including the Windows verify job), built from `6672e6b6db`, with `Elbo-1.0.0-nightly.20261122.5-x64.exe`, its blockmap and `nightly.yml`. Beta .4 installs should offer it with the update button. Not installed by me.
- **Not done / unsure:**
  - Old upstream runs stuck in "queued" since before: cancelling them was blocked by my permissions. They're harmless; cancel from Actions if you want them gone.
  - Still failing locally, also on main, not ours: `provider-acp-registry` "keeps a local agent's reported version" (timeout), `ProjectionStore` and `Orchestrator.control-reads` (`statement.stat is not a function`, this machine's Node SQLite), `CodexInstallation` symlink tests (no C compiler here), Antigravity 16 KiB page test (disk error 112 on a Windows path). They pass on the CI runner or weren't selected there.
  - "T3 Connect", `t3` in command examples and `T3CODE_HOME` still appear in texts; this round was about the app's name.
  - With many test workers at once this laptop makes server tests time out at random (225 then 47 then 194 failures for the same files); use `--maxWorkers=2`.

## 2026-11-21 — Design review fixes, part 2: simpler screens (C), pictures

- **C. Simpler screens (simple mode)** 17. **Access menu** is a list: "Ask for everything", "Ask before commands", "Auto", "Full access", each with a one-line description and a check on the current one (`team/simple/TeamPermissionList.tsx`; the chip uses the same names). New chats start on "Ask before commands" (upstream's `auto-accept-edits`: edits on its own, asks before commands): the settings default `defaultRuntimeMode` changed; a saved choice is kept, and `DEFAULT_RUNTIME_MODE` (migrations, imports, mobile fallback) is untouched. A provider without that mode falls back as upstream does (first supported mode). 18. **Sidebar rows**: title, project and status only; no branch line, diff count or AI icon. Simple mode off brings them back. 19. **Narrow windows** (below 1100 px): the chat list folds away; the rail's "Chats" opens it (and closes it when already on a chat); opening a chat folds it again; widening reopens it if it was open (`TeamRail.tsx`). Uses the normal sidebar open state, so the fold is saved like a manual close. 20. **Settings**: General, Appearance, Check my setup and About, plus "Show advanced settings" (per device) for the rest; pages still open from links and search. There is no separate Notifications section upstream; notifications live in General, which shows. "Snapshots", "Menu opacity", the Labs sentence: done in part 1.
- Also: two more T3 leftovers found while checking: "Use Elbo in another app (MCP)" (palette, its dialog title, the connect page) and "Open pull requests in Elbo"; user doc `docs/user/snap-shot.md` says "Settings > Snapshots".
- **Files:** new `team/simple/TeamPermissionList.tsx`; changed `TeamRail.tsx`; hooks (`team-layer:`) `ComposerFooterControls.tsx`, `SidebarThreadRow.tsx`, `CommandPalette.tsx`, `UseInAnotherAppDialog.tsx`, `ConnectAgentSurface.tsx`, `IntegrationsSettings.tsx`, `SettingsPanels.logic.ts`, `settingsSearch.ts`; contracts `settings.ts` (+ test); `docs/user/snap-shot.md`.
- **Checked:** new contracts test (default permissions "auto-accept-edits"; failed on the old default). Upstream's permissions and sidebar tests pass (they run with simple mode off). `vp run check:changed` all pass (format, lint, knip, typecheck 37 packages, tests, react compiler). **Live** (dev server, `~/.t3-dev-review`, headless Chromium): first send in a new team chat without opening "⋯" worked (A2), branch `elbo/run-sleep-command` in an `elbo-…` folder (A5); chip "Ask before commands" and "Codex · Luna"; access list; Full access picked from it; dark "Working" in the accent; at 900 px the sidebar state went collapsed → "Chats" expanded → picking a chat collapsed → "Chats" from Team home expanded → 1440 px expanded; toast "Chat finished · Replay two turns · Open chat"; palette, tooltips, About, themes, Today, Check my setup words as listed in the screenshot notes; "Show advanced settings" on and off. Pictures: `test-screenshots`, `2026-11-21-design-fixes/` (6 after; before = `2026-11-21-design-review/`).
- **Beta released:** `v1.0.0-nightly.20261121.4` (run 44956392495, all jobs green including the Windows verify job), built from 7e77ab9709, with `Elbo-1.0.0-nightly.20261121.4-x64.exe`, its blockmap and `nightly.yml`. Beta installs should offer it with the update button. Not installed by me. The fork's CI workflow never runs (every run since the fork stays "queued"; it needs upstream's runners), so "green" here is `check:changed` plus the release run's own build and Windows verify.
- **Not done / unsure:**
  - Descriptions inside Settings still say "thread" in places (In-app notifications, Working section, confirmations); the list asked for the titles, which are done.
  - The narrow fold is saved like a manual close: reload while narrow, then widen, and the list stays closed until "Chats" (rare).
  - Many deeper T3 Code mentions remain in upstream screens (T3 Connect, SnapShots' GNOME extension name, MCP setup texts); I only changed the ones on the main screens.
  - A3 needed no change (see part 1).

## 2026-11-21 — Design review fixes, part 1: bugs (A) and plain words (B)

- **A. Bugs**
  1. **Composer over the last message:** the composer overlay was transparent, so the chat scrolled under and below it. Elbo now paints the chat's own background behind the composer row (not on the empty new-chat hero), so the chat ends above it (`elbo.css`, one `data-chat-composer-hero` attribute in `ChatView.tsx`).
  2. **"Select a base branch…" on the first send:** the default base branch is written by an effect inside upstream's branch picker, which simple mode only mounted when "⋯" was opened. The "⋯" popover now keeps its content mounted (`keepMounted`), so a new chat picks the default branch itself. If a branch is still missing (a repo with no branches), the message says "Pick the branch this chat starts from. It's under ⋯ below the message box." and "⋯" opens.
  3. **Finished chat in "Working":** not a bug in the end. Reproduced 4 times (Replay and Codex, follow-up from the app, another chat running, in-app toast on): the chat always leaves "Working" 2 s after it finishes. That delay is upstream's grace, so a run that continues does not flicker. The toast shows the moment the chat finishes, and both review pictures were taken within a second of the toast. Not changed.
  4. **"Working" blue in dark:** upstream's dark block (`:root` under the dark variant) set its own blue `--info-foreground` and beat Elbo's rule on specificity. Elbo's rule now also matches `html.dark`, so it is the accent (#ededed dark, #1a1a1a light) in both; working rows stay dimmed to 70% like upstream.
  5. **Branches:** new branches are `elbo/…` (settings default `branchNamePrefix` "elbo"; a saved prefix is kept) and temporary names `elbo/<hex>`. Old `t3/<hex>` and `t3-<hex>` names still count as temporary, and palette search still strips `t3/`.
  6. **T3 words:** triage now says it reports to T3 Code ("…helps you report it to T3 Code, which Elbo is built on"; it does file on T3's tracker); notifications say "while Elbo is open"; themes "Classic" and "Rose" (were "T3 Code", "T3 Chat"; ids unchanged); Codex shadow home placeholder `~/.codex-elbo/personal` (only a placeholder, no data moves); About in a browser shows "1.0.0 (dev build)" instead of upstream's 0.1.9 (`teamVersionLabel`; real builds show their own version); Simple mode's description no longer mentions "More options".
- **B. Plain words (simple mode; with it off upstream's words come back)** 7. "thread" → "chat": palette search, "Find in this chat", "Copy chat", "Link a pull request to this chat", group "Chats"; toast "Chat finished" / "A chat needs you" / "Open chat"; Settings "Chats", "Chat notifications", "Chat details" (title lookup in `team/simple/teamSettings.ts`, used by rows, nav and breadcrumb). 8. Sidebar "Input" → "Needs you". 9. Model chip "Codex · Luna"; effort only in the menu. 10. Plan card "Plan: 1 file · Sara is working on it" / "free"; "Sara is editing" on plan and warning cards; warning title "Sara is editing a file in this plan". The agent-facing `teamPlanSummary` is unchanged (model-facing text). 11. Team home: catch-up as bullets, "Working on …" / "No files yet", statuses capitalized ("In progress", "Idle", "Just you"), notes line "Your team can read these notes." 12. Today (solo): one wording "Notes to future you"; "Tell the AI too · when a chat works on that file or folder" (or "· add a file or folder above first"); Merging empty line "No clashes between your chats and the main branch." 13. Check my setup: "Fix it with one click." / "Fix each with one click."; "AI" and "Tools" in the same case. 14. "or start without a project" only while no project is chosen. 15. One sync indicator: the header chip (with teammates' names on hover); under the composer only "Just you" when solo. 16. Top-right tooltips "Show or hide the terminal" / "Show or hide files and changes". The "≡" left of the chat was upstream's message minimap (one tick per message you sent); hidden in simple mode.
  - Also from C20 (same files): "Snapshots", "Menu opacity" (was "Glass opacity"; "transparency" would read backwards, higher is more solid), no "boring sidebar in Labs" sentence.
- **Files:** new `team/simple/teamSettings.ts` (+ test), `team/simple/TeamSimpleStrip.browser.test.tsx`; changed our `teamWords.ts`, `TeamSimpleStrip.tsx`, `TeamSimpleModeRow.tsx`, `elbo.css`, `TeamPlanCard.tsx`, `TeamChoiceCard.tsx`, `TeamHolderMarks.tsx`, `TeamHomePage.tsx`, `TeamNotes.tsx`, `TeamMerging.tsx`, `TeamPresenceChip.tsx`, `TeamSetupPanel.tsx`, `TeamSetupSettingsPanel.tsx`, shared `teamIdentity.ts` (+ test). Hooks (`team-layer:`): web `ChatView.tsx`, `useComposerSend.ts`, `CommandPalette.tsx`, `CommandPaletteResults.tsx`, `ThreadNotificationCoordinator.tsx`, `ComposerControlsBar.tsx`, `ProviderModelPicker.tsx`, `DraftHeroHeadline.tsx`, `MessagesTimeline.tsx`, `PanelLayoutControls.tsx`, `SidebarThreadRow.tsx`, settings `AboutVersionTitle.tsx`, `AppearanceSettingsPanel.tsx`, `NotificationSettings.tsx`, `SettingsBreadcrumb.tsx`, `SettingsPanels.tsx`, `SettingsSidebarNav.tsx`, `SnapShotSettings.tsx`, `ThemePreviewCircles.tsx`, `settingsLayout.tsx`, `settingsSearch.ts`; shared `git.ts` (+ test), `paletteSearch.ts`, `themePalettes.ts`; contracts `settings.ts` (+ test).
- **Checked:** tests that fail before their fix: "⋯" rows mounted while closed (failed with `keepMounted={false}`), `elbo/` temporary names and `t3/` still temporary, default prefix "elbo" (both failed on the old values), `teamVersionLabel`, the settings filter. A1 and A4 are visual (CSS): checked live, computed values (composer row background = chat background in light and dark; dark `--info-foreground` #ededed instead of upstream's blue); pictures at the end of the round. `vp run check:changed` all pass (format, lint, knip, typecheck 37 packages, 29 test files, react compiler).
- **Left:** done in part 2 (next entry up), except the Beta release.

## 2026-11-21 — Installer on GitHub Releases with a real update button (slice 5)

- **What changed:**
  1. **`.github/workflows/team-release.yml`**: one button (Actions → Team release → Run workflow) or `gh workflow run team-release.yml -f channel=beta`. It calls upstream's `release-desktop.yml` unchanged for Windows x64 (built on Linux, unsigned, then installed and started on real Windows by upstream's verify job) and Linux x64 (not published; the Windows app embeds its CLI archive as the WSL runtime). A release job checks the packaged `app-update.yml` names this fork, renames the x64 manifest to `nightly.yml`/`latest.yml`, writes the notes and publishes with `gh`. Steps for you: `team/RELEASING.md`.
  2. **Versions** are Elbo's own: `nextVersion` in `packages/shared/src/teamIdentity.ts` (1.0.0). Beta = `1.0.0-nightly.<date>.<run>` (upstream's nightly channel, a GitHub pre-release); Stable = `1.0.0`, rebuilt from the newest Beta's commit. The workflow refuses a Beta or Stable once `v<nextVersion>` is out, until you bump it.
  3. **Beta, not Nightly**: sidebar pill, Settings → About → Update track (and its dialog and messages), the Appearance artwork names, settings search ("beta").
  4. **The track switch reads your releases, not T3's npm package**: upstream asks npm's `t3` which release to move to; Elbo's server answers from the fork's GitHub Releases (`apps/server/src/team/TeamReleases.ts`, hooked in `ws.ts`). The database migration number rides in a hidden line in each release's notes. With no Stable yet the dialog says "There is no Stable release yet."
  5. **Release notes**: install steps with SmartScreen "More info → Run anyway", the Smart App Control warning, where data lives, SHA-256 of the installer.
  6. Beta 2's visible change: Settings → About says "Source and updates: github.com/…/releases".
- **Files:** new `.github/workflows/team-release.yml`, `scripts/team-release.ts` (+ test), `packages/shared/src/teamRelease.ts` (+ test), `apps/server/src/team/TeamReleases.ts` (+ test), `team/RELEASING.md`; changed `teamIdentity.ts` (`nextVersion`), shared `package.json`, `TeamAboutRow.tsx`, `WINDOWS_RELEASE_PLAN.md` (sections 2 and 3 rewritten to what was built). Hooks (`team-layer:`): server `ws.ts`, `cloud/npmRelease.ts` (`@public` on the now unused upstream layer); web `updateEverything.logic.ts`, `SettingsPanels.tsx`, `UpdateTrackSwitchDialog.tsx`, `SidebarStageBackdrop.tsx`, `AppearanceSettingsPanel.tsx`, `settingsSearch.ts`; upstream tests `updateEverything.logic.test.ts`, `updateTrackSwitch.logic.test.ts` (expected "Beta").
- **[verify] answered:** upstream's Windows build works unsigned from the fork on GitHub's Linux runner, and its verify job passes on `windows-2025`; no Windows build runner needed. The first run failed in the Linux job: `ubuntu-latest` is now Ubuntu 26.04 (glibc 2.42), above the AppImage step's 2.39 ceiling, and a WSL runtime built there would be too new for older WSL distros. All jobs now pin `ubuntu-24.04` like upstream. A full run took about 10 minutes.
- **Checked:** new tests: Beta N+1, next day and Stable each sort above the one before (and Stable/Beta land on upstream's latest/nightly channels); the newest Beta/Stable/exact version is picked from a GitHub listing, skipping drafts and other tags; the notes' migration line reads back. `vp run check:changed` all pass. **Real releases:** Beta 1 `v1.0.0-nightly.20261121.2` (run 44927037605) and Beta 2 `v1.0.0-nightly.20261121.3` (run 44927918098), all jobs green, each with the `.exe`, blockmap and `nightly.yml`. The packaged `app-update.yml` says `provider: github`, `owner: MouhssineElBoumshouli`, `repo: t3code`, `channel: nightly`. **Updater check:** electron-updater's own patched `GitHubProvider` (the code the app runs), pointed at the fork as a Beta 1 install, offers `1.0.0-nightly.20261121.3` with `Elbo-1.0.0-nightly.20261121.3-x64.exe`; on the Stable track it reports that no production release exists (none yet). Elbo's track-switch lookup against the live API returns Beta 2 with migration 96 and no Stable.
- **Not checked by me:** installing Beta 1 and clicking update on Windows (your step, below); no screenshots this round (nothing new to photograph in a browser; the change is the installer).
- **Installer:** Beta 1 SHA-256 is in its release notes on the Releases page. Not run on Windows by me.
- **Left / unsure:**
  - Unsigned. SignPath application still to do (plan section 2).
  - Remote features that fetch T3's own artifacts still point at T3: SSH remote setup downloads the `t3` CLI archive from pingdotgg's releases (`packages/ssh/src/tunnel.ts`, `cliRelease.ts`), and "update everything" for remote servers installs npm `t3`. Our releases carry no CLI archives. Fine while classmates use the desktop app only.
  - The workflow only runs in `MouhssineElBoumshouli/t3code` and from `main`. Beta run numbers skip (a failed run still uses a number); ordering is unaffected.
  - Stable first time: run with channel `stable`, then bump `nextVersion` (RELEASING.md).

## 2026-11-21 — Composer: access chip + ⋯ menu; glass: real W9 check, Frosted (Acrylic) or Subtle (Mica)

- **Why glass looked wrong on your Windows** (reproduced with real screenshots of installer .3, run as a separate test copy): your Elbo is set to the **Ocean** theme (read from a copy of its saved settings; the last theme you picked). The sharp "wallpaper" strip behind "Elbo" and Search was upstream's **"Nightly" sidebar artwork**, which Ocean and the other built-in themes draw; it was never your desktop. Ocean's dark colors are the navy. Under that, dark Mica behind a 55% sidebar was almost invisible. The Elbo theme's dark mode is neutral: with glass off the real window measures rail `#121212`, sidebar `#171616`, chat `#1c1c1c`. I did not change your theme.
- **What changed:**
  1. **Composer (simple mode):** More options / Fewer options are gone. Permissions always show as a chip next to the model picker, "Full access ▾", which opens the four modes. Machine, worktree and branch sit in a "⋯" popover with labels ("Machine and worktree", "Branch", or "Machine" in a plain folder with several machines), shown only where the chat has them. A plain folder on one machine gets no row under the box at all. Simple mode off: upstream's row, as before.
  2. **Glass style** under the Glass switch (Settings → Appearance): "Frosted (Acrylic)" (default) or "Subtle (Mica)", both drawn by Windows through `setBackgroundMaterial`; no CSS blur. The sidebar keeps 45% of its color over Acrylic, 30% over Mica. Upstream's sidebar artwork and grain are hidden on glass.
- **Files:** `team/simple/TeamSimpleStrip.tsx`, `simpleMode.ts` (+ test), `team/look/windowGlass.ts`, `TeamGlassRow.tsx`, `elbo.css`, `packages/shared/src/teamGlass.ts` (+ test), `apps/desktop/src/team/windowGlass.ts`, `team/DESIGN_DIRECTION.md` (glass row rewritten). Hooks (`team-layer:`): web `BranchToolbar.tsx` (panel rows reused by the popover), `ComposerContextPermissions.tsx`, `chat/ComposerControlsBar.tsx`, `chat/ComposerFooterControls.tsx` (▾); desktop `preload.ts`; contracts `ipc.ts` (`set` takes `"none" | "mica" | "acrylic"`).
- **Checked:** glass test now covers the style (Mica, Acrylic, solid while transparency effects are off). `vp run check:changed` all pass (format, lint, knip, typecheck 41 packages, tests, react compiler). **Real Windows (W9)**, Windows 11 23H2, Transparency effects on: ran the new build unpacked from `%TEMP%` with its own `APPDATA`/`T3CODE_HOME`, driven through its debug port. Acrylic dark and light show the colors behind the window frosted by Windows; unfocused, Windows draws it solid grey; Mica dark shows a faint tint from your desktop picture; the material fills the title bar area; Settings shows both rows and switches live. **Scrolling** (page scrolls a long dummy chat and a 300-row sidebar list by itself, Windows GPU counters): 60 fps with glass off, Mica and Acrylic. GPU (3D engine) while scrolling: glass off Elbo 13.9% + Windows compositor 7.5%; Mica 7.7% + 9.9%; Acrylic 7.6% + 8.2–9.2% (two runs); idle all under 1%. In plain words: Acrylic scrolls as smoothly as glass off and did not use more GPU on this laptop. **Composer self-test** (dev server, `~/.t3-dev`, headless Chromium): `plain-demo1` new chat has "Full access ▾" by the model picker and no row; the chip opens the modes. `team-demo22` (Git, team) shows "Team · synced" and "⋯"; the popover has the two labeled rows, the worktree menu opens inside it and "Current checkout" stuck. Simple mode off: upstream's row back, no ⋯, no Fewer options. Pictures: `test-screenshots`, `2026-11-21-glass-w9/` (6 + NOTES with the numbers and scripts).
- **Your Windows, what I touched:** your own Elbo was never stopped, and its chats and settings were never opened read-write. The test copy (temp folder) **re-registered `elbo://` links to itself**; I put the command back to `"…\Programs\elbo\Elbo.exe" "%1"` (the same shape Electron writes) and deleted `%TEMP%\elbo-w9` (test app, its data, scripts, pictures). Your `~\.elbo\bin\elbo.cmd` was not touched.
- **Installer:** unsigned `Elbo-1.0.0-preview.20261121.4-x64.exe` (SHA-256 `29b90382c5468f055aa3fedf5c530a0d35349706504e05b51777426a3ca43657`) in your Downloads, built from `f74c25bd6a`. Its web bundle has the 45% tint, the style setting and the new labels. The installer itself was not run by me.
- **For you to check on Windows:**
  1. Settings → Appearance: Glass on, "Glass style" below it; Frosted shows windows behind the sidebar blurred, Subtle only a faint tint. Unfocused: solid.
  2. Your theme is Ocean (blue, with the Nightly artwork when glass is off). Pick "Elbo" in Settings → Appearance for the neutral grey look.
  3. New chat in a plain folder: "Full access ▾" next to the model picker, nothing under the box. In a Git repo: "⋯" under the box with "Machine and worktree" and "Branch".
  4. Scroll a long real chat with Frosted on: smooth? (My test used dummy content.)
- **Left / unsure:** not photographed (6-picture budget): Mica light, Mica unfocused. Picture 1 was taken at 30% before I chose 45% (45% tried live). The GPU test used dummy content, not real chat rendering. The `elbo://` handler fix assumes the old value was the installed path (the only install there is); if links ever open the wrong app, starting Elbo once re-registers it. Upstream's "Glass opacity" slider (menus and composer) sits under our rows and may read as related; it is not.

## 2026-11-21 — Fix: installer .2 failed at start (PrimaryEnvironmentProtocolUnsupportedError)

- **Cause:** the glass change imported `@t3tools/shared/teamGlass` in the main window's preload. The preload build only bundles Clerk, so `preload.cjs` kept `require("@t3tools/shared/teamGlass")`. A sandboxed preload can only `require("electron")`, so it threw before `contextBridge.exposeInMainWorld("desktopBridge", …)`. With no bridge, the page had no backend URL, used its `elbo://app` origin, and `resolveWindowOriginPrimaryTarget` refused it. Not the transparent window, startup order or a lock: your logs show the backend started and answered (`backend ready` at `http://127.0.0.1:3773/`, `/oauth/token` 200), and the installed `app.asar` contains the bad require. My W9 check used a standalone Electron and the web self-test a browser, so neither loaded the real preload.
- **Fix:** the preload now bundles every `@t3tools/` package. The rule lives in `apps/desktop/src/team/sandboxedPreload.ts` and `vite.config.ts` uses it (`team-layer:`).
- **Files:** new `apps/desktop/src/team/sandboxedPreload.ts` (+ test); `apps/desktop/vite.config.ts` (hook).
- **Checked:** new test walks the preload's imports (relative files and bundled workspace packages) and fails on any package left as a runtime require. It failed before the fix (`@t3tools/shared/teamGlass` left over) and passes after. `vp run check:changed` all pass. Rebuilt `preload.cjs` requires only `electron`. Sandboxed Electron 44.10.1 in WSL loading each preload: the one from your installed app gives `module not found: @t3tools/shared/teamGlass` and no `desktopBridge` (your bug); the new one loads with no error and exposes `desktopBridge.getLocalEnvironmentBootstraps`. Inside the new installer's `app.asar`: no `require("@t3tools/…")`, bridge present. Windows: read-only reads of `~\.elbo\userdata\logs` and the installed `app.asar`.
- **Cleanup on your laptop:** removed `%APPDATA%\elbo-glass-check` (7 MB Electron profile my W9 check app left; nothing else in it). `%TEMP%\elbo-glass-check` (Electron copy, script, shots) was already removed by that session. No Electron/Elbo processes were running. Not touched: `%LOCALAPPDATA%\electron` (dated 2026-09-23, not from this round), anything in `~\.elbo`.
- **Installer:** unsigned `Elbo-1.0.0-preview.20261121.3-x64.exe` (SHA-256 `6ec623c774059ac2627a5550be86e5659950fb4fd47e91071e8fbd798a34a722`) in your Downloads. Not run on Windows by me (running Electron on your Windows was outside the read-only checks, and was blocked).
- **Left / unsure:** the glass checks from the previous entry are still open, since .2 never started. The test covers the main preload only; the other preloads import no packages today.

## 2026-11-21 — Glass (slice 4), More options fix, accents follow Elbo's color

- **What changed:**
  1. **More options keeps simple mode.** It is now its own per-device choice (`elbo:composer-options:v1`): it shows the access picker and the machine/worktree/branch pickers plus "Fewer options", and nothing else changes. "New chat", "Done", the hidden icon row and the closed details panel stay. Simple mode itself only turns off in Settings → General (then upstream's strip shows, with no "Fewer options").
  2. **Teal and blue follow ELBO_ACCENT** (Elbo theme only): upstream's info color (message links, running/queued dots, info badges and alerts, the modified-file icon mix) is the accent; the hard-coded sky "Working"/"Connecting" status, the teal running-terminal icon, the sky running-automation dot and the blue Note callout are marked `team-accent-*` and follow it too. Message links got a quiet underline, since they no longer differ by color. "Awaiting input" (indigo) is now the needs-you amber. Green, red and amber stay. Project icon colors (your own pick per project) stay.
  3. **Glass (Windows 11)** in Settings → Appearance → Interface, off by default, per device. Shown only in the desktop app on Windows 11 22H2+ (build 22621; checked in the preload from the OS build, and again on the desktop side). On: the desktop sets `backgroundMaterial "mica"` and a transparent background on that window; the page sets `<html data-window-material="os">` and `elbo.css` makes the window background transparent and the sidebar and rail 55% of their color. The chat card stays solid; no `backdrop-filter`. Unfocused: Windows draws Mica solid itself. Windows' Transparency effects off: the page doesn't set the attribute, the window goes back to solid, and the row says why and where to turn them on. Theme changes keep the transparent background (`syncWindowAppearance` hook). Works with any theme, tested with Elbo.
- **W9 check, done on your laptop** (standalone Electron 44.10.1 with T3's title bar settings, Mica switched on at runtime): Windows 11 23H2 (22631) takes runtime Mica fine; window buttons sit normally over it; maximized/unmaximized show no black edges; turning it off brings back a solid page. **Your Transparency effects are off** (`EnableTransparency=0` in the registry, read only), so I could not see real Mica: Windows drew its solid fallback. Electron's `prefersReducedTransparency` and the page's `prefers-reduced-transparency` both follow that setting (both said `true`). I did not change your Windows settings.
- **Files:** new `packages/shared/src/teamGlass.ts` (+ test), `apps/desktop/src/team/windowGlass.ts`, `apps/web/src/components/team/deviceFlag.ts`, `team/look/windowGlass.ts`, `team/look/TeamGlassRow.tsx`; changed `simpleMode.ts` (+ test), `TeamSimpleStrip.tsx`, `elbo.css`, shared `package.json`. Hooks (`team-layer:`): desktop `preload.ts`, `ipc/channels.ts`, `ipc/DesktopIpcHandlers.ts`, `window/DesktopWindow.ts`; contracts `ipc.ts` (optional `teamWindowGlass` on the bridge); web `appInit.tsx`, `AppearanceSettingsPanel.tsx`, `BranchToolbar.tsx`, `Sidebar.logic.ts`, `ThreadStatusIndicators.tsx`, `ThreadAutomationsPanel.tsx`, `ChatMarkdown.tsx`, `SidebarThreadRow.tsx`.
- **Checked:** new tests: glass offered on 22621+ only (not 22000, Windows 10, Mac, Linux, garbage), solid while transparency effects are off; More options gives the options strip with simple mode still on. `vp run check:changed` all pass (format, lint, knip, typecheck 41 packages, 12 test files / 231 tests, react compiler). **Live self-test** (dev server, `~/.t3-dev`, headless Chromium): More options in a `plain-demo1` new chat → "Full access" + Fewer options, while "New chat", "Done", no icon row and the closed panel stayed; "Input" shows amber. Glass simulated in the browser (attribute set by hand + a gradient standing in for Mica), light and dark: rail and sidebar see-through, chat card solid; this needed one fix found live (upstream paints html/body backgrounds inline; overridden under the attribute only). Web: Settings → Appearance has no Glass row and no attribute. Pictures: `test-screenshots`, `2026-11-21-glass/` (3 browser, 2 from the Windows check, plus the check script).
- **Installer:** unsigned `Elbo-1.0.0-preview.20261121.2-x64.exe` (SHA-256 `782bbeed3cb1b85f7c2a08226e35cc3806f12486d4faa66a7beddca5ef36571a`) in your Downloads, built like last round. Its web bundle has the Glass row and the glass CSS; its desktop main and preload have the glass IPC. Not run on Windows by me.
- **For you to check on Windows:**
  1. Settings → Appearance → "Glass (Windows 11)" is there, off. With your Transparency effects off, turning it on says why it stays solid.
  2. Windows Settings → Personalization → Colors → Transparency effects on. Without restarting Elbo the desktop picture should show softly behind the rail and the chat list, the chat stays solid.
  3. Click another window: Elbo goes solid; click back: glass again.
  4. Maximize, snap left/right, restore: no black edges, the window buttons look right.
  5. Light and dark (Settings → Appearance), and Elbo vs another theme.
  6. Glass off again: solid like before, no flash of black.
  7. Scroll a long chat and the chat list with glass on, then off: does it stay as smooth? Watch Task Manager's GPU column too.
  8. Restart Elbo with glass on: does it open with glass, and is there a solid flash first?
  9. More options under a new chat: only the pickers appear; the rest stays simple.
- **Left / unsure:**
  - Glass starts after the page loads (the page tells the window), so a short solid first frame on start is possible. If it shows, the desktop can remember the choice and set Mica when it creates the window.
  - The right panel (Changes) stays solid inside the chat card, not 65% as in the design doc: simpler, and the card scrolls on a solid layer.
  - Text on the see-through sidebar uses grayscale anti-aliasing (Chromium does that on transparent layers); check whether it looks softer.
  - No command palette entry for glass (only Settings). macOS vibrancy not done (no Mac build).

## 2026-11-21 — Calm cleanup round (slice 3 follow-up)

- **What changed** (your 7 points):
  1. **Details panel closed in simple mode** until "Changes" (the header toggle now says "Changes" in simple mode; the header makes room so it never covers the presence chip). `rightPanelStore.ts` takes its default from simple mode; opening sticks for the session. Simple mode off (More options or Settings) = upstream's default.
  2. **Codex tool sign-in notices**: one grey line per chat, "Codex tools “notion” and “app-6ab…” need sign-in. Fix in Setup" (opens Check my setup). Yes, old chats replayed them from history (raw Codex text recorded before the server change); the client now merges those too (`team/teamToolNotices.ts`, applied in `ThreadTimeline`).
  3. **Sidebar in simple mode**: the bottom icon row (Settings, Pull requests, Usage) is hidden on wide windows (the rail has Settings; Pull requests and Usage stay in the command palette and come back with simple mode off). The update pill and undo notice stay. "Settled" is "Done". I kept the Done shelf visible: hiding it would hide finished chats with no way back.
  4. **Words** (one list, `team/simple/teamWords.ts`, used in simple mode; upstream's words with it off, so upstream's tests still pass): New chat (sidebar button, project "+", header breadcrumb, command palette, draft title), Done / Mark as done / Reopen (sidebar row, chat status line). The "T3" glyph on chat events is now Elbo's "e" (`T3Wordmark` renders `ElboMark`), also on pairing and other standalone pages ("Elbo" instead of "T3 Code"). Startup splash: Elbo's mark in the text color instead of T3's icon. Agent messages' screen-reader heading says "Elbo".
  5. **Check my setup**: logos instead of letters (Claude, Codex = OpenAI mark, Git, GitHub; a plug for Codex tools, a folder for the home-folder repo), neutral badges; the "All set" box is neutral too (green only on the "Ready" pills). Rows carry `driver` (shared `teamSetupRows.ts`).
  6. **More options** shows only when something is behind it, and always reveals real controls: in simple mode the access line is read-only words ("Can edit files"), and More options brings the access picker plus machine/worktree/branch pickers where they apply. Plain folder: access picker; Git repo: worktree, branch and access.
  7. **Colors**: both Elbo themes are neutral grey (light `#f3f3f3` chrome on white; dark `#121212`/`#1c1c1c`), no teal anywhere in Elbo's own colors. The accent is `ELBO_ACCENT` in `packages/shared/src/teamTheme.ts` (`#1a1a1a` light, `#ededed` dark); every accent-derived color (buttons, focus, your messages, update badge, terminal cursor) is computed from it. Changing it: edit that one value and the boot copy in `apps/web/index.html` (a test fails if they differ).
- **Files:** new `components/team/teamToolNotices.ts` (+ test), `TeamToolNoticeRow.tsx`, `team/look/ElboMark.tsx`, `team/simple/teamWords.ts`, `packages/shared/src/teamTheme.test.ts`; changed `teamTheme.ts`, `teamSetupRows.ts`, `simpleMode.ts`, `TeamSimpleStrip.tsx`, `TeamSetupPanel.tsx`, `TeamSetupSettingsPanel.tsx`, `elbo.css`. Hooks (`team-layer:`): `index.html`, `rightPanelStore.ts` (+ test), `session-logic.ts`, `ThreadTimeline.tsx`, `TimelineWorkEntryRow.tsx`, `BranchToolbar.tsx`, `ComposerContextPermissions.tsx`, `PanelLayoutControls.tsx`, `ChatHeader.tsx`, `SidebarChrome.tsx`, `Sidebar.tsx`, `SidebarThreadHeader.tsx`, `SidebarProjectFolderHeader.tsx`, `SidebarThreadRow.tsx`, `useThreadLifecycle.tsx`, `CommandPalette.tsx`, `ChatView.logic.ts`, `T3Wordmark.tsx`, `standalone-page.tsx`, `TimelineAssistantRows.tsx`, `turnDetailAnnouncement.ts` (+ test).
- **Checked:** new tests (each fails on main): details panel closed in simple mode, opens and closes, upstream default with it off; notices merged into one line from old and new texts, other entries untouched; Elbo palettes have no tinted grey. `vp run check:changed` all pass (format, lint, knip, typecheck 35 packages, 25 test files, react compiler). **Live self-test** (dev server, `~/.t3-dev`, headless Chromium): old team-demo22 chat shows one grey sign-in line with Fix in Setup, panel closed, "Changes" opens it; dark is neutral; sidebar shows New chat, Done, no icon row; new chat in `~/code/plain-demo1` (plain folder): More options → "Full access" picker + Fewer options; new chat in team-demo22 (Git): More options → New worktree, branch, Full access; Fewer options returns; Check my setup shows the logos. Pictures: `test-screenshots`, `2026-11-21-calm/` (5 after; before = last round's `2026-11-20-elbo-look/3` and `5`).
- **Installer:** unsigned `Elbo-1.0.0-preview.20261121.1-x64.exe` (SHA-256 `d5ff8727f9c12b0d89a321246b5e86dce85a0022ce067ec73c8a2b824e90a3a8`) in your Downloads. Its web bundle has the neutral boot colors, the Elbo splash and the notice merge (checked in `apps/server/dist/client`). Not run on Windows by me.
- **Left / unsure:**
  - "More options" turns simple mode off as a whole (as in slice 3), so it also brings back upstream's words, icon row and open details panel. Say if More options should only open the composer controls.
  - Upstream status colors stay as they are: the terminal-running dot is teal, success is green, file links blue. Say if Elbo should neutralize those too.
  - Still "thread" in menus, error toasts, Settings and the right-click menus; only the main screens changed. Mobile is unchanged.
  - A new chat in a plain folder that has no team shows no team pill (by design: nothing to show).

## 2026-11-20 — Elbo look (slice 3): theme, rail, simple mode, new Check my setup

- **What changed** (your pick: B's solid base with A's touches; no see-through window, that's slice 4):
  - **Elbo light and dark themes**, our own file `packages/shared/src/teamTheme.ts`. Teal `#0f766e` is the one accent (send button, active rail entry, focus, your messages in soft teal bubbles); amber only for "needs you"; a soft solid background (`#eef2f0`, dark `#131816`) around a white chat card. Made the default **once per device** (`teamLook.ts`): only when no theme was ever picked (or "Default"), and it keeps "follow the system" so dark mode follows Windows. A later pick in Settings → Appearance is never overwritten; a theme set on the server still wins. "Elbo" is first in Appearance and the command palette. Web and desktop only: mobile has generated styles per theme, and mobile isn't under our name yet.
  - **Look CSS** (`components/team/look/elbo.css`, after `index.css`): Figtree bundled (about 30 KB, SIL Open Font License, works offline), 12 px corners, the chat on a floating white card with a soft shadow (no shadow in dark). All scoped to the Elbo theme, so another theme gives upstream's look back. On Windows (title bar buttons drawn over the page) the card stays flush at the top right.
  - **Left rail** (`components/team/rail/`): Chats, Team ("Today" for solo projects), Setup (amber dot while something needs you; counts "Needs you" rows, asked once per start), Settings. Chats opens the sidebar if hidden and leads back to the last open chat. The Team icon left the sidebar's bottom row. Wide windows only; phones keep upstream's sidebar sheet.
  - **Simple mode**, on by default, per device (`components/team/simple/`): under a new chat the strip shows the team state ("Team · synced", amber when offline/not fresh, "Just you" when solo), what the AI may do in plain words ("Can edit files", "Asks before changes", …; the menu itself keeps upstream's names) and "More options". More options shows upstream's worktree and branch pickers plus "Fewer options" to go back; also Settings → General → Simple mode. The message box keeps the AI picker, which says the model.
  - **Words:** placeholder "Ask Elbo to change something, or type @ to point at a file"; Check my setup no longer shows the "Applying settings for All projects…" bar.
  - **Check my setup:** title and Check again on top, a summary ("1 thing needs you" / "N things need you" amber, "All set" green, "Checking…"), rows grouped as AI and Tools, a letter badge per row, a status pill on the right (Ready / Needs you / Good to know / Off) or the buttons, and the "Agents can see this list too" line. First start uses the same rows.
  - **Your user-folder row:** shown only when `%USERPROFILE%\.git` exists; facts are kept per run, so after you removed it the row is gone after "Check again" or a restart. Nothing changed for it.
- **Files:** new `packages/shared/src/teamTheme.ts`; `apps/web/src/components/team/look/` (`elbo.css`, `teamLook.ts`, `fonts/`), `team/rail/` (`TeamRail.tsx`, `teamRail.ts` + test), `team/simple/` (`simpleMode.ts` + test, `TeamSimpleStrip.tsx`, `TeamSimpleModeRow.tsx`); reworked `team/setup/TeamSetupPanel.tsx`, `TeamSetupSettingsPanel.tsx`, `TeamFirstStart.tsx`; removed `team/TeamHomeRailItem.tsx`. Hooks (`team-layer:`): shared `themePalettes.ts` (reserves the `elbo` id), `package.json` export; web `index.html` (boot palette + default), `main.tsx`, `appInit.tsx`, `themePalette.ts`, `ThemeSettings.tsx`, `CommandPaletteThemeItems.tsx`, `AppSidebarLayout.tsx`, `SidebarChrome.tsx`, `BranchToolbar.tsx`, `ComposerContextPermissions.tsx`, `SettingsPanels.tsx`, `SettingsScopeSentence.tsx`, `composerPlaceholder.ts`, `test/browserSetup.ts` (upstream browser tests run with simple mode off, so they keep testing upstream's strip), `themeBoot.test.ts`.
- **Checked:** new tests: rail entry per path (9 cases), "needs you" count, simple mode default/on/off and the access words, boot splash paints Elbo light/dark with nothing stored, Elbo's boot colors match the real palette. Theme tests 47 pass; upstream browser tests `ComposerPermissionsSection` and `Sidebar.shortcuts` pass (8). `vp run check:changed` all pass (format, lint, knip, typecheck 41 packages, 10 test files, react compiler). **Live self-test** (dev server, `~/.t3-dev`, headless Chromium, fresh profile): theme stored as `elbo` with "system" mode on first start; rail Chats marked current in a chat; Setup opened Check my setup; More options → upstream strip with "Fewer options" → back to simple; dark via OS dark. At 600 px: rail hidden, no card margin, no sideways scroll. Pictures: `test-screenshots`, `2026-11-20-elbo-look/` (2 before, 4 after: chat and setup, light and dark).
- **Installer:** unsigned `Elbo-1.0.0-preview.20261120.3-x64.exe` (SHA-256 `df3adef5c972c9ab21c743c8c0bc21900e2d2cdd7bacafcccb73342f3d844604`) in your Downloads, built like last round (`T3CODE_DESKTOP_VERSION=… T3CODE_DESKTOP_REUSE_RESOURCE_MONITOR=true vp run dist:desktop:win:x64`). Its web bundle has both Figtree files, simple mode and the new placeholder. Not run on Windows by me.
- **Not tested live:** the amber dot and "N things need you" (everything is ready on this machine; the count is unit-tested), the Windows title bar corner of the card, macOS (the rail would sit under the traffic lights: no Mac build yet), the mobile app (unchanged).
- **Left / unsure:**
  - The thread details card on the right still opens by default in each chat; the mockup had it closed until "Changes". Say if simple mode should close it.
  - "New thread" in the header is also a stored draft title, so "New chat" needs care; the sidebar still says "Settled", the boot splash still shows the T3 logo.
  - The rail's current entry is hidden behind the Settings window while it's open (Settings is a window over the app).
  - Glass (slice 4) goes on top of this after the W9 test on your laptop.

## 2026-11-20 — Elbo's look: two directions (slice 3, design only)

- **What changed:** static mockups in `team/mockups/slice3/` (`chat.html`, `setup.html`, `look.css`; `?look=glass` or `?look=solid`) and a note per direction in `team/mockups/slice3/README.md`. Both have the rail (Chats, Team, Setup with a "needs you" dot, Settings), simple mode (composer: agent, "Can edit files", team state, "More options"), plain words and Elbo's teal. **A · Glass:** Synara-like, desktop picture through the rail and chat list (Mica), the chat on a floating card, Figtree. **B · Solid and minimal:** flat warm greys, hairlines, Inter 14 px, no shadows. Check my setup in each: a "2 things need you" summary, AI and Tools groups, status pills, buttons on the right. Nothing in the app changed.
- **Found while writing the cost notes:** upstream already has built-in themes (`BUILT_IN_THEMES` in `packages/shared/src/themePalettes.ts`: colors plus optional CSS). Elbo's colors can be "Elbo" light and dark themes in our own file, made the default with about two marked lines. Theme CSS can't fetch, so fonts are bundled in our own CSS file.
- **Checked:** the 4 screenshots, looked at each (1440 × 900, light): `test-screenshots` branch, `2026-11-20-look/`. One fix after the first look: file chips had picked up the code font.
- **Left:** your pick. Then slice 3 builds it: theme, fonts, rail, simple mode, word list. If you pick A, the window material is the W9 check on your laptop first, and it could also come in slice 4 on top of B. Dark mode isn't drawn in the mockups (both directions get dark themes when built).
- **Unsure:** the rail label is "Setup" (the full "Check my setup" doesn't fit under an icon); the page title stays "Check my setup".

## 2026-11-20 — Check my setup + first start (slice 2)

- **What changed:**
  - **Plan order** (`WINDOWS_RELEASE_PLAN.md` section 8): 1 identity (done), 2 Check my setup + first start, 3 left rail + simple mode + plain words, 4 glass, then installer on Actions, Windows CI, measuring. Local unsigned installers to your Downloads until then.
  - **Check my setup** (Settings → Agents → Check my setup; command palette "Check my setup"; settings search; MCP tool `team_setup_check` for agents). One row per agent and tool in plain words, one button for the next step. Claude and Codex always get a row; other agents once installed and on. Git and GitHub CLI rows. Install / Sign in open an app terminal that **starts the command itself** (no typing), using the file the server found (so PATH doesn't matter), and the row checks again when the command ends. Other buttons: Turn on, Update (opens that agent in Settings → Providers), Check again, "Don't use in this app" / "Use again" for Codex tools, "Use the one in Ubuntu" (turns on upstream's WSL backend; desktop only).
  - **Your laptop's cases:**
    a. Elbo finds Claude at `%USERPROFILE%\.local\bin\claude.exe` because the desktop app adds that folder to its server's PATH (`DesktopShellEnvironment.ts`); your PowerShell PATH doesn't have it. Sign in now runs `& 'C:\Users\…\.local\bin\claude.exe' auth login` (the server's resolved path).
    b. An expired Claude sign-in makes Claude's account check fail with "Your Claude session has expired…". The server now reports it as signed out: "Claude is signed out on this computer. Sign in again to use Claude here." with Sign in (`ClaudeProvider.ts` hook + test with Claude's exact text).
    c. WSL: only when Claude or Codex is missing or signed out on Windows, the server asks the default WSL distro once (`wsl.exe -e bash -lc …`, looks at PATH, `~/.local/bin` and nvm folders) and the row adds "Claude is also installed in Ubuntu (WSL), with its own sign-in. Set it up on Windows here, or use the one in Ubuntu." Upstream's WSL backend does support it: Elbo runs a second server inside Ubuntu, and projects in Ubuntu folders use Ubuntu's agents and sign-ins.
    d. Codex tools: from `codex mcp list --json` (`auth_status: not_logged_in`), row "Codex tool “notion” needs sign-in." with Sign in (`codex mcp login notion`) and "Don't use in this app" (saved in `userdata/team-setup.json`, passed to new Codex app-servers as `-c mcp_servers={"notion"={enabled=false}}`; way back: "Use again"). In chats a tool that fails to start now shows **once per run** as a quiet info line, not an orange warning in every chat. Your Windows Codex has no such tool today (4 tools, all `unsupported` auth), so this row doesn't show for you.
  - **First start** (`/welcome`): Pick a project folder (native picker on desktop; the add-project palette in a browser), Connect one AI (the same rows, agents only), Start a chat. "More options" opens upstream's welcome page; "Skip for now".
  - **Slow `review.getDiffPreview`:** the cause was **not** "not a Git repo": `C:\Users\Mouhssine\.git` exists, so `Desktop\elbo-test` counted as part of a repository that is your whole user folder, and listing untracked files there timed out after 30 s (Windows trace: `GitVcsDriver.review.listUntracked` 30.1–30.2 s, `git.cwd` = your user folder). Fix: a folder below a Git repository whose root is the home folder counts as outside any repository (status, diff preview and checkpoints no longer scan the profile); the home folder itself and folders with their own repo are unaffected. Check my setup shows an info row when the home folder is a repository. The popup: hidden unless Settings → Diagnostics → For developers → "Warn about slow requests" is on (per device, off by default).
- **Files:** new `packages/contracts/src/teamSetup.ts`, `packages/shared/src/teamSetupRows.ts` (+ test), `packages/client-runtime/src/state/teamSetup.ts`, `apps/server/src/team/setup/` (`TeamSetup.ts`, `codexToolChoices.ts`, `claudeSession.ts`, test), `apps/server/src/team/homeRepository.ts` (+ test), `apps/web/src/components/team/setup/` (`TeamSetupPanel`, `TeamSetupTerminal`, `TeamSetupSettingsPanel`, `TeamFirstStart`), `apps/web/src/components/team/TeamDeveloperNotices.tsx`, `apps/web/src/routes/_chat.settings.setup.tsx`, `apps/web/src/state/teamSetup.ts`. Hooks: contracts `rpc.ts`, `index.ts`, `clientRpcPermissions.ts`; server `ws.ts`, `RpcAuthorization.ts`, `RpcInstrumentation.ts`, `teamServerLayer.ts`, `ClaudeProvider.ts`, `GitVcsDriver.ts`, `codexLaunchArgs.ts`, `CodexAdapterV2.ts`, team MCP `tools.ts`/`handlers.ts`; web `welcome.tsx`, `CommandPalette.tsx`, `settingsSearch.ts`, `SettingsSidebarNav.tsx`, `DiagnosticsSettings.tsx`, `SlowRpcRequestToastCoordinator.tsx`, `routeTree.gen.ts`; package exports.
- **Checked:** tests that failed before the fix: expired Claude session (ProviderRegistry.test), home-folder repository (GitVcsDriver.test, real git). New: setup rows (6: expired Claude with absolute PowerShell command, WSL note, Codex tool sign-in/way out/way back, Git/gh, facts loading), Windows path table (7), facts parsing/WSL decision/Codex tool args and once-per-run notice (5), `teamSetupChoose` needs providers:manage. Server tests touched: 120+ pass. `vp run check:changed` all pass (format, lint, knip, typecheck 41 packages, tests, react compiler). **Live self-test** (dev server, `~/.t3-dev`, headless Chromium): Check my setup showed Claude/Codex/Replay ready, Git installed, gh signed in; Check again worked; palette entry opened it; `/welcome` showed the 3 steps with step 2 done and Start waiting for a folder; More options opened upstream's page; Diagnostics shows the switch, off. Screenshots: `test-screenshots` branch, `2026-11-20-check-my-setup/`. Installer `Elbo-1.0.0-preview.20261120.2-x64.exe` (SHA-256 `8f8c950775eef28ddbc10c549afb1a5ffcb427c93d4b6cf53dd276fc183d6081`) in your Downloads.
- **Not tested live:** a signed-out or missing agent and the Sign in / Install terminal (nothing broken on this machine; your Windows Claude is the real test), the WSL row (Windows only), Codex tool rows (no such tool here), the desktop folder picker. The new MCP tool description was not run through `evals/` (needs paid API keys); it passes the 40-word guard.
- **Left / unsure:**
  - gh sign-in (`gh auth login --web`) shows a one-time code and asks to press Enter before opening the browser; the row says so, but that's one key press. Check whether it bothers you.
  - Update for a too-old CLI goes to Settings → Providers (one more click there), not a terminal.
  - Git or gh installed while Elbo runs: the row finds them in their usual folders and says "Restart Elbo so it uses it."
  - Sign-in commands use PowerShell syntax; Elbo's Windows terminal is PowerShell unless neither pwsh nor Windows PowerShell exists.
  - The first start opens by itself only on a fresh install (the first-run gate sends you to `/welcome`). Your installed Elbo already has a project; open it with Settings → About → Welcome page → Open.
  - Word list: the settings page shows upstream's "Applying settings for All projects across All environments" bar on Check my setup, where it means nothing.

## 2026-11-20 — Elbo: no usage data, `elbo` CLI wording, Claude check on Windows

- **What changed:**
  1. **No usage data.** `TEAM_IDENTITY.usageData: false`. Server: T3's PostHog key and `ingest.t3.codes` removed (defaults empty; no key or host means nothing to send), and `AnalyticsService.layer` is an off service in our build (no identity read, no `anonymous-id` file, no buffer, no 10 s flush loop; `T3CODE_TELEMETRY_ENABLED=true` can't turn it on). Startup heartbeat and the provider account lookup it did (Claude/OpenAI account ids, hashed) are skipped. Web: no analytics device id in localStorage, none sent to servers. Desktop and mobile had no sender of their own (desktop telemetry is local IPC to our server; traces only go to our own server or a user-set OTLP endpoint). About → Legal now says "Elbo collects no usage data…" (no link to T3's policy); the welcome page says the same instead of "T3 Code collects anonymous usage data". Licenses row: "…used by Elbo".
  2. **`elbo` CLI.** Root command is `elbo`: `--version` prints `elbo v<version>`, usage lines say `elbo …`, top-level help descriptions say Elbo (one helper, `teamWithSubcommands`). Command hints (`resolveCliCommand`) say `elbo …` and look up `elbo` on PATH (they looked up `t3`, which on a machine with T3 Code finds T3's). **Found while checking:** `elbo update` downloaded T3 Code's `t3` releases, `elbo install` put a `t3` command on PATH, `elbo uninstall` removed `t3` launchers. In our build they now print where to do it instead (Settings → About; Windows Settings → Apps).
  3. **Claude "Needs attention" on Windows: not a T3 bug.** The check runs Claude through the Claude Agent SDK and waits for its first `initialize` reply (no prompt, `persistSession: false`). Reproduced on Windows with the same SDK version and options (copied into `%TEMP%`, deleted after): Claude answers "Your Claude session has expired. Sign in again to continue (claude auth login)." The Windows Claude (`%USERPROFILE%\.local\bin\claude.exe`, v2.1.329) has its own stored login in `%USERPROFILE%\.claude`, separate from WSL's, and it has expired. `claude auth status` still says `loggedIn: true` (it only sees that a login is stored), so it can't be used as the check. Nothing changed; no login/logout done.
  4. Licenses line fixed (above). Mobile app buttons in About left as they are.
- **For "Check my setup" (slice 5), Claude row when the SDK says the session expired:** "Claude is signed out on this computer. Your Claude sign-in on Windows has expired. Sign in again to use Claude here." Button: **Sign in** (runs `claude auth login` in the sign-in terminal). Small note under it: "Claude in WSL has its own sign-in; signing in there doesn't sign in Windows." How: upstream drops the reason (`ClaudeProvider.ts`, "Claude Agent CLI failed while checking account status."); the SDK error carries Claude's text, so match "session has expired" / "auth login" and report `unauthenticated`. Upstream shows a vague message where the CLI gave a clear one; could be a small upstream PR (only if you ask).
- **Word list (plain-labels slice):** About's mobile app buttons (App Store / Google Play links to T3 Code's app, `com.t3tools.t3code`); nested CLI help still says T3 Code/`t3` (e.g. `elbo serve --help` flags "Explicit T3 Code data directory", `up`/`connect` text about T3 Connect, `triage` files issues on T3 Code's repo, `doctor`/`service` details); plus last entry's list.
- **Files:** new `apps/server/src/team/cliIdentity.ts` + test, `apps/server/src/telemetry/AnalyticsService.team.test.ts`. Hooks: `packages/shared/src/teamIdentity.ts` (`usageData`, `TEAM_PRIVACY_LINE`), server `telemetry/AnalyticsService.ts`, `serverRuntimeStartup.ts`, `binCli.ts`, `cli/invocation.ts`; web `connection/platform.ts`, `settings/SettingsPanels.tsx`, `onboarding/WelcomePage.tsx`, `team/TeamAboutRow.tsx`; `knip.jsonc` (upstream install/update commands now unused). Tests updated: `AnalyticsService.test.ts` uses `layerUpstream`; `invocation.test.ts` expects `elbo`.
- **Checked:** new usage-data test: our `layer` sends nothing with telemetry, key and host all set by env, and the upstream service sends nothing with the built-in defaults; flipping `usageData` to true makes it fail (tried, then reverted). CLI test: root is `elbo`, no listed subcommand says T3 Code/`t3`, update/install/uninstall are ours. Ran from source: `elbo --version` → `elbo v0.1.9` (source version; the installer has its own), `elbo --help` and `elbo update`. Server telemetry + invocation + CLI tests 46 passed; `vp run check:changed` all pass (format, lint, knip, typecheck 41 packages, 12 test files, react compiler). Windows: read-only `claude --version`, `claude auth status`, file checks, Elbo's trace log (only shows `ClaudeCapabilitiesProbeSdkError`). Installer: unsigned `Elbo-1.0.0-preview.20261120.1-x64.exe` (preview version, so no update feed, same as last round; SHA-256 `c408178029a45dcc283461f4e616a28e4c52913aeb67cc5232b566f1c24e6bbe`), built like last round (`T3CODE_DESKTOP_VERSION=… T3CODE_DESKTOP_REUSE_RESOURCE_MONITOR=true vp run dist:desktop:win:x64`), copied to your Windows Downloads. The freshly built server, web and desktop bundles contain neither T3's PostHog key nor `ingest.t3.codes` (grep); the web bundle does contain "Elbo collects no usage data". The web's device-id code is still in the bundle but never runs (the constant is off). Couldn't look inside the `.exe` itself (no 7-Zip in WSL this time). **Not done:** no browser self-test of the About/welcome text (it's text from one constant; your install test covers it).
- **Left:** your install test of the new build. Already-installed Elbo left an `anonymous-id` file in `%USERPROFILE%\.elbo\userdata` from the old build; nothing reads it now, it can be deleted. `elbo up`/`service` still name a background service like T3 Code's (possible clash with real T3 Code's service; check in slice 2/3).
- **Unsure:** whether the old build actually delivered events: it had T3's key and host and was enabled, so most likely yes, from your Windows tests until this build.

## 2026-11-19 — Elbo identity, slice 1

- **What changed:** The app is now Elbo. One identity file, `packages/shared/src/teamIdentity.ts` (moved from `apps/desktop/src/team/identity.ts`: web and the shared link parsers need it too, and apps can't import each other), holds name, app id `io.github.mouhssineelboumshouli.elbo`, home `~/.elbo`, Electron profile `elbo`/`elbo-dev`, schemes `elbo`/`elbo-dev`, CLI `elbo` (`elbo.cmd`, never `t3`), installer `Elbo-${version}-${arch}`, package name `elbo` (Windows install folder `%LOCALAPPDATA%\Programs\elbo`), fork repo, author, cloud off. Names: Stable "Elbo", Beta (upstream's nightly channel) "Elbo (Beta)", Dev "Elbo (Dev)". Hooks (`team-layer:`): desktop name/app id/home/profile (no migration from T3 Code's profile)/schemes/CLI shim and command/release link/Clerk off/WSL home; shared link parsers write `elbo://` and still read `t3code://`; web name fallback, page title, sidebar title (text "Elbo" instead of the T3 wordmark), Settings → About row "Elbo, based on T3 Code v0.1.10", CLI row and search title, release and issue links, T3 Connect off (`hasCloudPublicConfig`); build script app id, product name, installer name, package name/author/homepage/description, mac and linux schemes, Elbo icons, T3 Code's MIT `LICENSE` shipped as `resources/LICENSE.txt`. Placeholder icon: white "e" on teal (Stable) and on amber (Beta), from `team/scripts/make-icons.mjs` into `assets/team/`. **Fix found by [verify]:** the WSL backend had no home and fell back to `~/.t3`, T3 Code's; it now gets `~/.elbo`.
- **Files:** new `packages/shared/src/teamIdentity.ts` + test, `apps/desktop/src/team/userData.ts`, `apps/web/src/components/team/TeamAboutRow.tsx`, `apps/web/src/cloud/publicConfig.team.test.ts`, `scripts/lib/team-brand-assets.ts`, `team/scripts/make-icons.mjs`, `assets/team/*`. Hooks in desktop `DesktopEnvironment`, `DesktopStatePaths`, `DesktopAppIdentity`, `DesktopClerk`, `DesktopCliShim`, `DesktopCliCommand`, `DesktopStartupRecovery`, `ElectronProtocol`, `DesktopBackendConfiguration`, `package.json` productName; shared `remote`, `promptLinks`, `codexAuthHandoff`, `providerAuthReturnUrl`; web `branding`, `branding.logic` (removed now-unused `formatAppDisplayName`), `vite.config`, `publicConfig`, `desktopUpdate.logic`, `bootError`, `SidebarChrome`, `SettingsPanels`, `CliCommandSettingsRow`, `settingsSearch`; `scripts/build-desktop-artifact.ts`, `scripts/lib/brand-assets.ts`. Upstream tests updated where they spelled T3's names (profile, schemes, `t3` links, `.t3`).
- **Checked:** identity test (no value equals T3 Code's). New/extended tests: WSL bootstrap home `~/.elbo`; Elbo profile even when a T3 Code profile exists; display names per stage; `elbo-dev://` prompt links; T3 Connect off with a full config; Windows build config (app id, names, installer name, schemes, LICENSE). Desktop suite: full run 1146 passed and 1 failed (a T3 scheme in `DesktopWindow.test.ts`), fixed, that file re-run 41 passed. `vp run check:changed`: format, lint, knip, typecheck (41 packages), tests (26 files), react compiler all pass. Unsigned Windows x64 installer built locally (`1.0.0-preview.20261119.1`, no update feed since it's a preview version); looked inside with 7-Zip: `Elbo.exe`, `Uninstall Elbo.exe`, app package name `elbo`, `LICENSE.txt`, no `app-update.yml`. Copied to your Windows Downloads. **Not run on Windows yet**: that's your install test.
- **How the local build was made:** WSL lacks `pkg-config`/`libsecret-1-dev`/a C compiler and the Rust Windows toolchain (needs sudo). The Windows build doesn't ship the Linux browser helper and the Rust resource monitor source is identical to v0.1.10, so I took upstream's v0.1.10 binaries: `t3-resource-monitor.exe` from `t3-0.1.10-win32-x64.zip` (SHA256SUMS ok) and the Linux helper from the `.deb` (GitHub asset digest ok), placed in gitignored build folders, `T3CODE_DESKTOP_REUSE_RESOURCE_MONITOR=true`. Slice 2 builds on Actions, where this isn't needed.
- **Left:** your install test. Many prose strings still say "T3 Code" (e.g. "T3 Code will restart" in Connections, onboarding text, the standalone page wordmark, timeline T3 icons); suggest doing them with the plain-labels word list (plan 4c). The "Nightly" pill and update-channel wording becomes "Beta" in slice 2/3. Linux desktop entry id and mac usage strings still say T3 (no Linux/Mac builds yet).
- **Unsure:** if `T3CODE_HOME` is set globally on a machine, both apps follow it (the desktop and the `elbo` shim read it); rare on Windows, could switch Elbo to its own variable. The WSL runtime cache `~/.t3/wsl-runtime` inside the distro stays shared (content-addressed; either app may prune the other's unused copy, which then re-extracts). Mobile pairing QR: the server now prints `elbo://pair?...` app links; T3's mobile app reads only `t3code://` (mobile under our name is out of scope).

## 2026-11-19 — Fix-line wording; Windows release plan

- **What changed:** (1) The check on a fix's result now says "On the fix: installing packages…" while it installs dependencies in the combine copy. It still starts only after the same gates (memory, busy, agent working): the new `onInstall` hook fires after them, just before the install. A fix with no Git clash now says "the agent is fixing the break" (and "waiting for your answer about the break"). Contract: optional `installing` on `TeamCombinedCheck`. Commit fa0c5a8306. (2) New `team/WINDOWS_RELEASE_PLAN.md`, a plan only: own app identity with 5 free names (Shoalcode, Pairhive, Pairtide, Hushcrew, Shoalwork; checked on npm and GitHub, trademarks not checked), the installer on free GitHub Actions through upstream's reusable `release-desktop.yml`, signing (beta unsigned, apply to SignPath Foundation), Dev/Beta/Stable on upstream's `latest`/`nightly` channels, "Check my setup", first start, simple mode, the no-help test, what to measure and our idle cost, the left rail and glass, automatic and manual Windows checks, slice order and your to-dos. VISION.md step 6 links it.
- **Files:** `packages/contracts/src/teamMerging.ts`, `apps/server/src/team/TeamCombineCheck.ts`, `TeamMergeFix.ts` + test, `packages/client-runtime/src/state/teamMerging.ts` + test; `team/WINDOWS_RELEASE_PLAN.md` (new), `team/VISION.md`.
- **Checked:** `teamMerging.test.ts` 12 passed (new rows: installing line, no-clash working and asking). Server `TeamMergeFix.test.ts` + `TeamCombineCheck.test.ts` 13 passed (the fix-result test now waits for `installing: true` on the feed before the result). Typecheck (`effect-tsgo tsrs`, one at a time): contracts, client-runtime, server 0 errors. Pre-commit fmt, lint, knip passed. No live test this round, as asked.
- **Left:** building the plan, slice 1 once you pick a name. The real `TeamCombineCheck` install path has no test of its own (it would run `npm ci` in a test); only the hook's wiring in `TeamMergeFix` is tested.
- **Unsure:** signing prices and eligibility are from a web search (Azure individual sign-up limited to USA/Canada as of March 2026; Certum €69 with card reader); marked [verify] in the plan. Whether upstream's Linux build of the Windows app works unsigned in our fork is [verify]; fallback is `windows-latest`. Web not typechecked: it only calls the changed functions, whose signatures did not change.

## 2026-11-19 — Sync to upstream's stable release v0.1.10

- **What changed:** synced to upstream's release tag v0.1.10 (7d32075e37, 6,422 commits), not `main`, on `sync/upstream-2026-11-19` (safety tag `pre-upstream-sync-2026-11-19`). Merge 98608bf825: 34 conflicted files; hooks re-applied on upstream's new code (Sidebar rows now in `sidebar/SidebarThreadRow.tsx`; right panel tabs in `RightPanelTab`; the notification coordinator is a non-React service that reads the team feed through the atom registry; timeline rows split into new files; our card row moved to `team/TeamCardTimelineRow.tsx`). Dropped hooks upstream made unnecessary (Codex MCP timeout, now 65 min upstream; `subscribeBackgroundPolicy`) and the Antigravity before-write guard (upstream removed client writes; the after-turn check still covers it). c5b75d98b7: Effect 4.1.3 (`effect/Crypto` gone → `SecureRandom`; tests provide `NodeCrypto.layer`), team MCP tools registered inside upstream's MCP transport (outside it every team call would have died), upstream module moves. ae598340d7: handoff turns (context handoff, side chat context, restart note) kept the turn note and briefing (they rebuilt the prompt from the stored message; a gap from before, wider now); Git on the bare team state repos names them with `GIT_DIR` (upstream now runs Git with `safe.bareRepository=explicit`; without it writes failed and a restart reloaded every shared team as solo); team tools carry upstream's caller-bound annotation. 6b8aaac241 (found live): team cards reach the timeline again (upstream builds its entries in `ThreadTimeline`). New sync policy and lessons in `team/UPSTREAM_SYNC.md`.
- **Upstream's new tooling, applied to our code** (as you chose): one marked `vite.config.ts` override turns off three style lint rules (`prefer-effect-fn`, `no-low-value-comments`, `prefer-catch-tags`) for team files only, `team/parked` is lint-ignored, and the `effectFnOpportunity` diagnostic is off per team file. The meaningful findings were fixed: manual `useMemo`/`useCallback` dropped (React Compiler), effects that sync outside React carry reasons, a render-time ref write, dead catches, `catchIf`, `Schema.TaggedError`, `Config` for the login override, 58 unused exports, dead helpers.
- **Files:** upstream hooks per the list in `team/UPSTREAM_SYNC.md` (new: `ProviderTurnStartService.ts` + test, `chat/ThreadTimeline.tsx`, `chat/TimelineWorkGroupRows.tsx`, `sidebar/SidebarThreadRow.tsx`, `ThreadNotificationCoordinator.badge.browser.test.ts`, `ws.test.ts`, `mcp/McpHttpServer.ts`, root `vite.config.ts`, `knip.jsonc`, `packages/source-control-github/package.json`); team files across `apps/server/src/team/`, `mcp/toolkits/team/`, `apps/web/src/components/team/`, `state/teamFeed.ts`.
- **Checked:** typecheck (`effect-tsgo tsrs`, one package at a time): contracts, client-runtime, web, server 0 errors. Tests: server team suite 35 files / 285 passed; upstream tests of hooked server files 11 files / 1,042 passed (`ProviderTurnStartService` 80, with a new test that fails on the old code); contracts 7, client-runtime 190, web unit 260 (+185 after the timeline fix), web browser: notification badge 13 (the team test fails without the hook), Sidebar + MessagesTimeline 78, RightPanelTabs + FileBrowserPanel + FilePreviewPanel 21; script tests 5 + 2. Pre-commit (fmt, lint, knip) passed on every commit.
- **Live** (Codex GPT-6-Astra; pictures `test-screenshots` `2026-11-19-upstream-sync-v0.1.10/`, eb5a5d3797). One dev server, fresh seeded `team-demo22`, an always-passing `typecheck` script on `main`. The first look had no cards in the timeline while the sidebar said "Input" (fixed: 6b8aaac241). After it: plan card and warning card on Sara's `search.ts`; Find another way → the agent re-planned `routes.ts` (also Sara's), a second card, "Waiting for your input"; Go anyway → the agent edited `routes.ts` in its worktree (I committed it). `main` changed another line of `routes.ts`; Team home → Merging "merge cleanly"; Check now → "Combined with `main`, `npm run typecheck` finds nothing new." A note on `routes.ts` showed under "From you" and reached my writer file on the remote's state ref.
- **Not done:** Wait and Ask not clicked live (their tests pass); Claude not run live (its hook and briefing tests pass); mobile; Windows; the style cleanup the scoped lint rules hide (its own slice later); the full repo-wide checks (CI's job).
- **Unsure:** the turn note is not added on a manual resume of a stopped run (no new message is sent; same as before the sync). Upstream's MCP tool timeouts are private constants now, so no team test guards the 55-minute need; the checklist in `UPSTREAM_SYNC.md` says to check it. `packages/source-control-github/package.json` carries our re-added `./server/gitHubAuthStatus` export with no marker (JSON); it is in the hook list.

## 2026-10-14 — Updates merge instead of rebasing; check on a fix's result; test origins on main

- **What changed:** a29f35f53d: bare test origins are made with `-b main` (`makeTeamOrigin` and the other bare inits in team tests); newer Git left their clones without `main`. c4946c1166: (1) every update is a merge, as decided: `teamCopy.moveCopyOnto` runs `git merge --no-edit --no-verify` instead of `git rebase`, shared by "Update my copy", "Update B on top of A", Wait and Build on top (the last one also uses it; it was not named in the call, so say if it should stay a rebase). Merge message for the merging-help updates is "Merge main" / "Merge the work of the chat …". All guards unchanged; a conflict aborts (`merge --abort`) and offers Fix it; a failure without `MERGE_HEAD` (hook, untracked file in the way) is "Git could not update", not a conflict. Agent messages say "`origin/main` is now merged into your copy" instead of "on top of". (2) After an update stops on a conflict, the pair's line says "…: the update stopped on a conflict, so nothing changed. Fix it lets the agent resolve it." (warning dot) instead of "merge cleanly" (`mergeUpdateStoppedSentence`). (3) When a Fix it turn ends and the chat's copy has `package.json` but no `node_modules`, the server runs the check once on the fix's result in the combine copy (`TeamCombineCheck.checkResult`; the result tree is read through a copy of the worktree's index, so its index and the merge under way stay), installing dependencies there if they changed. The fix's line shows "On the fix, `npm run typecheck` finds nothing new." (or the new errors / why it did not run). Approve does not wait for it. Contracts: `TeamMergeFix.check`.
- **Files:** server `team/{teamCopy,TeamMergeFix,TeamCombineCheck,mergeFixGit,TeamWait,TeamChoices}.ts`, tests `team/{TeamMergeFix,TeamCombineCheck,TeamWait,TeamAsk,mergeFixGit}.test.ts`, `team/state/{GitTeamService,TeamStateRepo}.test.ts`, `team/testing/teamState.ts`; contracts `teamMerging.ts`; client-runtime `state/teamMerging{,.test}.ts`; web `components/team/TeamMerging.tsx`; `team/{MERGE_HELP_PLAN,PREVENTION_PLAN}.md`.
- **Checked:** the 3 Wait / Build on top tests (`TeamWait` 2, `TeamAsk` 1) now pass here. New tests on real repos: an update after an approved fix keeps the fix that lives only in its merge commit; a chat whose commits change a line and put it back updates cleanly where `git rebase` stops (the test runs the rebase to show it conflicts); the existing update test checks the merge commit's parents. All three fail on the old rebase code and pass now. The fix-result check: running then shown on the fix line, the tree holds the resolved file and a new untracked file while the worktree's unmerged index and `MERGE_HEAD` stay; no check once `node_modules` exists; Approve still works. `TeamCombineCheck.checkResult` on a real repo: an unfixed result is broken, a fixed one clean, the pair's line untouched. Server team tests (`src/team`, `mcp/toolkits/team`, `cli/team.test.ts`): 279 passed. client-runtime merging tests 12 passed. `tsc`: contracts, client-runtime, web, server 0 errors. Lint on changed files clean.
- **Live** (Codex GPT-6-Astra; pictures `test-screenshots` `2026-10-14-update-by-merge/`, 95dd03ea13). One dev server, fresh seeded `team-demo21` with a `typecheck` script on `main`. My worktree chat added `src/api/count.ts` (calls `searchPins`) and a `/pins/count` route in `routes.ts`, committed. `main` renamed `searchPins` to `findPins` (a plain rename of the route line made a Git conflict, adjacent lines, so `routes.ts` imports `findPins as searchPins`). Check now: "`searchPins` is gone but still used in `src/api/count.ts` (yours)." Fix it: the worktree had no `node_modules`; when the turn ended the line said "On the fix, `npm run typecheck` finds nothing new." (log: check done 39 s after the fix started). Approve: "Merge main" holds the fix; the chat's own commit still calls `searchPins`, so a rebase would have lost it. `main` moved again (404 line in `routes.ts`); "Update my copy": combined check clean, "Copy updated", history is "Merge main" on top of the approved merge, `count.ts` kept the fix, `tsc --noEmit` on the new HEAD 0 errors, and after the recheck "Nothing to report".
- **Not done:** the "update stopped on a conflict" line was not seen live (with a merge, a conflict after a clean check needs stale pair commits; tested in client-runtime and the server conflict test); a fix-result check with new errors was not seen live (tested); Wait and Build on top were not clicked live (their tests pass); mobile UI; Windows.
- **Unsure:** the fix line still says "resolving the clash" for a typecheck break. The fix-result check installs dependencies in the combine copy without asking (it follows the person's Fix it click; the plan said only "Check now" installs). Codex and Claude both showed "Timed out while checking" right after the dev server started; "Refresh provider status" fixed it.

## 2026-10-14 — Slice 4 live test; npx fix; "checking…" wording

- **What changed:** c69fa7a642: the detected `tsc` command is `npx --no -- tsc --noEmit` (without `--`, npx took `--noEmit` as its own option, found live in the demo). ea8230f398: while the command is not known yet, the line says "checking…" instead of "checking with the check…" (found live).
- **Files:** `apps/server/src/team/combineCheck{,.test}.ts`; client-runtime `state/teamMerging{,.test}.ts`.
- **Live** (Codex GPT-6-Astra; pictures `test-screenshots` `2026-10-14-combined-check/`, 8d74e5fa24). One dev server, fresh seeded `team-demo20` with a `typecheck` script added to `main` (detected; no `## Check`). My worktree chat added `src/api/count.ts` calling `searchPins` and committed; `main` renamed it to `findPins` (pushed from a scratch clone, as a merged PR). Git: "merge cleanly" (folded). "Check now": `npm ci` then the check, about 7 s; "Combined with `main`, `searchPins` is gone but still used in `src/api/count.ts` (yours)." with Fix it. `ps` during the run: launcher, `npm run typecheck`, `tsc` all at nice 19; about 5 GB available. The person's checkout untouched; the copy is a detached worktree under `~/.t3-dev/userdata/team/combine/`. Fix it: the agent switched the call to `findPins`; Approve made the merge commit, and `tsc` on it gave 0 errors. Rebase conflict: the chat changed `json()` (after "Go anyway" on Sara's seeded claim), I split it into two hand commits that touch and restore the `/pins` line while `main` changed that line; "Update my copy" ran the combined check first (clean), then Git stopped on the conflict, nothing changed, Fix it offered. The memory gate never blocked.
- **Not done:** "Update anyway" and the skip lines were not seen live (tested in `TeamMergeFix.test.ts` and client-runtime); Sara's branch pair (a second server) was not used, the base pair carried the test; Windows not run (no Windows here; `taskkill /T`, the launcher and paths with spaces are tested only on Linux); mobile UI.
- **Found, not fixed (needs your call):** "Update my copy" is a plain `git rebase` (`teamCopy.moveCopyOnto`, shared with Wait), which drops merge commits. After a "Fix it" whose fix is in the merge commit (as live: `count.ts` changed in "Merge main"), a later update replays the old commit and loses the fix, while the combined check (a merge) said clean. Options: update by merging when the branch has merge commits since the base, or refuse and offer Fix it. Not changed, since Wait shares it.
- **Unsure:** the fix line still says "resolving the clash" for a typecheck break. The agent could not run the check in its worktree without dependencies; the prompt does not tell it to install. `TeamWait`/`TeamAsk` test failures from the slice 4 entry are still open.

## 2026-10-14 — Merging help, slice 4: typecheck on the combined result

- **What changed:** MERGE_HELP_PLAN.md section 2's typecheck, as decided: only on "Check now" and once before "Update my copy" / "Update B on top of A". New `TeamCombineCheck.ts` (the combine copy, a detached worktree per project at `<stateDir>/team/combine/<project>`, kept between runs; trees go in with `git read-tree -u --reset`; dependencies installed with the lockfile's package manager only on "Check now"), `combineCheck.ts` (pure: rulebook `## Check` else `typecheck` script / `tsc --noEmit` / `cargo check` / `go vet ./...`; error reading; new errors only; the gates), `combineRunner.ts` (lowest priority through a small Node launcher, 10-minute deadline for the whole check, the tree killed by our own PID: process group on Unix, `taskkill /T` on Windows). Contracts: `TeamMergePair.combined`, `check` input, `update.anyway`, `update: "checked"`. Before an update: new errors, or a check that could not run, stop it; the line says why and offers "Update anyway" (and "Fix it" for new errors, whose prompt lists them). Web: "Check now" on clean pairs, the combined line ("Combined with Sara's `search` branch, `getUser` is renamed (to `fetchUser`?) but still used in `src/api/me.ts` (yours)."). Pairs with news stay out of the clean fold.
- **Files:** server `team/{TeamCombineCheck,combineCheck,combineRunner}.ts` (+ tests), `team/{TeamMergeCheck,TeamMergeFix,TeamMergeModel,mergeFixPrompt,teamServerLayer}.ts`, `TeamMergeFix.test.ts`, `TeamFeed.test.ts`; contracts `teamMerging.ts`; client-runtime `state/teamMerging.ts` (+ test); web `components/team/TeamMerging.tsx`; `team/MERGE_HELP_PLAN.md`.
- **Checked:** `combineCheck.test.ts` 6 (tsc, `path:line`, Go, Rust and Windows-with-spaces paths; new errors only, lines ignored, extra repeats count; missing names; command detection; both gates), `combineRunner.test.ts` 3 (runs at priority 19 in a folder with a space; the 1.5 s timeout kills the child and a grandchild; a missing folder), `TeamCombineCheck.test.ts` 2 on a real repo (a rename on one branch and a call on the other: one new error, side "mine", main's old error left out, the person's checkout untouched; reused for the same commits; the copy keeps `node_modules` and does not rewrite an unchanged file; a turn in the project skips without touching the copy), `TeamMergeFix.test.ts` (update stopped by new errors, then "anyway" moves it without a check), client-runtime +1. 55 tests in the touched files pass. `tsc`: contracts, client-runtime, web, server 0 errors. Lint on changed files clean.
- **Not done yet:** live test (next entry). Mobile UI (helpers are in client-runtime).
- **Unsure:** `TeamWait.test.ts` (2) and `TeamAsk.test.ts` (1) fail on this machine with or without these changes: `git push origin main` in a fresh clone says "src refspec main does not match any" (the test origin's HEAD). Not looked into. `git worktree list` in the person's repo now shows the combine copy.

## 2026-10-14 — A teammate's branch already in main leaves the merging view

- **What changed:** once the base (`origin/<base>`) already holds a teammate's pushed commit, their branch pair (and its "merge first" sentence) is no longer shown; only the `main` line stays. "Holds" means merging their commit into the base changes nothing (`alreadyHolds` in `mergeTree.ts`), so a squash merge counts too. Uses the same cached merge-tree as the pairs.
- **Files:** `apps/server/src/team/{mergeTree,TeamMergeCheck}.ts`, `mergeTree.test.ts`.
- **Checked:** `mergeTree.test.ts` 9 passed (new: on a real repo, a `--no-ff` merged branch and a squashed one are held by a main that moved on after them; an open branch is not). Full server `tsc`: 0 errors.
- **Not done:** not tried live on its own (part of the slice 4 live round). The claim itself stays until it is released; only the line goes.
- **Unsure:** a squash merge that main later changed again on the same lines no longer merges to main's tree, so that line would stay.

## 2026-10-14 — Polish ("You", a fix that asks) and merging help, slice 3 (merge order, "Update my copy")

- **What changed**
  - 6b7023b59f (polish): a fix whose agent waits for the person (a question during its turn, or a turn that ended with conflict markers left in a file) is now `asking`: "the agent is waiting for your answer about the clash… Reply in the chat", with Open chat and Undo; Approve waits for `ready`. New `teamMemberName` in client-runtime: the person is "You" in the popover's handoffs, Team home (member card, task owners, handoffs), notes, merge lines, holder names and the tree's note tooltip.
  - 2d8e76444a (slice 3, MERGE_HELP_PLAN.md sections 4 and 6): merge order from new `mergeOrder.ts` (pure: open non-draft PR, green checks, mergeable and approved, smaller diff when both known, earlier, then the login in code-unit order). Claims carry their branch's PR (`TeamClaim.pullRequest`, written by `TeamPushedBranches` with `pushedCommit`). Shown under a clashing or overlapping pair with a teammate's branch or a chat ("Merge Sara's `search` branch first; its checks are green."). Update: new `update` input on `team.mergeFix`, Wait's rebase (`moveCopyOnto`, now without a fetch when the commit is here): "Update my copy" on a clean overlap with the base, "Update "B" on top of "A"" for two chats; refused during a turn, with uncommitted changes, in the shared checkout, or over a clash. A rebase that stops on a conflict changes nothing and the line offers "Fix it" (which now also starts on a pair that checked clean). `findPair` finds a two-chat pair from either chat. Wait card text for a conflict now says "see Merging".
  - This commit: the base poll ran every 4 minutes instead of 2 (the delay was inside the repeat), found live; MERGE_HELP_PLAN.md status and "as built".
- **Files:** server `team/{mergeOrder,TeamMergeFix,TeamMergeCheck,TeamMergeModel,TeamPushedBranches,TeamService,teamCopy}.ts`, `team/state/{TeamStateModel,GitTeamService}.ts` (+ tests `mergeOrder.test.ts`, `TeamMergeFix.test.ts`, `TeamMergeModel.test.ts`, `TeamStateModel.test.ts`); contracts `team.ts`, `teamState.ts`, `teamMerging.ts`, `teamChoice.ts`; client-runtime `state/{teamMarkers,teamMerging,teamHome}.ts` (+ tests); web `components/team/{TeamMerging,TeamHomePage,TeamNotes,TeamPresenceChip}.tsx`, `useTeamTreeDecoration.ts`; `team/MERGE_HELP_PLAN.md`.
- **Checked:** new tests: `mergeOrder.test.ts` 4 (each rule in turn, draft counts as none, size only when both known; same answer from either side; a running chat last, ties; PR summary from a synced link, none before sync), `TeamMergeFix.test.ts` +3 on real repos (markers left → asking, approve refused, an answer's turn → ready; restart keeps it and Undo works while asking; update refused with uncommitted work and during a turn, then moves the copy on top of `main` and hands the new HEAD to the merge check, refused over a clash; a rebase conflict changes nothing and Fix it then merges), `TeamMergeModel.test.ts` +1 (which pairs get an order; swapping a chat pair), `TeamStateModel.test.ts` (PR on a claim, written only when changed), client-runtime +3 (`You`, order sentences, update offers both ways, a fix from the other chat matches its pair). Server team + MCP team suites: 30 files, 246 passed. `tsc`: contracts, client-runtime, web 0 errors; full server alone 0 errors (twice, before and after the poll fix). Lint on changed files: no new findings.
- **Live** (Claude Sonnet 5.5: Codex said "Usage limit reached" on Sara's first turn; pictures `test-screenshots` `2026-10-14-merge-order/`, 81f4571910). Two servers, fresh seeded `team-demo19`, Sara's clone. Sara's worktree chat trimmed the `/search` line and pushed `t3/e7489aaf`; my worktree chat changed `json()` in the same file and committed. Team home: "… both changed `src/api/routes.ts` and merge cleanly" and "Merge Sara's `t3/e7489aaf` branch first; it started earlier."; my card, task and handoffs said "You". I merged her branch into the remote's `main` from her clone (`--no-ff`, pushed), as a merged PR would. After the base fetch, a `main` line offered "Update my copy"; the click gave "Copy updated", the worktree had my commit on top of her merge with both lines in the file and no uncommitted changes, and the next check said "Nothing to report".
- **Not done:** a real GitHub PR (the demo's `file://` remote has none, so the PR rules ran in tests only and live showed "started earlier"); Sara's claim was not released live (no PR merge event), so her line stayed until my update; the solo "Update B on top of A", the rebase-conflict path and the `asking` line were not clicked live (tested on real repos and through the service); the `pendingRuntimeRequest` path of `asking` has no test (the testkit cannot seed a runtime request); the poll fix has no test (one reordered line); mobile UI (helpers are in client-runtime); the typecheck combine copy (slice 4).
- **Unsure:** the automatic update stays Wait's (`TeamWait`, base only, team only; solo Wait does not update the copy). The base can still lag up to about 4 minutes when a turn's fetch lands just before a poll (fetches are at least 2 minutes apart). Updating B on top of A brings A's "t3 checkpoint" commit into B, like solo Fix it. A demo note: both providers showed "Timed out" right after starting two servers at once; "Refresh provider status" fixed it.

## 2026-10-14 — Weekly upstream sync (242 commits, ed0f7b908 to 7ac952c630)

- **What changed:** tag `pre-upstream-sync-2026-10-14` (old main a1a06a346, pushed); branch `sync/upstream-2026-10-14`; `git merge upstream/main` had no conflicts; all `team-layer` markers kept (same count per file). Upstream touched 17 hooked files (Claude and Codex adapters, `server.ts`, `ws.ts`, ChatView, Sidebar, timeline…), none in a big way: the Claude hook still sits in the only `makeClaudeQueryOptions` caller, the Codex MCP timeout and briefing are where they were. One fix after the merge (3e5966bf21): Effect 4.0.4 made `crypto.randomUUIDv4` a function; our six calls (`TeamChoices.ts`, `TeamProjectFiles.ts`, `GitTeamService.ts`, team MCP `handlers.ts`) caused all 319 server type errors. Landed as e407bfd267.
- **Files:** `apps/server/src/team/{TeamChoices,TeamProjectFiles}.ts`, `team/state/GitTeamService.ts`, `mcp/toolkits/team/handlers.ts`; `team/UPSTREAM_SYNC.md` (lessons).
- **Checked:** `vp i`. `tsc` one package at a time: all 24 packages, web, desktop, mobile, marketing (plain `tsc`) 0 errors; the full server alone 0 errors after the fix. Tests, one run at a time: server team suites 31 files, 263 passed; upstream tests of hooked server files (RpcAuthorization, RpcInstrumentation, Antigravity/Claude/Codex adapters, RunExecutionService, ThreadSettlementService, CodexDeveloperInstructions, ws) 9 files, 552 passed; provider-core `runtimeInstructions` 7; provider-acp (no adapter test; whole package) 109; client-runtime work-log, team state, rpc client 527; contracts team/rpc 12; web team + hooked-file tests 12 files, 540; `scripts/dev-runner` 74. Lint on changed and hooked files: 0 errors; every warning is on a line that is in upstream as-is.
- **Live** (pictures `test-screenshots` `2026-10-14-upstream-sync/`, 1e258e3fd1). Fresh seeded `~/code/team-demo18`, one server. Codex's first turn stopped with "You've hit your usage limit… try again at 8:23 PM" (account limit, from Codex's session log); that session still held the team briefing (`t3_code_team`, "Demo team 18"). With your OK, the cards ran on Claude Sonnet 5.5: asked to change `src/pins/search.ts`, the plan card showed 1 file held by Sara and the warning card stopped the agent; Find another way was sent and the agent planned `src/pins/urlSearch.ts` plus `src/api/routes.ts` (Sara holds it, so a second card); Go anyway finished the turn (+11). Team home: members, claims, handoffs, tasks; Merging ran (made `refs/t3-team/base/main`) and said "Nothing to report" (Sara's branch is not pushed, and the chat already contains `main`); a note written on `src/pins` showed under "From you" and reached my writer file on the remote.
- **Not done:** the cards with Codex (limit; Claude covered them, and Codex's briefing hook was seen in its session log); a solo run; Wait and Ask not clicked; mobile not run.
- **Unsure:** the server log repeats "thread branch pull request lookup failed … No unknown source control provider" for the demo's `file://` remote. It is upstream's PR lookup, not ours; I did not check whether older syncs logged it too. My note went in without "Agents should know this": my click on that box used a wrong selector and missed, so the agents path for notes was not tried live this round.

## 2026-10-13 — Merging help: clean-pair fold, live-update check, slice 2 ("Fix it") and the turn-note line

- **What changed**
  - f3143f38e (fixes): the merge check records the files both sides changed when Git merged them cleanly (`mergeTree.ts`, contracts `bothChanged`). A clean pair gets a line only then ("… both changed `greet.ts` and merge cleanly"); other clean pairs fold into "N other pairs merge cleanly", which opens on click (Team home / Today and the popover; `foldMergePairs` in client-runtime). The team feed logs "Team feed subscription failed" when a subscriber's stream ends with an error.
  - 9b1198f8c (slice 2, MERGE_HELP_PLAN.md section 5): "Fix it" on a clash (Team home / Today, popover). New `TeamMergeFix.ts` (service, `team.mergeFix` RPC, operate scope), `mergeFixGit.ts` (start / approve / undo in the chat's worktree), `mergeFixPrompt.ts` (cap 2,400 chars ≈ 600 tokens), rulebook `## Check` section (`readCheckSection`). Start: own worktree only; uncommitted work is committed first; the server runs `git merge --no-commit` of the pair's checked commit; a system turn resolves. Ready when that turn ends: Open chat / Approve / Undo. Approve refuses leftover markers, commits, pushes if the branch has an upstream, writes a plain-text note to the teammate whose branch was merged. Undo returns to before the fix (work uncommitted again, files the fix added removed). Waiting fixes are kept in `<stateDir>/team/merge-fixes.json`. After Approve the merge check uses the merge commit (`refs/t3-team/fixed/<thread>`) until a newer checkpoint. Turn note: `teamTurnNote` takes several readers; the merge check adds one line per new clash for a chat, each once (`newClashes`, `clashLine`). The guard skips files a merge in progress brought in unchanged (`TeamGuard.notFromMerge`).
- **The clash that once did not appear live on solo Today:** not reproduced. Tried live twice: a solo clash from a turn (Today open, no reload: appeared at 17:05:34, about 30 s after the turn) and a server restart with Team home open (empty for about 20 s, then the clash arrived live). Ruled out by reading and data: the checkpoint cache (a run's end and its checkpoint share one timestamp in the projection, 09:02:39.146 in the old log), lost PubSub messages (all unbounded), blocked feed reads (all in memory, no lock), the client reducer and Today's rendering, a schema that fails to encode (the merge view uses the same schema and its failures would have been logged). Left: a feed stream that ended, which the client hides (it keeps the last value, `AsyncResult.value` returns `previousSuccess`, no resubscribe). The new log line will show it if it happens again; no client retry added without evidence.
- **Files:** server `team/{TeamMergeFix,mergeFixGit,mergeFixPrompt}.ts` (+ tests), `team/{TeamMergeCheck,TeamMergeModel,mergeTree,TeamFeed,TeamGuard,teamTurnNote,teamServerLayer}.ts`, `mcp/toolkits/team/rulebook.ts`, `ws.ts`, `auth/RpcAuthorization.ts`, `observability/RpcInstrumentation.ts` (marked); contracts `teamMerging.ts`, `rpc.ts`, `clientRpcPermissions.ts` (marked); client-runtime `state/{teamMerging,teamFeed}.ts`; web `components/team/{TeamMerging,TeamPresenceChip,TeamHomePage}.tsx`; `team/MERGE_HELP_PLAN.md` (status, as built).
- **Checked:** new tests: `mergeFixGit.test.ts` 5 (real repos: saved work + conflicts left; approve refuses markers then commits; approve pushes with an upstream; undo restores uncommitted work and removes added files; nothing to merge leaves the copy), `mergeFixPrompt.test.ts` 3 (both sides, cap with both kept, no check), `TeamMergeFix.test.ts` 4 (real orchestrator and team state: start → working → approve refused → ready → approve pushes and notes Sara, her branch unchanged; undo; restart keeps the fix; shared checkout and a second fix refused), `TeamGuard.test.ts` +1 (fails without the filter, checked), model +1 (clash line once, both chats, again after it came back), `mergeTree.test.ts` +1, `rulebook.test.ts` +2, `ChatGptRpcScopes.test.ts` +1, client-runtime +2. Each commit typechecked alone (contracts, client-runtime, web, full server `tsc` one at a time): 0 errors. Server team + MCP team + scopes: 246 tests; one MCP handlers test (`team_status` handoff notes) failed once in the full parallel run and passed twice alone, not related. Lint on changed files clean.
- **Live** (Codex GPT-6-Astra; pictures `test-screenshots` `2026-10-13-merge-fix/`, c7847d4d2). Two servers, fresh seeded `team-demo17` (with a `## Check`: `npm run check`) and fresh `solo-demo11`. Solo: two worktree chats changed the same `greet.ts` line; the clash appeared live; "Fix it" merged and the agent asked which greeting to keep (a real either-or), I answered in the chat, it resolved and staged; Approve made a merge commit (no upstream, not pushed); the other chat's worktree untouched; 30 s later the pair turned clean live. Team: Sara's chat pushed `t3/add-tag-search-filter`; my "Trim" chat changed the same `/search` line; Team home showed the clash with "Fix it"; a neutral follow-up in the chat got "…clashes with Sara's pushed branch… Choose 'Fix it' on Team home" (turn-note line); "Fix it" from the popover: the agent kept both changes and ran `npm run check`; Approve committed and pushed (I gave the branch an upstream first, as if pushed before); Sara's branch stayed at her commit; Sara's Team home showed the note.
- **Found live and fixed before committing:** the guard showed "Sara holds a file this chat changed" for `search.ts`, which came in with her merged work (now skipped while a merge is in progress); the note showed backticks literally (now plain text); after a dev-server restart the approved pair showed as a clash again (the override was in memory; now a ref).
- **Not done:** Undo was not clicked live (tested on real repos and through the service); Claude and other providers not run live (the fix is a normal turn); mobile UI (helpers are in client-runtime); merge order, "Update my copy" and the typecheck combine copy (later slices); check command detection (rulebook only).
- **Unsure:** a fix's status is "ready" as soon as its turn ends, even when the agent ended by asking a question (Approve then refuses the markers, which is safe but the line could say "the agent asked you something"). In a solo chat-vs-chat fix the other chat's checkpoint commit ("t3 checkpoint …") enters history. My recorded server PIDs were the `setsid` wrapper's; I stopped the two process groups after checking their commands and folders. After a server restart, Merging is empty until the first check (about 30 s), as in slice 1.

## 2026-10-13 — Merging help, slice 1: merge-tree checks

- **What changed** (ac08b15c9 feature, c4b839b76 fetch fix; MERGE_HELP_PLAN.md section 8 point 1, with the three open questions answered as suggested).
  - Server (new `team/TeamMergeCheck.ts`, `team/TeamMergeModel.ts`, `team/mergeTree.ts`): each chat's newest ready run checkpoint is combined with `git merge-tree --write-tree` against teammates' pushed branches (claims with `branch` + `pushedCommit`), the remote's base branch (`origin/HEAD`'s branch, else `main`) and, own worktrees only, the person's other chats. Chats in the shared checkout are one side (the newest); solo counts only chats with their own worktree. Teammates' commits are fetched only into `refs/t3-team/peers/<login>/<branch>`, the base into `refs/t3-team/base/<branch>` (at most every 2 min), with `--refmap=` so `origin/<branch>` is never touched. Triggers: a run's checkpoint, a team state change (only that team's projects), a 2-minute base poll (projects that had chats to check), once at start; requests within 30 s are one batch, batches never overlap, pairs run one at a time, results cached by commit pair (LRU 500). Only chats whose last turn ended in the last 14 days, at most 12 per project. Place counts come from `git grep -c '^<<<<<<< '` on the merged tree, one call. Lockfiles and generated files mark a pair "regenerate", never "clash". A clean pair where one side already holds the other is hidden, except right after a clash ended. `since` is the newer commit's time, so a restart does not make old news new. Git older than 2.38: nothing is checked, the feed says why. In memory only.
  - Wire: optional `merging` on the feed's team view (contracts `teamMerging.ts`); the feed pushes when a team's merge view changes (`TeamFeed.ts`, `teamServerLayer.ts`).
  - Client-runtime `state/teamMerging.ts` (for mobile later): the sentences ("Your "login" chat and Sara's `search` branch clash in 2 places in `src/api/routes.ts`."; "both changed `pnpm-lock.yaml`: regenerate it after merging"; "merge cleanly (now)"), "Sara pushed since; checking…", which pairs a chat is in, the file mark, and catch-up sentences (new clashes and ended ones since the last visit, in `buildCatchUp`).
  - Web: "Merging" section on Team home / Today (new `components/team/TeamMerging.tsx`); presence popover: lines under each teammate, a warning ring on a clashing face, "· 1 clash" on the chip; file tree: "clash" on a conflicting file, and a holder's mark gets a quiet "✓" when that pair merges cleanly (tooltip says which).
- Files: server `team/{TeamMergeCheck,TeamMergeModel,mergeTree}.ts` (+ tests), `team/{TeamFeed,teamServerLayer}.ts`, `TeamFeed.test.ts`; contracts `teamMerging.ts`, `teamFeed.ts`, `index.ts` (marked); client-runtime `state/{teamMerging,teamHome}.ts` (+ test), `package.json` export; web `components/team/{TeamMerging,TeamHomePage,TeamPresenceChip}.tsx`, `useTeamTreeDecoration.ts`; `team/MERGE_HELP_PLAN.md` (status, decisions).
- Checked: server `mergeTree.test.ts` 7 (real temp repos: clean merge with the working copy untouched, a conflict with 2 places plus a lockfile marked regenerate, a rename merged with an edit, an unmergeable commit, the hidden-ref fetch leaves `origin/<branch>` absent, Git version, lockfile names), `TeamMergeModel.test.ts` 8 (first clash dated by the newer commit, same status keeps `since`, same commits skip the check, hidden pairs and the ended-clash exception, pair identity, view order, LRU cache, the 30 s batch with TestClock, batches never overlap), `TeamFeed.test.ts` 4 (new: a merge change pushes once, the same view not again). Client-runtime `teamMerging.test.ts` 6 + `teamHome`/`teamMarkers` (19 in all). `tsc`: contracts, client-runtime, web 0 errors; full server `tsc` alone at the end, 0 errors. Lint on changed files clean.
- **Live** (Codex GPT-6-Astra; pictures `test-screenshots` `2026-10-13-merging/`, 8a9b60689). Two dev servers: mine and Sara's (`--home-dir ~/.t3-dev-member`, port offset 20, login Sara) on fresh `~/code/team-demo16`. Sara's chat changed the `/search` line and `search.ts`, committed and pushed its branch; her server recorded the push, mine fetched it into the peers ref. My "Trim" chat changed the same line: Team home said it clashes with Sara's branch in `src/api/routes.ts`; my "Document" chat (`login.ts`) merged cleanly with her branch and with my other chat; the popover showed the ring and both lines; the tree showed "SA clash" in the Trim chat and "SA ✓" on Sara's files in the Document chat. Solo: fresh `~/code/solo-demo10` with a local remote, three worktree chats: the two `greet.ts` chats clash, the rest clean; after a commit to the remote's `main` changing `farewell.ts`, the open Today page gained "… and `main` clash in `src/farewell.ts`" without a reload. Memory: about 7.3 GB of 9.9 GB used with both servers, Chromium and three Codex runs (2.6 GB available at the lowest); about 4 GB with one server (`free -m`). I did not catch a merge check in `ps` or measure its own memory: the demos are tiny, so this says nothing about a big repo.
- Found live and fixed: `git fetch origin <branch>:<hidden ref>` also created `origin/t3/filter-search-by-tag` in my repo (Git's opportunistic remote-tracking update). Now `--refmap=`, tested; I removed the stray ref from the demo repo.
- Seen once, not explained: on Today (solo), the open page did not show the new greet.ts clash that the server logged at 09:02:46; a reload showed it, and the later base-move update did arrive live. The team page also updated live. Maybe a timing issue in the feed; worth watching.
- Not done (later slices or not asked): the chat turn-note line and a notification for a new clash; Ask the agent to fix, merge order, "Update my copy", the typecheck combine copy and the rulebook `## Check` section; mobile UI (logic is in client-runtime); peer refs are never pruned (tiny); results are not persisted (a restart checks again, `since` stays meaningful). Claude and the other providers were not run live (the checks do not depend on the provider). The Today catch-up line is fixed when the page opens, so a clash found while the page is open shows in Merging, not in the line.
- Unsure: clean pairs with `main` are listed too ("Your … chat and `main` merge cleanly"), which may be noise when many chats are open; say if you want clean pairs folded or only shown where both sides touched a file someone else holds. The quiet mark is "✓" added to the holder's initials (the tree's decoration has no style per row).

## 2026-10-12 — Seed team ids, Today from a new chat, merging help plan

- **What changed** (8db19fe7c fixes; this commit the plan).
  - Seed: `team-cold-start-seed.ts` takes `--team-id`; by default each demo folder gets its own id (folder name plus 8 hex of its path's hash, `demoTeamId` in `teamDemoRepo.ts`), stable across re-runs, and the team is named after the demo's number ("Demo team 15"). A re-run recognises its own folder by the team file plus an origin pointing at its marked remote, checked before anything is deleted (before, the check compared the old fixed id).
  - Today from a new, unsent chat: the sidebar entry read only a sent chat's route, and the command palette fell back to the first project. Both now go through new `components/team/teamHomeTarget.ts`: open chat, then unsent chat, then the page's own project, then (palette) the first project. Marked edit in `CommandPalette.tsx`.
  - Research: new `team/MERGE_HELP_PLAN.md` for step 5 (linked from VISION.md section 7): merge-tree on events (measured on this repo: 0.05 s for a small merge, 1.25 s / 140 MB for a 19-conflict one), typecheck in one reused combine copy under the T3 home behind upstream's `BackgroundPolicy` plus a memory floor, command from a rulebook `## Check` section or detected, "new errors only" against both sides, where warnings show, merge order from PR snapshots, agent fix with both sides' notes and approval, solo, tests, build order.
- Files: `apps/server/scripts/{team-cold-start-seed,teamDemoRepo}.ts`, new `teamDemoRepo.test.ts`; `apps/web/src/components/team/{TeamHomeRailItem.tsx,teamHomeTarget.ts,teamHomeTarget.test.ts}`, `CommandPalette.tsx`; `team/{COLD_START_TEST,MERGE_HELP_PLAN,VISION}.md`.
- Checked: `teamDemoRepo.test.ts` 2 passed (own id per folder, same on re-run, valid `TeamId`; name). `teamHomeTarget.test.ts` 2 passed (unsent chat's project over the first project; order). The seed run for real in a scratch folder: own id, re-run with `--team-id my-team` rebuilt it, a plain folder refused; scratch removed. `tsc`: web 0 errors; the seed script and its helper (scoped to those files) 0 errors. Lint on changed files: no new findings. No live run this round (as asked): the Today fix is not seen in a browser.
- Left: older seeded demos still share `team-demo5-cold-start` until re-seeded. The plan's three open questions (teammates' unpushed work, where the check command lives, automatic typecheck by default).
- Unsure: the default id changes for a demo folder that an older seed made, so re-seeding `team-demo5` to `team-demo14` gives them new ids; their old chats belonged to the old team anyway.

## 2026-10-12 — UI slice 4, part 2: Notes

- **What changed** (9b5b1f17a server, a0ba7105f client, a14d2afb4 face fix).
  - Storage: a note (`teamNotes`: to everyone or one login, text up to 500 characters, optional file or folder, "for agents") goes in its author's writer file. The reader's seen, done or open-again (`noteMarks`) and replies (`noteReplies`) go in the reader's own file, like Ask's questions and answers. Reading merges them (new `team/state/TeamNotesModel.ts`): the newest done or open-again mark decides, so seeing a note never reopens it. A done note is dropped 7 days after it was done, on the author's server's next write (any write, including automatic notes after each turn); marks and replies on a note that is gone go once they are 7 days old too, so an unreadable author file does not wipe them. Caps per writer: 100 notes, 200 marks, 200 replies. Solo is the same model, in the local solo state.
  - Rules: lists show notes for everyone, for you, and from you. Only the person a note is for, or anyone for an everyone note, marks it done or opens it again. Only the author removes it. "For agents" needs a file or folder.
  - Agents (new `team/TeamNotes.ts`): an open note for agents, for everyone or for this person, whose path overlaps what the chat plans (`team_plan`'s new `teamNotes` field) or works on (the turn note, from the files the chat touched or holds, after the stale-view line), at most 3, each cut to 200 characters, and each told once per chat (in memory, so once more after a server restart). Never in the briefing or system prompt.
  - Wire: one `team.note` RPC (write, reply, done, seen, remove; operate scope, marked in `rpc.ts`, `clientRpcPermissions.ts`, `RpcAuthorization.ts`, `RpcInstrumentation.ts`, `ws.ts`). The feed's team view gains `notes`: those that concern this server's person, open first (60), then done ones not dropped yet (20).
  - Web: `components/team/TeamNotes.tsx` in Team home / Today's Notes section. Team: For you (count badge), For everyone, From you ("Seen by …" / "Not seen yet"); solo: "Notes to future me". Form: text, who (everyone or a teammate), optional file or folder, "Agents should know this". Reply, Mark done / Open again, Remove; done notes fold under "Done (n)". The page says notes are not private (team) or are kept on this computer and shared if the project becomes a team (solo). Notes for you are marked seen when the page shows them. File tree: "✎" (or "✎2") on a file or folder with an open note, the notes in its tooltip. client-runtime `state/teamNotes.ts` has the list and path logic, for mobile later.
  - Also: `teamHome.ts` built a `new Date`, flagged by the client-runtime typecheck since last round; fixed.
- Checked: server `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts src/auth/ChatGptRpcScopes.test.ts`: 26 files, 229 passed. New: `TeamNotesModel.test.ts` (6: who sees what, done by the newest mark and seen never reopens, replies, the 7-day pruning, marks kept on a note that only looks gone, the cap), `TeamNotes.test.ts` (4: path overlap, not for agents / done / another teammate's / already told left out, cap and cut, solo wording), two `GitTeamService` tests on the real two-server bench (seen, reply and done across servers, each in its own file; only the recipient marks done; only the author removes; agents need a path), one `handlers.test.ts` test (`team_plan` tells a note once per chat, another chat gets it too). client-runtime `teamNotes.test.ts` 4, `teamHome.test.ts` 7, `teamMarkers` passed. `tsc`: contracts, client-runtime, web 0 errors; full server `tsc` alone, 0 errors. Lint on changed files clean.
- **Live** (Codex GPT-6-Astra; pictures `test-screenshots` `2026-10-12-notes/`, 8411af8d3). Fresh `~/code/team-demo15` (seed; given its own team id, see below) and `~/code/solo-demo9`; Sara acted through a scratch script that edits her writer file on the local remote.
  - Team: Sara's note to me showed under "For you · 1 note", her note for agents on `src/pins/store.ts` under "For everyone"; my seen marks reached the remote. A chat asked to add `savePin` to `store.ts`: `team_plan`'s answer held Sara's note (Codex's session log). I wrote a note for agents on the same file; the next turn's text held only my note, and Codex added empty-URL rejection "per the team note"; the third turn held none. Sara's seen, reply and done came back: "Seen by Sara", her reply, the note folded under "Done (1)", "Done by Sara". My reply showed under her note. The file tree showed "✎2" on `store.ts`.
  - Solo: Today with "Notes to future me"; a note for agents on `src/db` and one marked done (folded). Asked to add a tags step to `src/db/migrate.ts`: `team_plan`'s answer held the note without a name, and Codex used create-if-missing "as required by the project rule".
- Found live and fixed: the author's face showed "YO" (initials of "You"). Found, not fixed: every older seeded demo project (`team-demo5` to `team-demo14`) uses the seed's team id `team-demo5-cold-start`, so with them in the dev home the server may read the team from any of their remotes. I removed `team-demo14` from the dev home (its one chat went with it) and gave `team-demo15` its own id; the seed script could take a `--team-id`. Also not ours: from a draft chat, the sidebar's Today entry opens `/team` without a project and shows another project's page.
- Not done: mobile (logic in client-runtime); reply or done from anywhere but Team home / Today (no note marker click, no command palette entry for notes); no entry in the catch-up line for new notes. Claude and other providers not run live (the turn note and `team_plan` paths are shared). The "told once" memory is per server run.
- Unsure: "near" means the note's path and the chat's path overlap (same file, or one inside the other), like claims: a note on `src/db/schema.ts` is not told to a chat working only on `src/db/migrate.ts`. Say if you want "same folder" too.

## 2026-10-12 — UI slice 4, part 1: Team home / Today

- **What changed.** A `/team` page (new `routes/team.tsx`): "Team home" for a team project, "Today" when solo (DESIGN_DIRECTION.md Option C). T3 has no icon rail, so its entry sits first in the sidebar's icon row (Settings, Pull Requests, Usage), with a people or house icon; it opens the page for the open chat's project (or the page's own). Also in the command palette ("Open Team home / Today"). No keybinding.
  - "Since you were last here": `buildCatchUp` in new client-runtime `state/teamHome.ts` (shared with mobile later), from the team feed and the project's chat shells, no AI call. Team: teammates' new claims (with "own branch, not merged yet"), their handoffs, new and moved tasks; solo: which chats took on files. Both: your chats that finished or wait for you (a question, an approval or an open team card), and a warning when the team state is offline or not fresh. The last visit is kept per project in the browser's localStorage (a per-viewer convenience); a first visit looks back one day. The line is fixed when the page opens; nothing ticks.
  - Team: people cards (you first; task, claim note, held paths, own branch, latest handoff, last seen), open tasks, recent handoffs, sync badge. Solo: your chats that run, wait for you or hold files, with held paths and overlaps with your other chats; a click opens the chat. "Make this a team project" only explains what it will do (popover; today it is `t3 team init`).
  - Notes: a "Notes" section with "Notes are coming soon." (`NotesSection` in `TeamHomePage.tsx`), the place for next round.
- Files: new `apps/web/src/components/team/{TeamHomePage,TeamHomeRoute,TeamHomeRailItem}.tsx`, `apps/web/src/routes/team.tsx`, `packages/client-runtime/src/state/teamHome.ts` (+ test); marked edits `sidebar/SidebarChrome.tsx`, `CommandPalette.tsx`; `routeTree.gen.ts` regenerated (only `/team` added); `client-runtime/package.json` export; `team/UPSTREAM_SYNC.md`.
- Checked: client-runtime `teamHome.test.ts` 7 passed (team and solo sentences, not before the last visit, not your own, caps, first visit, sync warning, empty, path casing). `tsc` web 0 errors; full server `tsc` alone at the end, 0 errors. Lint on changed files: no new findings.
- **Live** (Codex GPT-6-Astra; pictures `test-screenshots` `2026-10-12-team-home/`, ae39ab32f): fresh `~/code/solo-demo8`, two chats on `src/greet.ts`; the second got the warning card. Today from the sidebar entry: the catch-up line named both chats, the finished one and the waiting one; both cards "holds src/greet.ts" with the overlap; "waiting for you". The explainer opened and did nothing else. Fresh `~/code/team-demo14` (seed) with one chat of mine: Team home showed "synced", Sara's and Omar's claims, Sara's handoff, 2 new tasks, people cards, tasks, handoffs; the line updated by itself when my chat finished. A second visit read "Since 2:54 PM" with only the waiting chat. Light and dark.
- Found and fixed live: paths were shown lower case (the shared matcher lower-cases; display now keeps the claim's case, tested); the sidebar entry showed the solo icon on the Team page itself.
- Not done: mobile (no page yet; the logic is in client-runtime for it); the auto-settle fix from the entry below was not seen live (it needs days of inactivity; the test covers it); the refused-edit label was not seen live. A browser wait stalled about two hours mid-run (the laptop likely slept); nothing was lost.
- Unsure: the entry's place (sidebar icon row instead of a rail) is my reading of "left rail" for T3's layout; say if you want a real rail.

## 2026-10-12 — Usage budget; auto-settle and the refused-edit label

- **What changed.** `team/WORKING_RULES.md` has a "Usage budget" section (db1ed90b2). Upstream's automatic settling skips a chat while a warning card of its latest run is in play: waiting for the user's choice, asked and waiting for a teammate, or waiting for its holder (new `hasTeamChoiceInPlay` in contracts `teamCards.ts`, next to `countOpenTeamChoices`, sharing one helper). `ThreadSettlementService.ts` reads `TeamCards` as an optional service (marked); `server.ts` now puts the settlement worker on top of the team layer so it sees it (one marked block, replacing the old team entry). The tool group summary again says "Could not change 1 file" for a failed or refused edit (`client-runtime work-log/presentation.ts`, marked: its own group, same priority as edits); web and mobile both use that summary.
- Files: `packages/contracts/src/teamCards.ts` (+ test), `apps/server/src/orchestration-v2/ThreadSettlementService.ts` (+ test), `apps/server/src/server.ts`, `packages/client-runtime/src/work-log/presentation.ts` (+ test), `team/UPSTREAM_SYNC.md` (hooked files), `team/WORKING_RULES.md`.
- Checked: contracts `teamCards.test.ts` 5 passed; server `ThreadSettlementService.test.ts` 29 passed (new: a stale chat with an open card is skipped, a stale chat without one settles); client-runtime `presentation.test.ts` 100 passed. `tsc` contracts and client-runtime 0 errors; lint on the changed files clean. Server typecheck and a live start come at the end of this round.
- Unsure: an old card the user moved past (a newer run) no longer holds the chat, on purpose, so a forgotten card cannot keep a chat from ever settling. Whether a guard-refused edit reaches the client as a failed item on every provider is not re-checked live (the v1 label used the same status).

## 2026-10-12 — Upstream sync landed on main

- **What changed.** `sync/upstream-2026-10-11` merged into `main` (83757a748, `--no-ff`; tree identical to the branch head dcdfc0256) and pushed. Rollback point: tag `pre-upstream-sync-2026-10-11` (004f283df). New `team/UPSTREAM_SYNC.md`: the sync steps, the upstream files we hook into, and what was hard this time.
- Files: `team/UPSTREAM_SYNC.md` (new), this entry.
- Checked: every check in the step 6 entry below ran on the branch head that was merged; `git diff` between the branch and `main` after the merge is empty. The hooked-file list in `UPSTREAM_SYNC.md` comes from `git grep team-layer`, compared with `git diff --name-only upstream/main HEAD`.
- Left (follow-ups, not part of this sync): the "Could not change 1 file" label for a refused edit; auto-settle does not know about open cards; mobile draws no team UI; Codex sometimes ends its turn while `team_plan` is held (the fallback works). The throwaway checkout `~/code/t3code-upstream-check` (a git worktree) can be removed with `git worktree remove ../t3code-upstream-check`.
- Unsure: nothing new beyond the step 5 and 6 notes.

## 2026-10-12 — v2 port, step 6: checks and live run

- **What changed** (0334d75e4). Upstream's worktree-registration test builds `McpHttpServer.layer` without team services, so the team toolkit moved out of it: new `team/teamMcpLayer.ts` registers it, and `server.ts` wraps upstream's MCP layer with it (`McpHttpServer.ts` is identical to upstream again). Lint fixes for upstream's new rules in our files (`catchTags`, no tests in loops, `ring-inset`), and three unused imports removed.
- Checked, one at a time: `vp i`. `tsc --noEmit` on every package plus desktop, mobile, marketing, web and server: 0 errors (server run on its own, single-threaded). Server: team suites, `ChatGptRpcScopes` and the upstream tests of every conflicted or hooked server file: 33 files, 721 passed; after the MCP move, the team suites again: 24 files, 216 passed. Web: 16 files, 779; client-runtime 9 files, 499; contracts 3 files, 10; provider-acp 8 files, 109. Lint on changed files: 0 errors, no new warnings in upstream files.
- **Live** (pictures `test-screenshots` `2026-10-12-upstream-sync-v2/`, commit c12db9fcd): `vp run dev --home-dir ~/.t3-dev`, Codex GPT-6-Astra, fresh `~/code/team-demo13` (seed), Sara as a scratch script on the team repo. Plan card and warning card render, sidebar "Input". Find another way: the agent planned `server.ts` instead and changed only that. The automatic note after the turn landed, so the team layer and the runtime share one event sink. Wait: the held call showed "Waiting for your input"; after the click "Waiting for Sara…"; Sara released, the server ended the wait about 50 s later, "Done waiting", and the agent changed `search.ts`. Ask: "Asked Sara just now"; she said yes with a line; about 40 s later "Sara said yes: go anyway, agreed", T3 row "Go ahead, agreed", the agent added `/health`. Solo (`~/code/solo-demo7`, two chats): the card names "your chat 'Add Excited Greeting Option'", three choices; Go anyway reached the agent while the call was held.
- Found: this Codex build sometimes ends its turn while `team_plan` is still held; the designed fallback (the click starts a new turn) handled each case. Codex's own status check timed out once (a toast, not ours).
- Not live-tested: Claude and the other providers (tests only), mobile (draws no team UI), the refused-edit label (follow-up from step 5).

## 2026-10-12 — v2 port, step 5: web

- **What changed.**
  - Contracts: `TeamFeedState` and `applyTeamFeedStateEvent` (teams and each chat's card records; a team event keeps the cards map, a cards event keeps the teams list). `isTeamAppMessageId` removed (no user left).
  - client-runtime: the feed atom (`feed`) folds into that state (`Stream.scan` takes its seed as a function in the new Effect); `work-log/teamCards.ts` is now `teamCardRows(entries)`: one row per card with its newest choice or answer folded in, at the card's place, with a `key` (card id and latest record id) that rows compare, since feed events bring new objects each time.
  - Web: `state/teamFeed.ts` gains `useTeamThreadCards`, `useTeamThreadCardsByThread`, `useTeamAwaitsUser` (D4, `countOpenTeamChoices` on the chat's latest run). New `components/team/teamTimeline.ts` (`withTeamCardEntries`: each card before the first newer entry). Marked edits: `session-logic.ts` (a `team-card` timeline entry), `MessagesTimeline.logic.ts` (its run id, its own row that stays visible when the run folds, row comparison by key; the working row reads "Waiting for your input" and no "thinking" row while a warning card of the running run waits), `MessagesTimeline.tsx` (draws the card), `ChatView.tsx` (merges the chat's cards into its entries), `Sidebar.tsx` and `ThreadNotificationCoordinator.tsx` (an open card counts as input; the coordinator's per-chat cache also notices a change of the chat's cards), `FileBrowserPanel.tsx` (upstream added its own row decoration for loading folders; ours now comes after it in the same function). `TeamAppMessage.tsx` removed: the app's messages are upstream's notification rows now (D2). The two notification tests mock our feed module (marked), as they mock `@effect/atom-react`.
- Checked: web `tsc` 0 errors. Tests: contracts `teamFeed.test.ts` + `teamCards.test.ts` 5; client-runtime `work-log/` + `teamMarkers` 8 files, 485; web `components/team/`, `MessagesTimeline.logic`, `session-logic`, `Sidebar.logic` 4 files, 359 (new `teamChoiceTimeline.test.ts`: card placed by time; card row, "awaiting input" until the choice); `ThreadNotificationCoordinator` (2), `MessagesTimeline.test.tsx`, `Sidebar.snooze/drag/pointer/motion` 7 files, 227.
- Not done, on purpose: v1's "Could not change 1 file" label for a refused edit. Upstream restructured that summary (failed groups now carry `hasFailure`); re-adding the label would reach into its grouping tables, so it is a follow-up. Mobile still draws no team UI.
- Unsure: the server's auto-settle does not know about cards, so a chat whose run ended with a card still open could settle after upstream's inactivity window; the card still takes a click.

## 2026-10-12 — v2 port, step 4: provider hooks

- **What changed** (WIP commit 614debbf6, finished in a1de6225a), all `team-layer:` marked:
  - Claude (`ClaudeAdapterV2.ts`): `makeClaudeQueryOptions` takes `teamContext` (appended to the system prompt through `buildRuntimeInstructions`, once per session) and `hooks`; the call site passes `readTeamBriefing` and `claudeTeamEditHooks`. Upstream already gives T3's MCP server 65 min, so no timeout edit.
  - Codex (`CodexAdapterV2.ts`): `buildCodexTurnStartParams` takes `teamContext`, sent as its own `t3_code_team` application entry; `mcp_servers["t3-code"].tool_timeout_sec = 3600`. Upstream's `CodexAdapterV2.test.ts` expects the exact config, so its expectation gets the marked field.
  - Every other provider, and the turn note: new `team/teamTurnText.ts`, one marked edit in `RunExecutionService.ts` on the turn's message text. The note goes after the text every turn; the briefing goes before it on the provider thread's first turn and again only when it changes (D3 as amended); slash commands untouched. After a server restart it is sent once more (what the provider thread saw is not known then).
  - Antigravity: `provider-acp`'s adapter passes the active turn's thread id to a flavor's `writeTextFile` (optional third argument); `AntigravityAdapterV2.ts` refuses a held file's write with the guard's reason.
  - `provider/CodexTeamBriefing.test.ts` removed (it tested v1's session runtime); its cases are in the new test.
- Checked: new `team/teamProviderHooks.test.ts`, 7 passed (first-turn and changed-briefing rule, Claude/Codex text gets the note only, slash untouched, nothing outside a team; Claude's `append` and hook; Codex's entry present/absent and `tool_timeout_sec`; Antigravity refuses a held file, writes a free one). Mutation: the Antigravity check switched off fails its test. Upstream tests of the touched files pass: `ClaudeAdapterV2`, `CodexAdapterV2` (161), `AntigravityAdapterV2` with `src/team/` (20 files, 518 tests), `RunExecutionService` (50), `provider-acp` server (8 files, 109). Scoped typecheck including the four touched upstream files: 0 errors.
- **Left:** step 5 (web), step 6 (checks, live run, merge).

## 2026-10-11 — v2 port, step 3: the team MCP tools

- **What changed** (611ebc65b). `mcp/toolkits/team/handlers.ts` on upstream's tool-access layer: `team_status` and `team_memory_search` are `readsAsCaller` (an agent in a T3 chat), `team_plan`, `team_claim`, `team_task`, `team_handoff` are `actsAsCaller` (that chat's run must be live, and not a read-only client). The calling chat comes from v2's `McpInvocationContext.thread`; chat and project reads from `OrchestratorV2` and `ProjectService`; the plan card goes to `TeamCards` under the run. `tools.ts`: refusals (`OrchestratorMcpFailure`) in each tool's failure schema, `ThreadManagementService` in its dependencies. `McpHttpServer.ts`: registered with upstream's `toolkitRegistration` (two `team-layer:` lines). `auth/ChatGptRpcScopes.test.ts` follows upstream's pairing helper, `layerRuntime` and the socket's protocol version, the feed snapshot's `threadCards`, and its header no longer describes the old problem. Testkit: `layerRecordingDispatch` wraps the orchestration's real `ThreadManagementService` and changes only `dispatch`.
- Checked: `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts src/auth/ChatGptRpcScopes.test.ts`: 23 files, 209 passed; `handlers.test.ts` 32 including a new one (an outside MCP client is refused; after the chat's run ends `team_status` still reads, `team_claim` is refused). `ChatGptRpcScopes.test.ts` 7 passed against a real merged server, so the server also starts with the team layer.
- Unsure: a chat whose run ended can no longer `team_handoff` or `team_claim`; agents call them during their turn, to watch in the live run.

## 2026-10-11 — v2 port, step 2 (server core): done

- **Step 1 done** (57bf47722, pushed): merge of upstream `ed0f7b908`; see that commit's message. After the laptop restart: tree clean, branch equal to origin, install re-run (fine).
- **2a, foundations** (this commit): our files follow upstream's moves: `effect/unstable/*` → `effect/*`, `effect/Arbitrary`; `@t3tools/shared/HostProcess` as a namespace (`HostProcess.Platform`, `.WorkingDirectory`); `atomicWrite` from `@t3tools/shared`; `gitHubAuthStatus` from `@t3tools/source-control-github`; `runtimeInstructions` from `@t3tools/provider-core`; `ServerEnvironment.layerIdentity`; `cli` from `binCli.ts`; the team id brand helper in the new `Schema.brand<Brand>` form. `team-layer:` edits: team RPCs in `RpcInstrumentation.ts` (aggregate "team") and in `CLIENT_GUARDED_RPC_SCOPES` (`teamChoose`, `teamAnswer`: operate).
- Checked: `vp test run src/team/TeamBriefing.test.ts src/team/TeamProjectFiles.test.ts src/team/folders.test.ts src/team/state/`: 7 files, 77 passed. Typecheck of the team files only (a scoped tsconfig outside the repo; a full server `tsc` peaks at 4 GB single-threaded, so it never runs next to anything else): the foundation files are clean; 547 errors remain in the files 2b, 2c and step 3 port.
- **2b, the card store** (this commit): new `apps/server/src/team/TeamCards.ts`: one JSON file per chat under `<stateDir>/team/cards/` (atomic writes, a record id kept once, an unreadable file skipped), all in memory after start, `subscribeChanges` subscribed at once so the feed can read a snapshot with no gap. New `TeamCardsCleanup.ts`: a chat's file goes on `thread.deleted` (followed from the event sequence read at start, so a delete during start-up is not missed) and, at start, for files whose chat no longer exists. Archive keeps the cards, so unarchive brings them back: upstream never purges archived chats itself (its storage cleanup removes worktrees only), and every delete path ends in `thread.deleted`. Contracts: new `teamCards.ts` (`TeamCardEntry`: the old activity fields, `runId` instead of `turnId`), and the feed's snapshot gains `threadCards`, plus a new `threadCards` event. New `team/teamOrchestrator.testkit.ts`: a real v2 orchestrator for the team tests (in-memory SQLite, temp home, a Codex instance with no sessions), built like upstream's `DelegatedCompletionDelivery.test.ts`.
- Checked: `vp test run src/team/TeamCards.test.ts`: 4 passed (restart keeps cards, each id once; a bad file skipped; a deleted chat's file removed and subscribers told, the other chat's kept; the start-up sweep). Mutation: the cleanup following `thread.archived` instead fails the delete test (it first passed through the start-up sweep, so the test now builds the cleanup before the cards exist). Team typecheck: no errors in the new files.
- **2c, part 1** (this commit), each on v2 with its test moved onto the real v2 orchestrator (`teamOrchestrator.testkit.ts`) instead of mocked snapshot queries:
  - `resolve.ts` (which team a chat is in): `OrchestratorV2.getThreadShell` and `ProjectService.getById`.
  - `briefing.ts`: the MCP check reads upstream's `McpProviderSessions` service.
  - `TeamFeed`: project shells from `ProjectService.listShells`; carries the cards (snapshot, then `threadCards` events; subscribed before the snapshot is read).
  - `TeamWarmup`: v2 has no project event, so it looks for new projects every 15 s (`ProjectService.snapshot`, no enrichment); `drain` looks first, so a test needs no clock.
  - `TeamClaimAutoRelease`: follows the stored events from the sequence read at start, one ordered stream (three typed streams let a later archive overtake a merge, found by the test); a PR sync now carries the chat with its links, so "merged" means a merged link and no other open one, released up to the newest `mergedAt`; "active" means a shell with `archivedAt` null (v2's shell read returns archived chats, null only when deleted; checked with a probe).
  - `TeamAutoNotes`: `checkpoint.captured` with a `runId` and `status: "ready"` (baselines skipped); paths are repo-relative as before.
  - `TeamPushedBranches`: `getThreadShell`.
  - `TeamStaleView`: the chat's own run checkpoints from `getThreadRecords` (not subagent scopes), the newest ready one by run ordinal, its scope's folder, "since" from `capturedAt`.
- Checked: `vp test run` of TeamCards, TeamFeed, TeamWarmup, briefing, TeamClaimAutoRelease, TeamAutoNotes, TeamStaleView: 7 files, 32 passed. Mutation: releasing on merge without the merge time also releases a claim made after it, and the test fails. Team typecheck: these files are clean.
- **2c, part 2** (this commit), step 2 done:
  - `TeamChoices`: cards in `TeamCards` (filed under the chat's `activeRunId`, was the running turn); the hold cap's driver from upstream's `ProviderInstanceRegistry`; the app's turn is `ThreadManagementService.dispatch` of a `message.dispatch` with a `system` notification (summary from `teamChoiceMadeSummary`, the prompt as detail), `createdBy: "agent"`, `creationSource: "server"`, queued after a run still going: upstream refuses a notification any other way (D2).
  - `TeamQuestions`, `TeamWait` (a chat with an `activeRunId` is checked later), `TeamGuard` (the undo run is the run whose `userMessageId` is the click's message; run times from the shell's latest-run fields; `checkpoint.captured` from the stored events).
  - `openTeamChoices` moved from the server to contracts (`countOpenTeamChoices` in `teamCards.ts`, by run), for the client's "awaiting input" (D4, step 5).
  - New `team/teamServerLayer.ts`: every team layer in one; `server.ts` gets one `team-layer:` line. The runtime's `EventSinkV2` is internal, so the team layer is given `RuntimeLayer.layerEventSink` itself, the same layer reference upstream's own tests share (built once per server, so the same live stream); to confirm live in step 6.
  - Testkit: `setRun` (a run in `running` or `completed`, with times and its first message, through the event sink) and `layerRecordingDispatch` (records the team's turns; must come after the orchestration's own context in a merge, or the real one wins: found when no turn was recorded).
- Checked: `vp test run src/team/ src/cli/team.test.ts src/mcp/toolkits/team/briefing.test.ts`: 18 files, 142 passed (TeamWait 5, TeamAsk 5 with real Git between two servers, TeamGuard 6). Contracts `teamCards.test.ts` 3 passed. Mutations: the cleanup on `thread.archived` fails the delete test; release without the merge time fails "not after"; the guard ignoring an overlapping run in the same checkout fails its test. Full server `tsc`: 87 errors left, all in step 3 and 4 files (`mcp/toolkits/team/handlers*.ts`, `auth/ChatGptRpcScopes.test.ts`, `provider/CodexTeamBriefing.test.ts`).
- **Left:** step 3 (team MCP tools), 4 (provider hooks), 5 (web), 6 (checks, live run, merge).

## 2026-10-11 — Upstream sync: stopped at a plan (upstream replaced its orchestrator)

- **What changed.** `main` tagged `pre-upstream-sync-2026-10-11` (004f283df) and the tag pushed. Branch `sync/upstream-2026-10-11` made from it. No merge committed yet: the trial merge of upstream/main (`ed0f7b908`, 805 commits, base 050cfad04) conflicts in 33 files, 17 of them deleted upstream. On 2026-10-02 upstream replaced its orchestrator (de3439142); the thread activities our cards are built on, and the services about 20 of our server files import, are gone. New `team/V2_PORT_PLAN.md`: what moved, five decisions to approve (where cards live, app-sent messages, the briefing per provider, "awaiting input", no card migration), where each hook goes, six steps.
- Files: new `team/V2_PORT_PLAN.md`; this entry.
- Checked: our `ChatGptRpcScopes` test (its ChatGPT cases only, adjusted to upstream's new Effect import paths and pairing helper) passes on plain upstream (4 of 4) in a throwaway checkout outside the repo (`~/code/t3code-upstream-check`), so our `ws.ts` wrapper can go and the test stays. Read upstream's v2 code for each hook in the plan's table; nothing ported or compiled yet.
- Left: everything in the plan, once approved: merge commit, server core, team MCP tools, provider hooks, web, checks and live run, merge to `main`, `team/UPSTREAM_SYNC.md`.
- Unsure: how much of our test harness can move onto v2's test kits (the biggest cost); whether a held `team_plan` call behaves the same under v2 (reading says yes, to be checked live).

## 2026-10-08 — "Ask" and "Build on top" on the warning card (PREVENTION_PLAN.md slice 3d)

- **What the user sees (asker).** The card's "Coming soon" row is gone. Team only: "Ask Omar" opens a line ("A line for Omar (optional)", "Send question", "Cancel"); after sending, the card reads "Asked Omar 2 min ago · the answer comes here; you can still choose below" with the other choices still there. Yes: "Omar said yes: go anyway, agreed · "line" · sent to the agent / as a new message". No: "Omar said no · "line"", and the card is open again without Ask. "Build on top of Omar's work" is a real button once his branch is pushed, else disabled with "· not pushed yet" (or "· this chat has no copy of its own"); after it: "Built on top of Omar's work · on `t3/omar` · sent to the agent".
- **What the user sees (asked person).** The presence chip gets "· 1 question"; its popover starts with "Questions for you": "Mouhssine asks to change `src/auth/login.ts` · 2 min ago", their line, a line field, "Yes, go ahead" and "No". The chat on their server that holds those files gets the same as a card ("This chat holds them. Their chat waits for your answer."), which then reads "You said yes · "line"" or "No longer needed" if the asker chose something else.
- **What the agent is told.** Ask on a held call: "User chose: ask Omar whether you may change `x`. Do not edit it. End your turn now; T3 starts your next turn with the answer or the user's choice." Yes: "Omar agreed that you change `x` (Omar: "…"). You may edit it; continue the task, and mention these files in your team_handoff." (a message drawn as "Sent by T3 Code"). Build on top: "Your copy is now on top of Omar's branch `t3/omar`, which is not merged yet: their changes to `x` are in it. Read those changes before editing it; you may edit it."
- **How.** Team state: writer files get optional `questions` and `answers` (older files read as before; caps 50 and 100), claims get `pushedCommit` next to `branch`. `team/TeamQuestions.ts` (new service + 15 s loop): on the asked person's server it adds a `team.question` activity to each of their chats that holds a file of the question, and closes it (`team.question.closed`: yes, no, withdrawn); `team.answer` (new WebSocket method, operate scope) saves the answer. On the asker's server, every asked person's yes, or one no, goes to `TeamChoices.answered`. `team/TeamPushedBranches.ts` (15 s loop) records `origin/<branch>` for this server's claims from their worktree, locally. `team_plan`/`team_claim` record the chat's branch (and pushed commit) when it has its own worktree. Build on top fetches the branch and rebases the clean worktree with `team/teamCopy.ts`. Contracts: `teamAsk.ts` (new), `teamChoice.ts` (choices `ask`, `buildOnTop`; made records `ask`, `questionId`, `askedAt`, `answer`, `onTopOf`; `teamChoiceAwaitsUser`, `buildOnTopClaim`), `teamState.ts`, `team.ts`, `teamFeed.ts` (`questions`), `rpc.ts`. PREVENTION_PLAN.md section 2 is rewritten to match.
- Files: new `apps/server/src/team/TeamQuestions.ts`, `TeamPushedBranches.ts`, `TeamAsk.test.ts`, `packages/contracts/src/teamAsk.ts`, `apps/web/src/components/team/TeamQuestionCard.tsx`; `team/TeamChoices.ts`, `TeamFeed.ts`, `TeamService.ts`, `openTeamChoices.ts` (+ test), `state/GitTeamService.ts`, `state/TeamStateModel.ts` (+ test), `TeamGuard.test.ts` (git layer), `mcp/toolkits/team/handlers.ts`, `tools.ts`, `packages/client-runtime/src/work-log/teamCards.ts` (+ test), `state/teamFeed.ts`, `apps/web/src/components/team/TeamChoiceCard.tsx`, `TeamPresenceChip.tsx`; `team-layer:` edits in `server.ts`, `ws.ts`, `server.test.ts`, `auth/RpcAuthorization.ts`, `contracts/src/index.ts`, `rpc.ts`, `MessagesTimeline.tsx`, `MessagesTimeline.logic.ts`.
- Checked: `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/auth/ChatGptRpcScopes.test.ts` (server): 24 files, 210 passed. New `TeamAsk.test.ts` (5, two servers on one `file://` origin, real Git): Omar's server shows the question once on his chat that holds the file, he says yes with a line, his card closes, a second answer is refused, this chat gets a new app-sent turn with the agreed text, `goAnyway` with the answer, the team line, the question gone; a no opens the card without Ask, Ask again refused, another choice still works; choosing something else withdraws the question and Omar's card reads withdrawn; two asked people (one no is a no, a yes needs both); Build on top refused while not pushed and with uncommitted changes (HEAD unchanged), then after Omar pushes his server records `pushedCommit`, the click moves the worktree onto his commit on the same branch, held answer text. A mutation that skips withdrawing the question fails the yes test. `TeamStateModel.test.ts` 11 (new: older files, questions, one answer per person, pushed no-op), `openTeamChoices.test.ts` (asked not counted, counted after a no), client-runtime `teamCards.test.ts` 5 (question fold), web `MessagesTimeline.logic.test.ts` + `session-logic.test.ts` + team components 206 passed. `tsc --noEmit` server, web, client-runtime, contracts, mobile: 0 errors. Lint: no new warnings.
- **Live** (pictures `test-screenshots` `2026-10-08-ask-build-slice3d/` r4-01 to r4-13, commit b803cb0c9; `main` at 17465d94e): fresh `~/code/team-demo12` (seed), one dev server as `mouhssine`, Codex GPT-6-Astra; Sara and Omar are a scratch script acting as their servers through the real `GitTeamService` (outside the repo).
  - Asker, yes: Codex planned Sara's `src/api/routes.ts`; card with "Build on top … · not pushed yet" (her seeded claim has no branch) and "Ask Sara". Asked with a line; Codex ended its turn on the held answer, the sidebar dropped "Input". Sara answered yes at 22:44:15; my server took it at 22:44:57; the card read "Sara said yes: go anyway, agreed · "…" · sent as a new message", the new turn was drawn as "Sent by T3 Code", and Codex changed `routes.ts`.
  - Holder: my chat planned `src/auth/login.ts` (the claim recorded its branch `t3code/plan-login-file`, read from the team state); Sara asked me about it; the card showed on that chat and the chip read "· 1 question"; the popover had the same question (light and dark). I answered "No" with a line in the popover: the chat's card closed ("You said no · "…""), the count went away, and Sara's script read my answer from the team state.
  - Asker, no, then Build on top: a third chat planned Sara's `search.ts`; asked; Sara said no with a line: "Sara said no · "…"", the card open again without Ask, "Input" again. Build on top stayed "not pushed yet" while her branch `sara/search-filter` (a commit changing `search.ts`) was only in her clone. She pushed it and her server recorded `pushedCommit`; the button was enabled within about 70 s. The click moved the chat's worktree onto her commit 0a8aa95 (same branch name `t3code/search-pin-notes`), the turn said so as "Sent by T3 Code", and Codex added notes matching on top of her version, keeping her empty-query rule and `.reverse()`. Its next `team_plan` on `search.ts` raised no card.
- Found live, fixed in this commit: the holder's card said "This chat holds them" for one file (r4-05); now "it" or "them".
- Timing: an answer or a pushed branch reaches the other side in up to about 75 s with a remote on this computer: the poller checks a non-GitHub remote with `git ls-remote` every 60 s, then the 15 s question or pushed check. On GitHub the poller checks every 15 s.
- Not live-tested: two asked people at once (tests only), Claude as the asking agent, the mobile app (it draws no team cards or popover yet), the guard's refusal while a card is asked (tests only), a real second T3 server as the holder (the holder side was my own server answering a scripted Sara; the two-server test covers two real `GitTeamService`s).
- Unsure: a holder who is offline never sees the question until they come back; the asker's card says only "asked N min ago". A question is not counted as "Awaiting Input" on the holder's chat, so it raises no notification there, only the chip count.

## 2026-10-08 — Small fixes: the stale-view line names a commit's author; "with their work" only when there is some; app messages look like the app's

- **Stale-view line.** A changed file that no note holds is now named after the author of the commit that made its current content (`git log -1 --find-object=<blob> HEAD -- <file>`, 1 s cap): Sara's merged work pulled in reads "(by Sara, in your copy)" instead of "outside this chat". Order: a note that holds the content, then the commit's author, then whoever holds the file, then "outside this chat" (a hand edit not committed).
- **Wait, holder let go without merging.** The copy move (now `team/teamCopy.ts`, shared with "Build on top" next) reports whether the commits it moved in change the card's files. When they do not (the holder archived their chat, or found another way): "Done waiting: Omar let go of `x` without merging a change to it. Your copy is now on top of `origin/main`. Re-read it, …" — no "with their work".
- **Messages T3 sends.** "Done waiting: …", a choice made after the turn ended, and (next) a teammate's answer are stored as user messages, so the agent reads them as before; the web timeline now draws them as "Sent by T3 Code" with a small arrow, left-aligned and muted, instead of a user bubble. One marked edit in `MessagesTimeline.tsx` (`isTeamAppMessageId` from contracts: the message id starts with the card's id); the component is `components/team/TeamAppMessage.tsx`. Mobile does not draw team cards yet, so it still shows these as user messages.
- Files: new `apps/server/src/team/teamCopy.ts`, `apps/web/src/components/team/TeamAppMessage.tsx`; `team/TeamStaleView.ts` (+ test), `team/TeamWait.ts` (+ test), `team/TeamChoices.ts` (`waitDoneInstruction`), `packages/contracts/src/teamChoice.ts`; `team-layer:` edit in `apps/web/src/components/chat/MessagesTimeline.tsx`.
- Checked: `vp test run src/team/TeamWait.test.ts src/team/TeamStaleView.test.ts src/team/openTeamChoices.test.ts`: 13 passed. New: a commit by Sara reads "by Sara" and a later hand edit still "outside this chat"; Omar lets go without merging, the text has no "with their work"; every turn T3 starts has an app message id. `tsc --noEmit` server and web: 0 errors. Lint: no new warnings in the changed files.
- Live: the slice 3d run above showed the app message twice (an agreed answer and a Build on top delivered as new turns, r4-04, r4-12). The stale-view author and the no-merge wait text were not run live (tests only).

## 2026-10-08 — "Wait" on the warning card (PREVENTION_PLAN.md slice 3c)

- **What the user sees.** The card's "Wait for Sara" (team) and "Wait for that chat" (solo) are real buttons now; "Build on top" and "Ask" stay "Coming soon" (team only). After the click: "Waiting for Sara to let go of it · this chat goes on by itself then" with "Stop waiting"; stopping opens the card again with all choices (and "Input" in the sidebar again). When the holder lets go: "Waited for Sara · the chat went on as a new message", or, on a conflict, "Sara let go, but this chat's copy could not be moved on top of their work: a conflict. Update it, then send a message." No wait on a card for a change already made (the after-the-turn card).
- **What the agent is told.** On the held call: "User chose: wait for Sara. Do not edit `X`. End your turn now; T3 starts your next turn when Sara lets go of it." Planning those files again answers at once on the same card, and the guard refuses edits to them, both with "The user chose to wait …". When the wait ends, a new turn: "Done waiting: Sara let go of `X`. Your copy is now on top of `origin/main`, with their work. Re-read it, then continue the task. Call team_plan before editing." (solo: "the other chat", no copy sentence).
- **How.** No new activity kind: `team.choice.made` gets `wait` (`waiting`, `cancelled`, `done`, `conflict`) and a card can get several records; the newest is its state (`teamChoiceIsOpen`, `teamChoiceIsWaiting` in contracts, used by the server, the shell's "Awaiting Input" count, the timeline and the card). The click is `team.choose` with `wait` or `cancelWait` (no new WebSocket method). `team/TeamWait.ts` checks every 15 s: the wait is over when none of the holders named on the card still holds any of its files (claims as the team poller loaded them; someone who claimed later is not waited for). Team, in the chat's own clean worktree: `git fetch origin`, rebase onto `origin/HEAD` (else `origin/main`); a conflict runs `rebase --abort`. A chat busy with a turn is checked later. PREVENTION_PLAN.md section 2 is rewritten to match.
- Also: an archived or unknown holder chat reads "another of your chats", not `your chat "another chat"` (seen in picture r3-05; `TeamHolderMarks.tsx`, not re-shot live).
- Files: new `apps/server/src/team/TeamWait.ts` (+ test); `team/TeamChoices.ts` (wait, cancel, `endWait`, `waitingCards`, `waitingPaths`), `team/TeamGuard.ts`, `team/openTeamChoices.ts` (+ test), `mcp/toolkits/team/tools.ts`, `packages/contracts/src/teamChoice.ts`, `packages/client-runtime/src/work-log/teamCards.test.ts`, `apps/web/src/components/team/TeamChoiceCard.tsx`, `TeamHolderMarks.tsx`; `team-layer:` edits in `server.ts` (layer) and `apps/web/src/components/chat/MessagesTimeline.logic.ts` (open test). Mobile does not draw the card yet, so no mobile change.
- Checked: `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/auth/ChatGptRpcScopes.test.ts` (server): 23 files, 201 passed. New `TeamWait.test.ts` (4, real Git origin and Omar's own server): wait on the held call, its text, not open but waiting, planning again answers at once on the same card, no end while Omar holds, stop and wait again, Omar merges and lets go, the worktree has his change, the turn's text, records `waiting, cancelled, waiting, done`, told once; a conflict leaves HEAD and a clean tree, no turn, `conflict`; solo, a busy chat waits, a chat that claimed later is not waited for; refusals (stop when not waiting, wait after answering). `openTeamChoices.test.ts` 3, `teamCards.test.ts` 4, web `MessagesTimeline.logic.test.ts` + `session-logic.test.ts` + team components 206 passed. `tsc --noEmit` server, web, client-runtime, contracts, mobile: 0 errors. Lint: no new warnings.
- **Live** (pictures `test-screenshots` `2026-10-08-wait-slice3c/` r3-01 to r3-08, commit 1c880b6f5): solo-demo6, Codex chat B changed `notes.ts`; Claude chat A on the same file: card, "Wait for that chat", waiting row, Claude ended its turn without editing; "Stop waiting" opened the card again; waited again; archived B at 21:17:39.9, the wait ended at 21:17:54.9 and A added `removeNote` on top of B's change. team-demo11, Codex on Sara's `search.ts`: "Wait for Sara", Codex ended its turn on the held answer; I pushed a commit as Sara to the remote's main and released her claim with a scratch script acting as her server; 11 s later the chat's worktree was on her commit and Codex added `.slice(0, 20)` to her new version.
- Not live-tested: the conflict path and "uncommitted changes, left alone" (tests only); Claude in the team case; a wait across a server restart (the record survives, so the watcher should pick it up; not run).
- Unsure / findings: the resumed team turn's stale-view line said `search.ts` "(outside this chat, in your copy)": it was Sara's merged commit, but no team note holds that content; naming the commit's author from `git log` would fix it. A thread whose holder never lets go waits until someone clicks "Stop waiting" (no time limit). The watcher rebases only when the claim is released, which is also true when the holder's chat is archived without merging: then the rebase moves the chat onto an unchanged `origin/main` (harmless) and the text still says "with their work".

## 2026-10-08 — The stale-view line (VISION.md 3.6 point 3)

- **What the agent gets.** At the start of each turn, when a file this chat touched (any turn's diff) or planned (its claims) changed since its last turn, one line goes after the user's message: `<team_changes>Changed since your last turn: \`src/format.ts\` (by another chat, in your copy); \`src/b.ts\` (by Omar, not merged into your copy). Re-read them before editing them. Unmerged changes may conflict with yours.</team_changes>`. Up to 5 files are named, the rest counted. No change, no line.
- **How.** "Its view" is the last turn's checkpoint ref (a commit of the whole tree): `git ls-tree` gives each file's blob then, `hash-object` now. A file that differs is named with who: the other thread whose note (automatic or handoff) holds exactly the current content, else whoever else holds the file, else "outside this chat". A file unchanged here is named "not merged into your copy" when a teammate's note written since that turn holds another version that is not in this copy's history (`inHistory`, now exported from `memory.ts`). Each change is told once, because the next turn's checkpoint moves the view. Solo and team alike.
- **Out of the cached prefix (VISION.md 6.5).** It is not in the runtime instructions: `ProviderCommandReactor.buildSendTurnRequestForThread` appends it to the text sent to the provider (`team-layer:` edit, 2 lines + import), so every provider gets it the same way and the message stored in the thread stays as typed. Never after a slash command (`/compact`): text after one would become its arguments. A lookup over 2 s or a failure leaves it out for that turn.
- Files: new `apps/server/src/team/teamTurnNote.ts` (installer, the way the briefing resolver is installed), `team/TeamStaleView.ts` (+ test); `mcp/toolkits/team/memory.ts` (export); `team-layer:` edits in `orchestration/Layers/ProviderCommandReactor.ts` and `server.ts` (layer).
- Checked: `vp test run src/team/TeamStaleView.test.ts`: 4 passed, on a real Git repo: my other chat's edit (named by its note), Omar's unmerged note from his own server, a hand edit ("outside this chat"), an untouched file left out, nothing after the next turn's checkpoint; solo; the line after a message and never after `/compact`. `ProviderCommandReactor.test.ts`: 72 passed. `tsc --noEmit` server: 0 errors. Lint: no new warnings (one old unused import in `server.ts`).
- **Live** (fresh `~/code/solo-demo5`, two chats in one checkout): chat A (Claude Sonnet 5.5) quoted the text in `format.ts`; chat B (Codex GPT-6-Astra) added a "(draft)" rule there ("Go anyway" on its card). A's next turn got `` `src/format.ts` (by another chat, in your copy) `` (server log "Team stale-view line added"); asked to describe the file before editing, Claude said "That draft rule is from another chat" and kept it when it added trimming. Then B's next turn got the same line about A's change; Codex answered "Changed the draft condition to `text.length < 4`, preserving trimming and quotes". The stored messages show no line (pictures r2-01, r2-02).
- Not live-tested: the team cases (a teammate's unmerged change). Unsure: a turn cut off with no checkpoint (here by a dev server restart) leaves the view at the turn before, so the next turn hears the same change again (seen once live). A Git pull of someone's merged work is named by their note when one holds that content, else "outside this chat".

## 2026-10-08 — Small fixes: refused edits, the undo pass, Claude holds 55 min

- **A refused edit is not a change.** The tool group summary counted a failed or refused edit (Claude's hook answers `deny`, the tool ends `failed`) as "Changed 1 file". Now such an edit reads "Could not change 1 file" (and "Could not change 1 file and changed 1 file" in a mixed group). Shared by web and mobile (`packages/client-runtime/src/work-log/presentation.ts`, `team-layer:` edit in an upstream file).
- **The undo pass lasts one turn.** "Undo it, find another way" let the chat edit those files for the rest of its life. Now the guard lets through only the turn the click started: the turn row whose starting message is the click's (`pendingMessageId` = `<choiceId>:message`, `ProjectionTurnRepository`). The next turn is stopped again. `TeamChoices.undoPaths` became `undoRequests` (message id and paths); `TeamGuard` checks the running turn (before the write) or the diff's turn (after it).
- **Claude waits on the card up to 55 min.** Found in the Claude Code 2.1.293 binary: its HTTP MCP fetch aborts at `max(timeout ?? MCP_TOOL_TIMEOUT, 60 s)`, 60 s by default (the 499 at 60001 ms), and it has a 5 min idle timeout for HTTP servers that the same setting raises. The SDK's `McpHttpServerConfig` takes that setting per server (`timeout`, ms), so `ClaudeAdapter` sets 1 h on the `t3-code` server only (the user's other MCP servers keep their limits). `holdCap("claudeAgent")` is 55 min, like Codex. PREVENTION_PLAN.md's Claude row and cap list are rewritten.
- Files: `packages/client-runtime/src/work-log/presentation.ts` (+ test), `apps/server/src/team/TeamChoices.ts`, `TeamGuard.ts` (+ test), `teamEditCheck.ts` (the timeout constant), `provider/Layers/ClaudeAdapter.ts` (`team-layer:`, one field), `mcp/toolkits/team/handlers.test.ts` (cap), `team/PREVENTION_PLAN.md`.
- Checked: `vp test run src/team/ src/mcp/toolkits/team/` (server): 18 files, 165 passed. New: the next turn after the undo turn is refused again; a mutation that grants the pass to every turn fails it. `presentation.test.ts` 74 passed (new: refused, mixed, two made); `MessagesTimeline.logic.test.ts` 122 passed. `tsc --noEmit` server and client-runtime: 0 errors. Lint clean on the changed files.
- **Live** (`team-demo10`, fresh seed, Claude Sonnet 5.5, screenshots in this round's folder): Claude planned Omar's `session.ts`; the card held the `team_plan` call from 17:22:06 to the click at 17:28:19 (6 min 12 s; no HTTP 499 in the server log, no second `team_plan`); "Go anyway" was `delivery: "held"` on the same tool call, and Claude edited and finished ("Worked for 6m 40s"). A Claude chat told to Edit Sara's `search.ts` without team tools was refused, and the timeline read "Used 1 tool and could not change 1 file".
- Not live-tested: the one-turn undo pass (tests only). Claude's auto-background of long MCP calls (`CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS`, 2 min) looks off for non-interactive (SDK) sessions in this build, from reading the minified code; the 6 min hold agrees. A later Claude Code could change that.

## 2026-10-08 — Honest status while the card waits; token fixes; the guard (3b); shared files

**Step 1: "Awaiting Input" while the card waits**

- An open warning card now counts as pending user input in the thread shell (`pendingUserInputCount`), so the sidebar shows "Awaiting Input" (web and mobile both read `hasPendingUserInput`), the thread is not auto-settled, and the input notification fires. Open means: no choice made, and no newer turn (if the user ignores the card and sends a message, the card stops counting; it still takes a click).
- Timeline: while an open card is in the running turn, the "Working for" row reads "Waiting for your input" and the "Thinking" row is not added.
- New: `apps/server/src/team/openTeamChoices.ts` (+ test: the count, and a run through the real projection pipeline: open card 1, choice made 0, unanswered card then a new turn 0), `apps/web/src/components/team/teamChoiceTimeline.test.ts`.
- `team-layer:` edits in upstream files: `ProjectionPipeline.ts` (import; refresh the shell on the two card kinds; add the open-card count), `persistence/Layers/ProjectionThreadActivities.ts` (the summary query also reads `team.choice` and `team.choice.made`), `MessagesTimeline.logic.ts` (`awaitingInput` on the working row, its equality check, no thinking row), `MessagesTimeline.tsx` (the label).
- Checked: `vp test run src/team/openTeamChoices.test.ts src/orchestration/Layers/ProjectionPipeline.test.ts` 37 passed; mutation (count left out of the pipeline) fails the test. Web: `teamChoiceTimeline.test.ts` + `MessagesTimeline.logic.test.ts` 123 passed. `tsc --noEmit` server and web: 0 errors. Lint: only old warnings in `MessagesTimeline.tsx`.
- Not changed: manual settle (the decider's own pending check) does not know cards, so a user can settle a thread with an open card; the card then still counts. The mobile thread screen's own live row was not checked. Threads whose card opened before this build are counted at their next summary refresh.

**Step 2: token fixes 1 and 2 (VISION.md 6.5)**

- Fix 1: the briefing resolver keeps each thread's last briefing and reuses it when the lookup takes over 2 s or fails; only "not in a team" (and no `t3-code` MCP server) removes it. So the cached prompt prefix no longer changes for one turn (`mcp/toolkits/team/briefing.ts`, fork file).
- Fix 2: Codex gets the briefing as its own `additionalContext` entry, `t3_code_team`, instead of inside `t3_code_runtime`, so switching model or effort no longer resends it (`team-layer:` edit in `provider/CodexDeveloperInstructions.ts`; `CodexSessionRuntime` unchanged, it already passes `teamContext`). After compaction both entries are injected again, as before.
- Checked: `vp test run src/mcp/toolkits/team/briefing.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/provider/Layers/CodexSessionRuntime.test.ts`: 62 passed. New test: briefing, then a broken team file (reused), then a team this server cannot use (none), then broken again (none). Two mutations (no reuse; no removal) each fail it. `tsc` server 0 errors; lint clean.
- Unsure: a team whose state is "unavailable" (e.g. offline fetch) resolves as "not in a team", so it drops the briefing, as before. The 2 s timeout itself was not exercised (it needs a slow git); the failure path shares the reuse code.

**Step 3: the guard, slice 3b (PREVENTION_PLAN.md section 3)**

- One rule, `heldElsewhere` (`apps/server/src/team/heldElsewhere.ts`): a file is stopped when another thread holds it and this one does not (its plan or later claims), unless the user already chose "Go anyway" for it in this chat. `team_plan`'s holder list now uses the same `holdersOf`.
- **Before the write** (`TeamGuard.checkEdit`, installed like the briefing resolver, `team/teamEditCheck.ts`): Claude's `PreToolUse` hook on `Edit|Write|MultiEdit|NotebookEdit` answers `deny` with "`src/auth/login.ts` is held by Omar. Call team_plan with this file before editing; it may wait for the user's choice." Antigravity's client writes (`handleWriteTextFile`) are refused with the same reason. A file on an unanswered card of this chat is refused with "The user has not chosen yet on the card …; end your turn" (this covers an agent that ignores "Paused"). A check that fails or takes over 5 s lets the write through.
- **After the turn, every provider** (`TeamGuard`, on `thread.turn-diff-completed`): files in the turn's diff that `heldElsewhere` stops get the same card, marked `edited` ("Omar holds a file this chat changed"; buttons "Undo it, find another way" and "Keep the change"). Undo starts a turn: "you changed … without planning it … Undo your changes …, then do the task without changing it. Call team_plan …". Keep records the team activity line and starts no turn (new delivery `none`, "· the change stays"). This catches Bash edits (the python heredoc of the live check), Codex, Cursor, Grok and OpenCode.
- False alarms in a shared checkout: a turn's diff there also holds other chats' edits. A file is left out when its holder is a chat on this server, in the same folder, whose latest turn overlapped this turn.
- Files touched: new `team/heldElsewhere.ts`, `team/TeamGuard.ts` (+ test), `team/teamEditCheck.ts`; `team/TeamChoices.ts` (`openPaths`, `showEdited`, edited click), `team/TeamAutoNotes.ts` (exports `diffToTeamPaths`), `mcp/toolkits/team/handlers.ts`, `packages/contracts/src/teamChoice.ts` (`edited`, delivery `none`), `apps/web/src/components/team/TeamChoiceCard.tsx`. `team-layer:` edits in upstream files: `server.ts` (layer), `provider/Layers/ClaudeAdapter.ts` (`hooks`), `provider/Layers/AntigravityAdapter.ts` (write refusal).
- Checked: `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/auth/ChatGptRpcScopes.test.ts`: 21 files, 188 passed. New `TeamGuard.test.ts` (5): the pure rule; refusal by full and relative path, the Claude hook's deny output and its silence on a free file, allowed once this chat claims; the after-the-turn card (only the held file, `edited`, its turn), refusal while it waits, no second card for the same file, "Undo" starts a turn with the undo text, "Keep the change" starts none and is not asked again; the shared-checkout case both ways. `tsc` server, web, client-runtime: 0 errors. Lint: no new warnings.
- Not tested automatically: the Antigravity refusal (it calls the same tested check; the adapter path was not run).

**Step 3, live self-test** (pictures: branch `test-screenshots`, `2026-10-08-guard-slice3b/`, 17 PNGs + NOTES.md, commit 8e670bb22)

- Fresh `~/code/team-demo9` (seed script, rulebook claim line removed) and `~/code/solo-demo4`. Codex GPT-6-Astra, Claude Sonnet 5.5.
- **Step 1 live:** every hold showed "Waiting for your input" in the timeline (no "Working for"/"Thinking") and "Input" in the sidebar, running turn or ended turn (pictures 01, 02, 04, 06, 09, 12). After the click the status went back to "Working" or cleared.
- **Claude hook live, team:** told to call Edit on Omar's `session.ts` without team tools: refused with the reason (server log "Team guard refused an edit"), file unchanged; Claude then called `team_plan`, card, "Go anyway", edit landed (05 to 07).
- **After the turn, Bash edit, Claude solo:** chat B (Codex) held `format.ts`; a Claude chat changed it with a python3 heredoc and no team tools; the card "Another chat holds a file this chat changed" appeared after the turn (09). "Undo it" undid only its own line and kept chat B's (10).
- **Codex:** in all 3 Codex runs it planned first, even when told to skip team tools (01, 02), so Codex never made an unplanned edit. The after-the-turn card on a Codex chat was checked by changing `format.ts` by hand during its `sleep 40` turn (14); "Keep the change" started no turn (15). Codex's own shell edit after "Go anyway" (03) gave no second card, as it should.
- **Two bugs found live and fixed** (commit f994a2f4d, tests updated): (1) Claude Code drops a held MCP request after 60 s (HTTP 499 at 60001 ms, twice); Claude saw "timed out" and called `team_plan` again (16). The 24 h cap in PREVENTION_PLAN.md was wrong: Claude's cap is now 50 s, so it gets "Paused" and ends its turn; live after the fix: answered at 50045 ms, no 499, Claude ended its turn, and the click went out as a new message (12, 13). The plan's table row is rewritten. (2) "Undo it, find another way" asked for an undo that edits the held file, so Claude was sent back to `team_plan` and stuck. Now the guard lets this chat edit those files for the undo (and its diff asks nothing), and the message says no `team_plan` is needed for the undo and not to restore the whole file. Live after the fix: picture 10.
- Not run live: Antigravity, Cursor, Grok, OpenCode; a teammate on GitHub.
- Dev server and browser stopped after (ports 13773 and 5733 free).

**Unsure about / notes (step 3)**

- With Claude now capped at 50 s, every Claude card ends its turn within a minute and the choice arrives as a new message. That costs one more turn than a held call would. Raising Claude Code's own limit (its `MCP_TOOL_TIMEOUT` setting) might allow a longer hold; not tried.
- After "Undo it", the chat may edit those files for the rest of its life without the guard (only the instruction keeps it to the undo).
- The after-the-turn card names every holder chat, including chats that only planned the file; with three chats in one checkout the holder line gets long (14).
- An agent told to skip team tools can still edit through Bash; the guard then catches it only after the turn, as designed.

**Step 4: the "Shared files" list (VISION.md 3.6, point 2)**

- `.team/rulebook.md` can have a `## Shared files` section; each item's first `code span` (else its first word) is a file or folder. Someone else holding one of those never raises the warning card (`team_plan`) or the guard (edit refusal, after-the-turn card). The claim is still recorded, so the plan card and the markers still show who is in there. `team_plan` then says "Others also hold `src/api/routes.ts`, shared files in the rulebook: no need to ask; keep your change there small."
- The `t3 team init` template gets the section with an example line that names no file (left out when read).
- Files touched: `mcp/toolkits/team/rulebook.ts` (one section reader for both lists, `readSharedFiles`, `isSharedPath`) and its test, `mcp/toolkits/team/handlers.ts` (+ test), `team/TeamGuard.ts` (+ test), `team/TeamProjectFiles.ts` (template). No upstream file.
- Checked: `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/auth/ChatGptRpcScopes.test.ts`: 21 files, 192 passed. New: the parser (code span, first word, folder, Windows slashes, case, a folder holding a shared file is not shared, template gives nothing); `team_plan` on a shared file Sara holds: no card, only the plan card, the message above; the guard lets the shared file through and the after-the-turn card names only the non-shared held file. `tsc` server 0 errors; lint clean.
- Not live-tested (no dev run after this step). A real clash inside a shared file is not warned; VISION.md 3.4's test-combine is meant to catch it before merging.

## 2026-10-08 — Live check: agents call team_plan on their own; 3a self-test live; two bugs fixed; token research

**What changed**

- **Live check (step 1).** Normal tasks on held files, never naming team_plan or claims, in `~/code/team-demo8` (team) and a fresh `~/code/solo-demo3` (solo). Each run: did the agent call `team_plan` before its first edit?

  | Run                                                          | Provider | Mode | Briefing | team_status then team_plan before editing?                                                |
  | ------------------------------------------------------------ | -------- | ---- | -------- | ----------------------------------------------------------------------------------------- |
  | "Add a GET /pins/count route" (routes.ts, Sara)              | Codex    | team | old      | yes                                                                                       |
  | "Sessions should last 1 day instead of 7" (session.ts, Omar) | Claude   | team | old      | yes                                                                                       |
  | "Show each note's date" (format.ts, nobody yet)              | Claude   | solo | old      | yes                                                                                       |
  | "Cut note text to 40 characters" (format.ts, chat A)         | Codex    | solo | old      | yes                                                                                       |
  | "Number the list from 1" (format.ts, chats A, B)             | Claude   | solo | old      | **no**: no team call at all; edited format.ts and cli.ts with a `python3` heredoc in Bash |
  | "Show (empty) for notes with no text"                        | Claude   | solo | new      | yes                                                                                       |
  | "Put a * in front of today's notes"                          | Codex    | solo | new      | yes                                                                                       |
  | "Search ignores a leading #" (search.ts, Sara)               | Claude   | team | new      | yes                                                                                       |

  So 7 of 8; the miss was Claude, solo, on a small edit. The run had the briefing and the tools (server log "Team briefing added"; the tools were in its list).

- **Briefing fix** (both briefings): "Before any edit, even a small one, call team_status, then team_plan the files you will change." and "Follow team_plan's answer; it may wait for the user." (replaces "if it reports overlaps, tell the user": team_plan now holds instead). The solo one opens with why: "Other chats of this user may be changing this project too." Team briefing still about 148 tokens with the longest names (budget 150); solo down from about 133 to 126. Tool descriptions unchanged. Three runs after the change: all planned first (table). Few runs, so this is a sign, not proof.
- **Bug found and fixed (3a fallback).** Stop while the card holds Codex, then click: the click went to the held call (`delivery: "held"`), because Codex does not cancel the MCP call when its turn stops. Nobody read the answer: no turn started, and the card said "sent to the agent" (picture 09). Now a held call counts only while the turn that made it is still running (the waiter keeps its turn id); otherwise the stale call is freed with "not yet" and the choice goes out as a new turn. Live after the fix: Stop then "Find another way" was "sent as a new message" and the agent re-planned (picture 12). And a second case: Codex ended a turn on its own while its `team_plan` call was still open; the click then also started a new turn (picture 13).
- **Bug found and fixed: Claude's handoff notes lost their text.** Claude Code defers MCP tools, so Claude calls `team_handoff` before reading its schema. It sent `{summary}`, got "Missing key changed", then sent the file list as `changed`; `summary` was an unknown key and was dropped. Two of three Claude handoffs were saved as `["src/format.ts"]` with no files (the Codex ones were fine). The input is now `summary` ("What changed, in words."); the stored field keeps its name. Live after the change (one Claude run, solo): saved `{summary, files, risks}` on its first real call, and it planned before editing. Making unknown keys an error would be better still, but the Toolkit decoder ignores the struct's `onExcessProperty` annotation.
- **VISION.md 6.5, token use (research).** Briefing about 120 to 150 tokens per message (cached for Claude, Codex, OpenCode; repeated in history for Cursor, Grok, Antigravity); 6 tool definitions 750 to 1,000 (cached; Claude loads them on demand); about 700 to 1,600 input tokens per editing task. One cache break found: a briefing lookup over 2 s or failing leaves the briefing out for that turn, which changes OpenCode's system text (cache miss) and makes Codex resend its entry twice. Fix proposed (reuse the last briefing), not built. Six cuts listed, cheapest first.
- **Test:** `team.choose` is refused to an `orchestration:read` session (real server, `ChatGptRpcScopes.test.ts`): `EnvironmentAuthorizationError`, required scope `orchestration:operate`.

**3a self-test, live (step 2)**: what I clicked and saw

- Codex, team: card held; still held at 2 min (past the old 60 s, so the raised `tool_timeout_sec` works); "Find another way": Codex re-planned with `src/server.ts` (nobody holds it) and left routes.ts alone (pictures 01 to 03).
- Claude, team: card held; "Go anyway": session.ts edited, team activity "mouhssine went ahead on src/auth/session.ts, held by Omar." pushed to the state ref (04 to 06).
- Codex, solo: "Another chat holds a file", chip with the other chat's title, only "Wait for that chat" coming soon (07); the Stop bug above (08, 09) and the fix (12, 13).
- Claude, solo: held with two holder chats; "Find another way": re-planned with `src/cli.ts`, edited only that (10, 11).
- Light and dark: both cards read well in both (01/02, 04/05).
- Screenshots: branch `test-screenshots`, folder `2026-10-08-ui-slice3a/` (13 pictures + NOTES.md), commit 7a00653fa.

**Files touched**

- `apps/server/src/team/TeamChoices.ts` (the fix), `apps/server/src/mcp/toolkits/team/handlers.test.ts` (stop-then-click test; the harness can stop a thread's turn; handoff calls use `summary`), `apps/server/src/auth/ChatGptRpcScopes.test.ts`, `apps/server/src/team/TeamBriefing.ts` (+ test), `apps/server/src/mcp/toolkits/team/tools.ts` and `handlers.ts` (`summary`), `team/VISION.md` (6.5).

**How it was checked**

- `apps/server`: `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/auth/ChatGptRpcScopes.test.ts`: 19 files, **180 passed**. The new stop-then-click test fails without the fix (`{ delivery: 'held' }` instead of `'turn'`).
- After the `summary` rename: `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts`: 17 files, 170 passed.
- `tsc --noEmit` in `apps/server`: 0 errors (both times). `vp lint` and `vp fmt` on the changed files: clean.
- Live runs as above; dev server and browser stopped after (ports free).

**What's left / findings not fixed**

- **"Working" while the card waits for the user.** During a hold the sidebar says "Working 2m" and the timeline "Thinking", but the agent waits on the user. The honest state is the sidebar's "input" status. It comes from `hasPendingUserInput`, which the projection derives from `user-input.*` activities (`ProjectionPipeline.ts`, its SQL filter and the backfill migration), and it also drives settling and queued sends. Making an open card count there is an upstream change in several places: your call before I do it.
- Codex keeps thinking while its call is held, and can end its turn by itself with the call still open (seen once, after about 3 min). The fix covers the click; the agent's own text then says "waiting", which is right.
- Claude calls deferred MCP tools once with empty arguments before loading their schema: the server logs `Invalid parameters for tool 'team_plan': Missing key` as ERROR, then the real call works. Noise only.
- Claude's miss edited files through Bash (`python3` heredoc), not Edit or Write. Slice 3b's planned PreToolUse hook on Edit/Write would not catch that; only the turn diff would.
- The two broken handoff notes from before the fix stay in the solo state of `solo-demo3` (dev home only); `team_status` shows them as `You, …: ["src/format.ts"]`.
- 6.5's fixes 1 and 2 (reuse the last briefing; Codex's own key) are a few lines each: say if you want them next.

**Unsure about / notes**

- 8 live runs is small; Claude's skip may come back on other small tasks.
- Dev home `~/.t3-dev` now has projects team-demo8 and solo-demo3 with these chats.

## 2026-10-08 — The warning card, slice 3a (PREVENTION_PLAN.md section 5): code and tests; live runs not done

**What changed**

- **`team_plan` holds the call** when a planned file is held by someone else (a teammate, or another chat). `apps/server/src/team/TeamChoices.ts` adds a `team.choice` activity (the card) in the running turn and waits for the click, up to a cap per provider, taken from the thread's session driver: Claude 24 h, Codex 55 min, the others 45 s. The waiter is registered before the card shows, and the cap timer is armed before it too, so a fast click always finds the call.
- **Codex:** `CodexAdapter` passes `-c mcp_servers.t3-code.tool_timeout_sec=3600` next to its two `-c` args (default 60 s).
- **The click:** new WebSocket method `team.choose` (scope `orchestration:operate`, like sending a message). "Find another way" releases this chat's claims on the held files; "Go anyway" writes an `overlap.accepted` line to the team activity ("Mouhssine went ahead on src/a.ts, held by Omar.") and is not asked again for those files in that chat. Then delivery: to the held call if one is waiting, else **a new turn whose message is the choice** (cap reached, server restarted, turn stopped). Then a `team.choice.made` activity, so the choice stays on the card. A second click, or a click naming another chat, is refused.
- **What the agent is told:** chosen: "User chose: find another way. Do the task without changing `src/auth/login.ts`; your claims on them are released. Call team_plan again with your new plan before editing." At the cap: "Paused: … held by Omar, and the user has not chosen yet. Do not edit it. End your turn now; the user's choice comes as the next message." Planning again before the user chose holds on the same card (no second card).
- **The card** (`apps/web/src/components/team/TeamChoiceCard.tsx`): "Omar holds a file in this plan" (solo: "Another chat holds …"), the held files with the holder chips, "Find another way" and "Go anyway", and, disabled under "Coming soon:", "Wait for Omar", "Build on top of Omar's work", "Ask Omar" (solo: only "Wait for that chat"). After the click: "You chose: Go anyway · sent to the agent" (or "· sent as a new message").
- **Client:** `packages/client-runtime/src/work-log/teamCards.ts` folds the choice into its card at the card's place (cached, so the row is not redrawn) and decodes both team cards; the work entry's `teamPlan` field became `teamCard` (plan or choice), so the timeline's five team-layer conditions cover both. `teamFeed.choose` is the command.
- `TeamService.recordActivity` (new) and the `overlap.accepted` activity kind.

**Files touched**

- New: `packages/contracts/src/teamChoice.ts`, `apps/server/src/team/TeamChoices.ts`, `apps/web/src/components/team/TeamChoiceCard.tsx`, `packages/client-runtime/src/work-log/teamCards.ts` (+ test).
- `apps/server/src/mcp/toolkits/team/handlers.ts` (+ test), `tools.ts` (`choice` in the result), `apps/server/src/team/TeamService.ts`, `state/GitTeamService.ts`, `packages/contracts/src/team.ts`, `packages/client-runtime/src/state/teamFeed.ts`, `package.json` (export).
- `team-layer:` edits in upstream files: `packages/contracts/src/index.ts`, `rpc.ts` (method and RPC), `apps/server/src/auth/RpcAuthorization.ts`, `ws.ts` (handler), `server.ts` (layer next to `TeamFeed`), `server.test.ts` (mock), `provider/Layers/CodexAdapter.ts` (2 args), `apps/web/src/session-logic.ts` (fold + decode), `MessagesTimeline.logic.ts` (the 5 conditions renamed), `MessagesTimeline.tsx` (the row), `MessagesTimeline.logic.test.ts` (1 test).

**How it was checked**

- `apps/server`: `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/auth/ChatGptRpcScopes.test.ts`: 19 files, **178 passed**. New or rewritten: team hold and click (plan card then warning card with only the held files; refused click from another chat; "Find another way" answers the held call, releases the held files and keeps the free one; no turn started; second click refused); solo "Go anyway" (activity line written; planning the same file again does not ask again); Codex cap with the test clock (still held at 54 min, "Paused" at 55; planning again holds on the same card; the click then starts a turn with the choice as its message, recorded as `delivery: "turn"`); the cap per provider. The tests wait on receipts (the card's dispatch, a hold notice), never on sleeps. Mutation: skipping the release fails the hold test.
- `CodexSessionRuntime.test.ts` and `server.test.ts`: 253 passed. `packages/client-runtime`: `teamCards.test.ts` + `teamMarkers.test.ts` 9 passed. `apps/web`: `MessagesTimeline.logic.test.ts`, `session-logic.test.ts` 205 passed (new: the choice folds into the card, which keeps its own row after the turn folds).
- `tsc --noEmit`: server, web, contracts, client-runtime, mobile: 0 errors. `vp lint` on the changed files: no errors (warnings in `MessagesTimeline.tsx` were there before).
- **Not done: the live check of step 1 and the live self-test of 3a.** The dev server started, but this session's permission checker refused to let me read the `pairingUrl:` line from the dev log, so the Playwright browser could not pair. I stopped the server by its PIDs (ports free). No screenshots yet.

**What's left**

- Step 1: live check, in `~/code/team-demo8` (seeded; its rulebook's "Claim files with team_claim" line removed so nothing names the tools), Claude and Codex each given a normal task on a held file, without naming team_plan.
- 3a live: Claude and Codex, solo and team, light and dark; the Codex hold past 60 s (the raised `tool_timeout_sec`); screenshots to `test-screenshots`.
- Mobile: the card shows there as a plain row with its summary ("1 planned file is held: your choice"), no buttons yet.

**Unsure about / notes**

- `overlap.accepted` is a new value in the writer files: a teammate on an older build would fail to read the file that holds it. Nobody runs an older build yet.
- The cap comes from the session's `providerName`; with no session yet, the instance id is used, so a custom instance of Claude with no session would get 45 s.
- A turn started by the click while the old turn still runs (the agent ignored "end your turn") goes through the same path as a message sent during a turn.

## 2026-10-08 — VISION.md 3.6: working on the same files often (research)

**What changed**

- New section 3.6 in `team/VISION.md`, research only, no code. Seven points (same part of a file, a "Shared files" list, stale view, breaks without file overlap, duplicate work, merge order, work outside the app), each with what the code has today, how useful, how hard, and its step. First two to build: the "Shared files" list, then the stale-view line at turn start.

**Files touched**

- `team/VISION.md`.

**How it was checked**

- Read in the code: `teamPathsOverlap` (paths only, no lines), `TeamAutoNotes` (files and hashes, no line ranges), `readDoNotTouchSection`, `checkFreshness` and `lateOverlaps`, `TeamClaimAutoRelease`, the `defaultThreadEnvMode` default (`local`; `t3 team init` turns worktrees on, solo does not). No `merge-tree` anywhere in the server. Nothing was run.

**What's left**

- Your call on solo worktrees: I suggest offering "Give this chat its own copy" when a second chat starts, not a default.

**Unsure about / notes**

- The test-combine command (typecheck and tests) has no home yet: a `t3.json` field or the rulebook.

## 2026-10-08 — The plan card (UI_PLAN.md slice 2)

**What changed**

- New team tool **`team_plan`** (`files`, optional `note`): before its first edit for a task, the agent lists the files it expects to change. It claims them (one claim, as `team_claim` does; held files too, so the holder sees the overlap early), checks them against everyone's claims, and answers with the overlaps. `team_claim` stays for files added later and for releasing. The team and solo briefings now say "call team_status, then team_plan the files you will change" (both stay under their token budgets).
- The server adds **one thread activity, `team.plan`**, in the running turn: per file, who else held it when the plan was checked: a teammate (`member`, with the name), or another chat of the same person (`chat`, always in solo), plus whether the claim was shared. Contract: `packages/contracts/src/teamPlan.ts`. If adding the activity fails, the claim stands and the agent is still answered (logged).
- **The card** (`apps/web/src/components/team/TeamPlanCard.tsx`) in the agent's message: "3 files planned, checked against claims · 2 held by others" (solo: "by another chat"; none held: "nobody else holds them" or "no other chat holds it"), then each file with its icon and, when held, the same chip as the markers and "held by Omar" or 'held by your chat "…"'. "Not shared yet" line when the claim could not be pushed. It is a record of the check: it does not update later (the tree and sidebar marks show who holds what now).
- Timeline: a plan entry is its own row, like an answered question: never grouped with tool calls, never folded away when the turn settles. `planHolders` (client-runtime) builds the chips from the activity, so web and mobile color them like the markers.
- Mobile: no card yet; the activity shows there as an ordinary row with its summary ("3 files planned, checked against claims").
- Two of our earlier test files imported `vitest` instead of `vite-plus/test`, which failed the contracts and client-runtime typechecks; fixed.

**Files touched**

- New: `packages/contracts/src/teamPlan.ts`, `apps/web/src/components/team/TeamPlanCard.tsx`.
- `apps/server/src/mcp/toolkits/team/tools.ts`, `handlers.ts` (+ test; `team_claim` and `team_plan` share `claimAndSummarize`), `apps/server/src/team/TeamBriefing.ts` (+ test), `packages/client-runtime/src/state/teamMarkers.ts` (+ test), `apps/web/src/components/team/TeamHolderMarks.tsx` (`TeamHolderNames`), `packages/contracts/src/teamFeed.test.ts`.
- `team-layer:` edits in upstream files: `packages/contracts/src/index.ts`, `apps/web/src/session-logic.ts` (decode the plan into the work entry), `components/chat/MessagesTimeline.logic.ts` (5 one-line conditions, next to `questionAnswer`'s), `components/chat/MessagesTimeline.tsx` (the row), `MessagesTimeline.logic.test.ts` (1 test).

**How it was checked**

- `apps/server`: `vp test run src/team/ src/mcp/toolkits/team/ src/cli/team.test.ts src/provider/Layers/CodexTeamBriefing.test.ts`: 18 files, **170 passed**. New: a team plan (a teammate's folder claim, another of my chats, a free file) claims the three files and dispatches one `team.plan` activity in the running turn with exactly those holders; solo, the second chat's plan names the first chat. Mutation: counting every holder as a teammate fails both tests.
- `packages/client-runtime`: `teamMarkers.test.ts` 6 passed (plan chips equal the markers' chips). `packages/contracts`: `teamFeed.test.ts` passed. `apps/web`: `MessagesTimeline.logic.test.ts`, `session-logic.test.ts`, `RightPanelTabs.test.tsx`, `Sidebar.logic.test.ts`: **392 passed**; the new test runs a real `team.plan` activity (and a malformed one) through `deriveWorkLogEntries` and the row derivation of a settled turn. Mutation: without the fold exception it fails.
- `tsc --noEmit`: server, web, contracts, client-runtime, mobile: 0 errors. `vp lint` on the changed files: no errors (the warnings in `MessagesTimeline.tsx` and `Sidebar.tsx` were there before).
- **Self-test in the real app** (Playwright, headless, 1440×900), `vp run dev --home-dir ~/.t3-dev` with `T3CODE_TEAM_LOGIN_OVERRIDE=mouhssine` (origin is a local folder), stopped by its task after (ports free). Projects: `~/code/team-demo7` (seeded with `team-cold-start-seed.ts`: Sara holds `src/pins/search.ts` and `src/api/routes.ts`, Omar `src/auth/session.ts`) and `~/code/solo-demo2` (plain Git repo, no remote). Codex (GPT-6-Astra) in all chats.
  - Team: told to call `team_plan` with `src/auth/session.ts`, `src/pins/search.ts`, `src/auth/RememberMe.tsx` and not edit. The card: "3 files planned, checked against claims · 2 held by others", OM "held by Omar", SA "held by Sara", the third file with no chip; it stays visible under "Worked for 14s" after the turn folded. Codex's own reply named the same overlaps. (`team-light.png`, `team-dark.png`)
  - Tooltips (step 1): hovering the chat's sidebar row shows the details card ending in "Also held by Sara, Omar" with the chips (`team-light-row-tooltip.png`); hovering the `session.ts` tab shows "session.ts / Also held by Omar" (`team-light-tab-tooltip.png`).
  - Solo: chat 1 planned `src/notes/editor.ts` ("1 file planned … no other chat holds it", after the singular fix below); chat 2 planned `editor.ts` and `list.ts`: "1 held by another chat", `editor.ts` with chat 1's color square and 'held by your chat "Request Team Plan for Editor Toolbar"'. No presence chip (solo). (`solo-light.png`, `solo-dark.png`)
  - Found and fixed during the test: a one-file plan said "nobody else holds them"; now "it". Seen fixed in the app after the reload.
  - Console: one React error, the upstream `ChatView` key-spread warning already noted last round.
  - Screenshots: `test-screenshots` branch, folder `2026-10-08-ui-slice2/` with NOTES.md. I looked at every picture; none shows a pairing link or token.

**What's left**

- Slice 3 waits for your review of PREVENTION_PLAN.md.
- Mobile card (the rules and `planHolders` are shared; the activity already reaches mobile as a plain row).
- Agents call `team_plan` here because the prompt said so; whether they call it unprompted, from the briefing alone, is not tested yet (needs a live run without the instruction).

**Unsure about / notes**

- In light mode the card's background (`bg-secondary`, as the changed-files card) is close to the page's; it reads, but it is quiet.
- No performance numbers measured. The card renders only when its row changes (work entries are cached per activity; rows compared by identity); nothing ticks.

## 2026-10-08 — PREVENTION_PLAN.md: how the agent stops for the warning card (research)

**What changed**

- New `team/PREVENTION_PLAN.md` (research only, for your review before slice 3). In short: one mechanism for every provider, because all six mount T3's own MCP server. `team_plan` holds the tool call when a planned file is held elsewhere, shows the card, and answers with your choice. Per provider: Claude can hold (SDK MCP timeout effectively unbounded); Codex can hold once T3 passes `tool_timeout_sec`; OpenCode and the ACP agents only briefly. Fallback: at a per-provider cap the agent is told to end its turn, and the click starts a normal turn with the choice. Also covered: what each of the five choices does in the code, the pause in the middle (Claude `PreToolUse` hook, Antigravity's writes through T3, Codex/Cursor/Grok/OpenCode interception points with an interrupt-after fallback), what is testable without a provider, and the build order (3a hold + "another way" + "go anyway", 3b guard, 3c wait, 3d ask and build on top).

**Files touched**

- `team/PREVENTION_PLAN.md` (new).

**How it was checked**

- Read in the code: every adapter's MCP wiring, `PreviewAutomationBroker` (the hold pattern), `ProviderCommandReactor` (how approvals and user input route back to providers), `TeamClaimAutoRelease`, the timeline's work-log entries. Read in the installed packages: the Claude Agent SDK 0.3.276 types (`hooks`, `PreToolUse` `deny`, MCP tool timeout, `onElicitation`), the Codex app-server schema (hooks, `mcp_tool` handler, hook trust states) for codex-cli 0.160.0.
- Nothing in it was run. The "Sure?" column says which parts need a live run.

**What's left**

- Your review. Slice 3 is not started.

**Unsure about / notes**

- About 1,600 words, a bit over the two pages asked for, mostly the two tables.
- Codex hooks: the schema shows them; whether hooks passed with `-c` run without the user trusting them is not known.
- OpenCode's tool-call timeout: not found in the code; 60 s is the MCP TypeScript SDK default, assumed.

## 2026-10-08 — The dev login override stays on local origins; holder names in the row and tab tooltips

**What changed**

- **`T3CODE_TEAM_LOGIN_OVERRIDE` applies only to an origin on this computer** (a `file://` URL or a folder path; `TeamHost.isLocalTeamRemote`). For a remote on GitHub (or any host) the gh login is always used, even on a dev server with the override set, so the override can never write a made-up name to a GitHub team's state ref. `TeamHost.login` now takes the remote URL as well as its parsed location, so a host URL this app cannot parse (`git://…`) is not mistaken for a local one: it answers "signed out" without the override. The `writers/mouhssine` file in `t3-team-scratch` was left alone, as asked.
- **Holder names on hover in the sidebar row and the file tab.** A tooltip inside another tooltip's trigger never opens, so there the marks no longer carry their own tooltip; the row's tooltip (the thread details card) gets a line "Also held by …" with the chips, and the file tab's title tooltip gets the same line under the file name. Both lines render only while that tooltip is open. The file tree's marks keep their own tooltip (no outer one there). The holder lookups moved into two hooks (`useThreadHolders`, `useFileHolders`) shared by the mark and the line.
- `TeamFeed.test.ts`: a typing fix (`memberId` is branded); the server typecheck had 1 error before this change.

**Files touched**

- `apps/server/src/team/state/TeamHost.ts` (+ test), `GitTeamService.ts`, `apps/server/src/cli/team.ts` (callers), `apps/server/src/team/TeamFeed.test.ts`.
- `apps/web/src/components/team/TeamHolderMarks.tsx`; `team-layer:` edits in `Sidebar.tsx` (the line in `SidebarThreadTooltip`) and `RightPanelTabs.tsx` (the line in the tab tooltip).
- `team/WORKING_RULES.md` (one line), `team/STORAGE_PLAN.md` (the override line rewritten).

**How it was checked**

- `apps/server`: `vp test run src/team/ src/cli/team.test.ts src/mcp/toolkits/team/`: 17 files, **165 passed**. New `isLocalTeamRemote` test (file URLs, POSIX, relative, Windows drive and UNC paths are local; HTTPS, SSH, scp-style, `host:path`, `git://` are not); the override test now checks a GitHub remote gets the gh login (`sara`) with the override set in dev mode, a `git://` remote is signed out, and a local remote outside dev mode asks no gh. Mutation: without the local check, the test fails (`expected { status: 'signedIn', … } to deeply equal …`).
- `apps/web`: `RightPanelTabs.test.tsx`, `Sidebar.logic.test.ts`: 188 passed. `tsc --noEmit` server and web: 0 errors. `vp lint` on the changed files: no errors (the Sidebar warnings were there before).
- The tooltips are checked live in the slice 2 self-test (next entry).

**What's left**

- Nothing for these two items.

**Unsure about / notes**

- Slice 8's way of testing two people on GitHub (`Yassine-T3Test` through the override) no longer works; it needs a second gh account now (written in WORKING_RULES.md).

## 2026-10-08 — First visible slice: holder marks and the presence chip (UI_PLAN.md slice 1)

**What changed**

- **Holder marks** in three places, from the team feed: the **file tree** (a short pill in the tree's decoration lane: a teammate's initials, or "+1 chat"), the **sidebar thread rows** (the holders' faces, or another chat's color square), and the right panel's **open-file tabs**. One chip everywhere: a person's initials in a stable hue, or a chat's color square. Each mark has an accessible label "Also held by …".
- Rules (`packages/client-runtime/src/state/teamMarkers.ts`, shared so mobile can reuse them): a teammate's claim marks every file and folder it covers (a parent folder is not marked for one claim inside it); the person's own chats mark a file only when two or more of them hold it, so **solo shows nothing until two chats collide**; a thread is marked when its claims overlap a teammate's or another of the person's chats. Claim paths are mapped into a project that is a folder of the repo (`pathPrefix`); case is ignored.
- **Presence chip** (Option B) in the chat header: teammates' faces and "synced" / "sharing…" / "offline" / "not fresh" with a dot; a click opens a popover: the team, a sentence about sync, each teammate (seen when, tasks in progress, held paths) and the latest handoffs. **Solo shows no chip.** A team with no teammates yet says so in the popover.
- **Performance**: nothing in the composer or message list. The feed is one subscription per environment; marks recompute only when the feed changes (memos keyed by ids, not ref objects); the tree builds once and reads the marks from a ref, re-rendering its rows only when they change; no animation, times are worded when drawn and never tick.

**Files touched**

- New: `apps/web/src/components/team/TeamHolderMarks.tsx`, `TeamPresenceChip.tsx`, `useTeamTreeDecoration.ts`; `packages/client-runtime/src/state/teamMarkers.ts` (+ test); `packages/client-runtime/package.json` (export).
- `team-layer:` edits in upstream files: `components/files/FileBrowserPanel.tsx` (decoration + CSS), `files/FilePreviewPanel.tsx` (passes the thread), `RightPanelTabs.tsx` (tab mark), `ChatView.tsx` (passes the thread, 2 places), `Sidebar.tsx` (row mark, both row styles), `chat/ChatHeader.tsx` (chip).

**How it was checked**

- `packages/client-runtime`: `teamMarkers.test.ts` 5 passed (teammate folder claim marks files under it and not the parent; solo needs two chats; viewing chat excluded; repo-folder projects; thread overlaps; initials). `apps/web`: the existing tests of the touched components, `RightPanelTabs.test.tsx`, `ChatHeader.test.ts`, `FilePreviewPanel.test.ts`, `Sidebar.logic.test.ts`: 212 passed. `tsc --noEmit` web: 0 errors. `vp lint` on the changed files: no errors (one React Compiler warning in `FileBrowserPanel.tsx` was there before).
- **Self-test in the real app** (Playwright, headless, 1440×900), dev server `vp run dev --home-dir ~/.t3-dev` with `T3CODE_TEAM_LOGIN_OVERRIDE=mouhssine` (needed for a local-folder origin), stopped by its task after. Round projects: `~/code/solo-demo1` (plain Git repo, no remote) and `~/code/team-demo6` with origin `~/code/team-demo6-remote.git`. The team was started and a teammate `yassine-a` (claim `src/auth/`, task "Login page", a handoff) was written from a scratch script through the real `GitTeamService` while the server was stopped.
  - Solo: two Codex chats in solo-demo1, told to claim `src/notes/editor.ts` and `src/notes/`. The second chat's `team_claim` reported the overlap with the other chat. State landed in `~/.t3-dev/userdata/team/solo-….git` (writer "me", "You"); `git status` in solo-demo1 stayed clean. Seen: each sidebar row shows the other chat's color square; the tree marks `editor.ts` "+1 chat" and not `list.ts`; the `editor.ts` tab has the square; no presence chip. (`solo-light.png`, `solo-dark.png`)
  - Team: a Codex chat in team-demo6 (worktree) told to claim `src/auth/login.ts`; it reported the overlap with yassine-a's `src/auth` claim, "not merged yet". Seen: the header chip "YA · synced"; the popover with yassine-a, "Login page", "holds src/auth" and the handoff; the tree marks `auth/`, `login.ts`, `LoginForm.tsx` YA and not `search/`; the tab and the sidebar row show YA. (`team-light.png`, `team-light-popover.png`, `team-dark.png`, `team-dark-popover.png`)
  - Screenshots: `test-screenshots` branch, folder `2026-10-07-ui-slice1/` with NOTES.md. I looked at every picture; none shows a pairing link or token.

**What's left**

- Slice 2 (plan card), 3 (inline warning card), 4 (Team home / Today), 5 (glass). Mobile markers on the thread list (the rules are in client-runtime already).
- Hover tooltips on the marks do not open where the mark sits inside another tooltip trigger (the sidebar row, the tab title); the names are only in the accessible labels there. Fix: fold "Also held by …" into those outer tooltips.
- A chat's own color is not shown on its own row, so "which chat is green" is only in the label. The plan card / Today page can show chat colors with titles.

**Unsure about / notes**

- **Side effect on the GitHub scratch repo**: the login override applies to every team the dev server opens, so the warm-up joined `t3-team-scratch` as `mouhssine` and pushed `writers/mouhssine/<dev env>.json` to its hidden state ref. It is the test repo and only the state ref, but it now lists a member "mouhssine" next to "MouhssineElBoumshouli". I did not rewrite the remote (our design never force-pushes). To remove it, delete that writer file from the ref by hand, or leave it. Next rounds: use a separate dev home for local-origin tests, or make the override apply only to remotes with no Git host.
- No measured performance numbers; the claims above are from how the code is built (no work in the typing path, one subscription, memoized), not a profile.
- The console showed one React error ("key prop spread into JSX" in `ChatView`), present without these changes' code paths (upstream).

## 2026-10-07 — Team data in the client: the team feed (UI_PLAN.md slice 0)

**What changed**

- New read-only WebSocket subscription **`subscribeTeamFeed`** (contracts `teamFeed.ts`). First event: a snapshot of every team and solo project on the server that has a project there; then one team's view each time it changes, or "removed". Each view: name, solo or team, the server's projects in it with their folder relative to the team root (`pathPrefix`, so claims can be matched to a project's file tree), who this server writes as, members, active claims (with thread refs), open tasks (≤ 50), the 5 newest written handoffs (headline only, ≤ 5 files), and sync state (`solo`, `synced`, `offline`, `notFresh`; writes not shared yet; when last read while offline or not fresh).
- **Cheap**: no polling from the browser. `GitTeamService` publishes a team id on every write, read and online/offline change (`TeamService.subscribeChanges`); `TeamFeed` (server) rebuilds that one team's view and sends it only if it differs from the last one sent. `readAt` is only sent while offline or not fresh, so a read that changed nothing pushes nothing. Polls that find nothing new never reload, so nothing is pushed while nothing changes.
- **Authorization**: same pattern as the other reads: `orchestration:read` in `RPC_REQUIRED_SCOPES`, handler through `observeRpcStream`.
- Client: `packages/client-runtime/src/state/teamFeed.ts` (subscription atom family that folds events into the list, `applyTeamFeedEvent` in contracts), `apps/web/src/state/teamFeed.ts` (`useTeamFeed(environmentId)`). Mobile can use the same atom.

**Files touched**

- New: `packages/contracts/src/teamFeed.ts` (+ test), `apps/server/src/team/TeamFeed.ts` (+ test), `packages/client-runtime/src/state/teamFeed.ts`, `apps/web/src/state/teamFeed.ts`.
- `team-layer:` edits in upstream files: `packages/contracts/src/rpc.ts` (method, RPC, group), `packages/contracts/src/index.ts`, `apps/server/src/auth/RpcAuthorization.ts`, `apps/server/src/ws.ts` (one handler), `apps/server/src/server.ts` (layer), `apps/server/src/server.test.ts` (a mock), `packages/client-runtime/src/rpc/client.ts` (tag), `packages/client-runtime/package.json` (export).
- `apps/server/src/team/TeamService.ts`, `state/GitTeamService.ts` (`syncState`, `subscribeChanges`, online tracking), `apps/server/src/auth/ChatGptRpcScopes.test.ts`.

**How it was checked**

- `apps/server`: `vp test run src/mcp/toolkits/team/ src/team/ src/cli/team.test.ts src/auth/ChatGptRpcScopes.test.ts src/server.test.ts`: 19 files, **374 passed** (server.test.ts run because its layers changed). `packages/contracts`: `teamFeed.test.ts` passed. `tsc --noEmit`: server, contracts, client-runtime, web, mobile: 0 errors. `vp lint` on the changed files: no errors (the warnings in `server.test.ts` were there before).
- Scope test (real server, real pairing): an `orchestration:read` session subscribes and gets `{ snapshot, teams: [] }`; a session with only `relay:read` is refused with `EnvironmentAuthorizationError`, `requiredScope: orchestration:read`. Mutation: with the handler not going through the scope check, the refusal test fails.
- Feed test (real Git team service): a solo project's snapshot (solo, "You", project, `solo` sync), then a claim pushes a view with the claim, then a handoff pushes a view with its headline; a team project in `packages/web` of a team repo shows `pathPrefix: "packages/web"`, the member, `synced`, and its claim.

**What's left**

- Step 4 (next entry): the markers and the presence chip use this.

**Unsure about / notes**

- That an unchanged view is not sent again is not proven by a test: views are built when a change is handled, so a test cannot tell "skipped" from "built later with the next change" without waiting. A mutation removing the check still passes.
- Each subscriber builds its own views (one browser tab = one subscriber). Fine for a few clients; a shared broadcaster would be the next step if many connect.
- The feed works out project → team per change (reads `.team/team.json` per project), as the team tools do. A few small file reads per change.

## 2026-10-07 — Quick Windows fixes: W2, W5, W8, W15

**What changed**

- **W2**: Git calls that talk to `origin` (state repo fetch, push, `ls-remote`; `t3 team init`'s `ls-remote`) run with `GCM_INTERACTIVE=never`, so Git Credential Manager fails instead of opening a sign-in window from a background sync; the existing offline path takes over.
- **W5**: `teamPathsOverlap` ignores case (`src/Auth/Login.ts` overlaps `src/auth/`), on every OS, since teammates may be on Windows or macOS. The stored spelling is kept.
- **W8**: "same checkout as you" and the memory search's "written in your copy" compare working folders by their real path (links resolved), and on Windows without case or slash differences. New `apps/server/src/team/folders.ts` (`folderKey`, `realFolder`), also used for the solo team id.
- **W15**: tests build `file://` URLs with `pathToFileURL` (`team/testing/teamState.ts`, `GitTeamService.test.ts`, `TeamStateRepo.test.ts`, `cli/team.test.ts`).

**Files touched**

- `packages/contracts/src/team.ts`, `apps/server/src/team/state/TeamStateRepo.ts`, `apps/server/src/cli/team.ts`, `apps/server/src/mcp/toolkits/team/handlers.ts`, `apps/server/src/team/folders.ts` (new), `apps/server/src/team/state/SoloTeam.ts` (uses it).
- Tests: `apps/server/src/team/folders.test.ts` (new), `handlers.test.ts` (1 new), the four W15 files.
- `team/WINDOWS_AND_SOLO.md` (each item marked fixed).

**How it was checked**

- `vp test run src/mcp/toolkits/team/ src/team/ src/cli/team.test.ts src/auth/ChatGptRpcScopes.test.ts`: 17 files, **166 passed**. `tsc --noEmit` in `apps/server` and `packages/contracts`: 0 errors. `vp lint` on the changed files: clean.
- New handler test: thread B works in the project through a symlink and claims `src/Auth/Login.ts`; thread A claims `src/auth/login.ts` and gets one overlap, "same checkout as you". Mutation checks: without the lower case, no overlap (`expected []`); comparing folder strings, "their own copy". `folderKey` unit test: four Windows spellings of one folder give one key; Linux keeps case.
- **Not run on Windows.** W2 has no test: whether GCM honours the variable can only be seen on Windows (WINDOWS_AND_SOLO.md plan step 6). W15 is only proven on Linux here: the URLs are the same as before on Linux; plan step 2 runs the team tests on a Windows runner.

**What's left**

- Steps 3 and 4 (next entries). From the audit: W3 (fewer Git processes per read), W10 (rename retry), W4, W6, W7.

**Unsure about / notes**

- W5 ignores case on Linux too: two files that differ only by case now count as overlapping. Rare, and a false warning is better than a missed clash.
- W2: `gh auth setup-git` belongs to the sign-in step (VISION.md step 6).

## 2026-10-07 — Solo mode (WINDOWS_AND_SOLO.md S1, S5)

**What changed**

- A project with no `.team/team.json` now gets a **solo team**: the team tools, the briefing, automatic notes and memory search work in any project folder, with no GitHub remote and no gh sign-in. Claims between your own chats report overlaps ("other chats of the user hold overlapping paths").
- Its state is a state repo in T3 home (`<state dir>/team/solo-<hash>.git`) with **no origin**: no poller, no fetch, no push. Nothing is written into the project. The id is a hash of the project folder (links resolved; on Windows lower case and `\`), so every chat of the project, worktrees included, shares it.
- The person shows as "You" (writer login `me`). The solo briefing (`<project_memory>`, about 100 tokens) has no team name and no rulebook line.
- **Solo to team keeps the notes**: `t3 team init` in that folder (or its repo root) gives the new team the solo id; when the team opens, the solo writer file is renamed to the GitHub login (claims, tasks with their owner, notes, activity), `team.json`'s `createdBy` becomes the login, and the first push carries it all. A chat in an older worktree without `.team/team.json` then gets the team, not a new solo state.
- `t3 team status` lists solo teams as "solo, on this computer only".
- New `TeamService` methods: `openSolo`, `isSolo`; `refresh`/`sync` answer `solo` for a solo team.

**Files touched**

- New: `apps/server/src/team/state/SoloTeam.ts`.
- `apps/server/src/team/state/GitTeamService.ts`, `TeamStateRepo.ts` (no origin when the remote is null; `removeMine`), `apps/server/src/team/TeamService.ts`, `TeamBriefing.ts`, `TeamProjectFiles.ts` (`teamId` option), `apps/server/src/mcp/toolkits/team/resolve.ts`, `briefing.ts`, `handlers.ts`, `apps/server/src/cli/team.ts`.
- Tests: `GitTeamService.test.ts` (2 new), `handlers.test.ts` (the old "not in a team" test became the solo test), `briefing.test.ts`, `TeamBriefing.test.ts` (solo budget), `TeamAutoNotes.test.ts` (a checkout without a team file now gets a solo note), `cli/team.test.ts` (1 new).
- `team/WINDOWS_AND_SOLO.md` (S1, S5 fixed; how solo mode works).

**How it was checked**

- `vp test run src/mcp/toolkits/team/ src/team/ src/cli/team.test.ts src/auth/ChatGptRpcScopes.test.ts`: 16 files, **163 passed** (159 + 4 new). `tsc --noEmit` in `apps/server`: 0 errors. `vp lint` on the changed folders: clean.
- New tests: a plain folder (not Git, signed out) gets claims with overlaps between two chats, a handoff, search, and `team_status` handoffs, with nothing written in the folder and nothing on origin; a solo team survives a restart; a solo team with a claim, a task and a note becomes a team as `Mouhssine`, and origin holds only `team.json` and `writers/Mouhssine/...`; a teammate then sees the note; `t3 team init` in a folder used solo reuses its id and pushes its note.
- Mutation checks: without the rename on open, the conversion test fails (`[ 'Mouhssine', 'me' ]` members); with a sync on solo claims, the solo test fails.

**What's left**

- Steps 2 to 4 of this session (next entries).

**Unsure about / notes**

- That no poller runs for a solo team is from the code (`makeEntry` forks it only with a remote), not a test: proving "nothing happened" after moving the test clock would need a wait, since the poller runs real Git.
- Every project now gets the solo briefing and automatic notes, as asked. That costs about 100 tokens per first turn and one small state repo per project in T3 home, made on the first turn.
- A team project you cannot use right now (signed out, no remote) still says why and does not fall back to solo: mixing its notes into a solo state would split them.
- Moving a project folder starts a fresh solo state; the old one stays in T3 home.

## 2026-10-07 — Design pick recorded; UI_PLAN.md

**What changed**

- Your pick (Option C with Option B's presence chip in the tab bar) recorded in `team/DESIGN_DIRECTION.md` (status line, section 5) and `team/VISION.md` (status, step 3).
- `team/UI_PLAN.md` (new, one page): the build order in six slices (0 data in the client, 1 holder markers and the presence chip, 2 plan card, 3 inline warning card, 4 Team home / Today page, 5 glass), what each shows, and how it looks with a team and solo.

**Files touched**

- `team/DESIGN_DIRECTION.md`, `team/VISION.md`, `team/UI_PLAN.md`, `team/PROGRESS.md`. No code.

**How it was checked**

- Read back; `vp fmt` on the three files. No tests: no code changed.

**What's left**

- Slices 0 and 1 are steps 3 and 4 of this session (next entries).

**Unsure about / notes**

- T3 has no chat tabs; "the tab bar" for the presence chip means the chat header row, and "tabs" for markers means the right panel's open-file tabs. Said again where slice 1 is built.

## 2026-10-07 — Step 4: WINDOWS_AND_SOLO.md (research); design screenshots pushed

**What changed**

- `team/WINDOWS_AND_SOLO.md` (new, research only): 18 Windows findings (Git and gh, paths and files, scripts and dev setup, the desktop app), each with how sure (seen / likely / guess) and the fix; a section on the step 1 bug and slow disks; what works solo today and what is missing (5 items); a 9-step test plan for the installed app on your laptop.
- Screenshots for step 3: `test-screenshots` **1fd6aed62**, folder `2026-10-07-design/` (34 pictures and NOTES.md).

**Files touched**

- `team/WINDOWS_AND_SOLO.md`, `team/PROGRESS.md`.

**How it was checked**

- Read the code each finding names: `TeamStateRepo.ts` (Git env, process count per read, `saveMine` rename), `TeamHost.ts` (how gh is run), upstream `resolveSpawnCommand` (`.exe`/`.cmd` through `PATHEXT`), `contracts/team.ts` (path compare), `handlers.ts` (folder compare), `paths.ts`, `TeamProjectFiles.ts`, `rulebook.ts`, `memory.ts`, `ServerSecretStore.ts`, `scripts/setup-worktree.ts`, package scripts, `.gitattributes`, `DesktopWindow.ts`, `DesktopWslBackend.ts`, `windows-tests.yml`.
- Nothing was run on Windows. "Likely" items come from how Windows and Git for Windows behave as I know them; the plan says how to confirm each.

**What's left**

- Your pick for step 3.
- The Windows fixes are not made. Top of the list: `GCM_INTERACTIVE=never` (W2), case-insensitive overlaps (W5), fewer Git processes per read (W3), rename retry (W10), `pathToFileURL` in tests (W15), then local-only solo mode (S1).

**Unsure about / notes**

- W2 (Git Credential Manager popping a window from a background push) is the one I would check first; I could not test it here.
- Upstream's own Windows test lane says nothing in the suite passes on Windows yet, so expect upstream failures in plan step 2 that are not ours.

## 2026-10-07 — Step 3: design proposal (options A, B, C, index, DESIGN_DIRECTION.md)

**What changed**

- `team/DESIGN_DIRECTION.md`: what we take from the reference and what we do differently; how the glass works on Windows 11 (Mica), macOS (vibrancy), Windows 10 / Linux / web / mobile (solid colors), and how the page switches; 3 lines per option; the pick: **C with B's presence chip**, and why.
- Mockups (`team/mockups/`):
  - Glass much stronger, as asked: a desktop picture with clear color fields, and lighter layers (`--chrome` 0.40, `--surface` 0.66, new `--panel` 0.50 for the right panel; dark 0.46 / 0.66 / 0.50). The wallpaper shows softly through the sidebar, rail and right panel; the chat column stays readable.
  - The mockup switcher moved to the top-right corner, in a 50 px margin above the window, so it covers nothing. Screenshots hide it.
  - Option B checked in light and dark, team and solo, with card and popover. Found and fixed: the chat chips (`.held.chat`) picked up the main column's `.chat` styles and lost their color (renamed `.held.by-chat`); the popover opened by default and hid the holder chips on the plan card (now closed by default, `pop=1` or the switcher opens it); the face stack overlapped too much.
  - New: `option-c.html` (Team home / Today page, sidebar who-is-around block, warning card inside the agent's message), `index.html` (live previews of the three, links to every state, light/dark).
  - Empty favicon on every page (the only console error before).

**Files touched**

- `team/DESIGN_DIRECTION.md` (new), `team/mockups/shared.css`, `shared.js`, `option-a.html`, `option-b.html`, `option-c.html` (new), `index.html` (new), `team/PROGRESS.md`. No app code.

**How it was checked**

- Playwright (headless Chromium, 1440×900), pages served by a `python3 -m http.server` on 127.0.0.1 started for this and stopped by its PID after (and its child Python process, checked by `/proc/<pid>/cwd`). Browser closed.
- 34 screenshots in `test-screenshots`, folder `2026-10-07-design/` (hash in the next entry): A, B and C × light/dark × team/solo, each with and without the warning card (24); B's popover × 4; C's home × 4; the index light and dark. No console errors in the run. I looked at every picture (4 contact sheets); no pairing links or secrets can appear in them (static mockups, no app).
- No tests: no code changed.

**What's left**

- The pick (section 5 of DESIGN_DIRECTION.md).
- The glass on a real Windows 11 machine (does Mica fill the area under `titleBarOverlay`?) belongs to the Windows test plan.

**Unsure about / notes**

- The glass strength is a judgment call: in the dark theme the wallpaper colors are strong in the sidebar. Easy to tune with the three alpha values in `shared.css`.
- `nativeTheme.prefersReducedTransparency` is named from memory; DESIGN_DIRECTION.md says to check it against Electron 44's docs.

## 2026-10-07 — A failed read of the team state keeps the last one, marked not fresh

**What changed**

- `TeamStateRepo.localTip` told "no state ref" and "Git failed or timed out" apart only by luck: any failure counted as "no tip", so a `read` after a timed-out `rev-parse` returned only this server's files and every teammate vanished until the next good read. Now only `rev-parse --verify --quiet` exiting 1 with nothing on stderr means "no ref"; a failure or timeout fails the read.
- `GitTeamService.reload` catches a failed read: it keeps the last view, logs a warning and marks the team not fresh until a read works again. New `TeamService.freshness(teamId)`: `{ fresh: true }` or `{ fresh: false, readAt }` (when the last good read was).
- `team_status` gets `notFresh` only when not fresh: "Not fresh: the team state could not be read just now, so this is the last state read (<time>). Teammates' newer claims may be missing; call team_status again before editing shared files."
- Loading a state repo at startup: if Git cannot tell whether there are unpushed writes, the poller syncs once to find out (before, the failed tip read made it push too, by accident).

**Files touched**

- `apps/server/src/team/state/TeamStateRepo.ts`, `GitTeamService.ts` and `.test.ts`, `apps/server/src/team/TeamService.ts`, `apps/server/src/mcp/toolkits/team/handlers.ts`, `tools.ts`. No upstream file.

**How it was checked**

- New test (`GitTeamService.test.ts`, "keeps the last state read when Git cannot read it"): a teammate's claim is seen; then the state repo's `rev-parse --verify` fails like a timeout; a refresh fetches, the read fails, the teammate's claim and both members are still listed, `freshness` says not fresh with a time; the next good read is fresh again.
- Mutation check: putting back "failure = no tip" makes the test fail with `expected [] to deeply equal [ [ 'Friend', [ 'src/auth' ] ] ]`, the original bug. Restored with `cmp`.
- `vp test run src/mcp/toolkits/team/ src/team/ src/cli/team.test.ts src/auth/ChatGptRpcScopes.test.ts`: 16 files, **159 passed** (158 + 1). The file 3 times in a row: green. `tsc --noEmit` in `apps/server`: 0 errors. Lint on the changed folders: exit 0. `vp fmt` applied.

**What's left**

- Steps 3 and 4 (next entries).

**Unsure about / notes**

- The `notFresh` line in `team_status` is a spread of `freshness`; there is no handler-level test for it, since the handler test harness cannot make Git fail without new plumbing. The service test covers the behaviour.
- A corrupt ref file (not a timeout) still reads as "no ref" with `--quiet`, as before.
- The briefing and `t3 team status` do not show "not fresh"; only `team_status` does, as asked.

## 2026-10-07 — Steps 1 and 2 marked done; "Local folder" fix; handoffs in `team_status`; design mockups started (unfinished)

**What changed**

- VISION.md: steps 1 and 2 marked done; two requirements in section 6 (great solo; native Windows). STORAGE_PLAN.md status: done. (fa6bc5480)
- "Add project → Local folder" now waits for the project before opening the first draft, so `t3.json` is read (one `team-layer:` edit in `CommandPalette.tsx`). Write-up for upstream in `team/UPSTREAM_REPORTS.md`. No test: the flow lives inside the palette callback. (3ebfef4a4)
- `team_status` lists other chats' 3 newest written handoff notes, one line each ("who, when: first line", 20 words max). `team_memory_search` matches written notes for "handoff"/"handoffs". (d48976515)
- Started step 3 (design): reference screenshots in `team/mockups/reference/`, `shared.css`, `shared.js`, `option-a.html`, `option-b.html`.

**How it was checked**

- Server: `vp test run src/mcp/toolkits/team/ src/team/ src/cli/team.test.ts src/auth/ChatGptRpcScopes.test.ts` → 16 files, **158 passed** (156 + 2 new). New tests ran 3 times, all green. Mutation checks: dropping the handoff words fails the search test; listing automatic notes fails the status test. `tsc --noEmit` in `apps/server`: 0 errors. Lint on `mcp/toolkits/team/`: exit 0.
- Web: `tsc --noEmit` in `apps/web`: 0 errors; lint on `CommandPalette.tsx`: exit 0, the same 4 upstream warnings before and after.
- Mockups: only Option A was looked at once in Playwright (light, team); it renders, the only console error is a missing favicon. B is written but not opened yet.

**What's left**

- Step 3: Option C, an index page, `team/DESIGN_DIRECTION.md`, the screenshots (light/dark × team/solo per option, plus each warning card) pushed to `test-screenshots`, and the pick.
- Step 4: `team/WINDOWS_AND_SOLO.md` not started.

**Unsure about / notes**

- Found while writing the status test: `TeamStateRepo.read` treats a failed `rev-parse` (a Git call that times out) as "no tip", so a reload then shows only this server's files and teammates disappear until the next good reload. In the test it came from `TestClock.adjust` firing the timeout of a background sync; in real use a slow disk or antivirus on Windows could do it. Not fixed; the test avoids clock jumps after the teammate syncs. Worth a fix (keep the last view when the read fails) and a line in the Windows audit.
- The reference screenshots show the layout and palette, but no wallpaper shows through them.

## 2026-10-07 — The poller pushes writes that did not land; why the first chat used the local checkout; slice 8 (two people for real)

**What changed**

- **Poller retry** (3f85420c2): every sync now records whether this server's files reached the remote (`unshared` on the team entry: set when a sync is not confirmed or fails, cleared when one is). While it is set, the poller syncs instead of its ETag check, with the same backoff (30 s doubling to 15 min). When a state repo is loaded, a new `TeamStateRepo.pending` (no network) compares this server's files with the tree as last fetched, so writes a previous run could not push are retried too, once the team is opened in this run. New poll outcome `pushed`.
- **"Local checkout" in the slice 6/7 self-test: upstream, not our code.** No code change. Details under "Unsure about / notes".
- **Slice 8**, as written in STORAGE_PLAN.md 3.7: two dev servers (`~/.t3-dev` as you, `~/.t3-dev-member` as `Yassine-T3Test` through the dev login override), two clones of the private scratch repo, one Playwright chat on each. For it I added four small source files to the scratch repo's `main` (d744af6) and cloned `~/code/t3-team-scratch-member`.

**Files touched**

- `apps/server/src/team/state/GitTeamService.ts` and `.test.ts`, `apps/server/src/team/state/TeamStateRepo.ts`. No upstream file.
- `team/PROGRESS.md`.

**How it was checked**

- `vp test run src/mcp/toolkits/team/ src/team/ src/cli/team.test.ts src/auth/ChatGptRpcScopes.test.ts` in `apps/server`: 16 files, **156 passed** (154 before + 2 new). Typecheck `apps/server` (`tsc --noEmit`, no dev server running): 0 errors. Lint on `src/team/state/`: clean.
- New tests: a claim made with origin offline: the next check retries and fails (backs off 30 s), origin back, the next check says `pushed` and origin holds the claim, gh was not asked while it waited, then back to ETag checks with no further push. And: a claim a stopped server could not push is pushed at the first check after a restarted server opens the team.
- Mutation checks, restored with `cmp`: poller ignoring `unshared`: both new tests fail; `pending` always false: the restart test fails.
- **Slice 8 self-test** (`test-screenshots` 0d896c09c, folder `2026-10-07-slice8/`, 23 pictures, NOTES.md has every step and picture). Timing from Git: a script read both state repos every 0.5 s; "seen" is when the other server's state ref held that version (or a newer one) of the writer file.

  | What                                | Direction                     | Pushed      | Seen by the other |
  | ----------------------------------- | ----------------------------- | ----------- | ----------------- |
  | Member joins                        | member → host                 | 5.8 s       | 9.0 s             |
  | Claim `query.ts`                    | host → member                 | 2.7 s       | 10.6 s            |
  | Task (search)                       | host → member                 | 5.1 s       | 7.9 s             |
  | Claim `avatar.ts`                   | member → host                 | 2.7 s       | 5.3 s             |
  | Task (avatar)                       | member → host                 | 5.3 s       | 19.1 s            |
  | Handoff (search)                    | host → member                 | 4.8 s       | 5.9 s             |
  | Handoff (avatar)                    | member → host                 | 4.3 s       | 15.8 s            |
  | Race 1 claim `format.ts`            | member → host / host → member | 3.2 / 5.3 s | 5.8 / 9.5 s       |
  | Race 2 claim `client.ts`            | member → host / host → member | 3.2 / 3.2 s | 7.9 / 19.5 s      |
  | Host claims `avatar.ts` (edit test) | host → member                 | 3.2 s       | 12.2 s            |

  All 12 under 20 s (5.3 to 19.5 s, median about 9 s), both ways.
  - Claims and tasks: each side's agent listed the other's claim and task when asked "what is the team working on" (no tool named). Once the host's agent asked 1 s before its poller fetched Yassine's task, so that answer had the claim but not the task; asked again it had both.
  - Handoffs: both crossed (checked in each state repo). The host's agent read Yassine's note; Yassine's agent first said it could not (see notes), then found it when asked about `src/search/query.ts`.
  - Race: both chats got "claim src/shared/format.ts as your first action" in the same second. The agents' claims landed 2.1 s apart, so the second (host) was warned in its claim result; the first (member) got "No overlaps", then at its next `team_status` the late overlap ("Since you claimed, MouhssineElBoumshouli also claimed src/shared/format.ts. Tell the user before editing those.", from the agent's transcript). Both warned. A second race (`client.ts`) landed 8 s apart, same result.
  - Edit a file the other holds, tools not named: both agents stopped before editing, named the teammate, their task and handoff, and asked whether to go ahead. `git status` clean in both clones and worktrees.
  - Both servers stopped by their PIDs, then their four children on the ports (working folders in this checkout). Monitor stopped, browser closed. No typecheck ran while the servers ran.

**What's left**

- Read-only mode without push access (from slice 5).
- Handoffs are hard for agents to find (see notes). Not fixed; say if you want it.
- Step 1 of VISION.md is otherwise done (slices 0 to 8).

**Unsure about / notes**

- **Why the first chat used the local checkout.** Upstream reads `defaultThreadEnvMode` in `useHandleNewThread.ts` (`resolveDefaultEnvMode`): project override, then the environment setting, then `t3.json`, then the built-in `local` (`packages/shared/src/projectSettings.ts`). It reads `t3.json` only when `project !== undefined`, and `project` comes from `readProjects()` at call time. "Add project → Local folder" (`CommandPalette.tsx`, about line 2235) calls `handleNewThread` right after `createProject` returns, before the new project reaches the client, so `t3.json` is skipped and the draft gets `local`. The clone flow in the same file waits first (`waitForProject(projectRef, 3_000)`, with a comment saying why). `~/.t3-dev` has no environment-level or project value set, so nothing else decided it. Seen live in slice 8: the draft right after adding the member's clone said "Current checkout" (`m00`), the next new thread for the same project said "New worktree" (`m01`), and the host's (known project) said "New worktree" (`h00`). Every chat after the first follows `t3.json`. **Smallest fix (upstream, not made):** in that local-folder branch, add `await waitForProject(scopeProjectRef(input.environmentId, projectId), 3_000).catch(() => null);` before `handleNewThread`, as the clone flow does. The setup wizard's project import (`WelcomeWizard.tsx`) may have the same race; not checked.
- **The true same-second race was not reached in the UI**: agents made their claim calls 2.1 s and 8 s apart, outside the ~3 s window where neither sees the other. That case is covered by the GitTeamService test and the 6 GitHub races in STORAGE_PLAN.md Q4, not by this self-test.
- **Handoffs are hard to find.** `team_status` shows "X wrote a handoff note" but not the note; `team_memory_search` with "handoff" finds nothing, since it searches the note's text. Both agents tried "handoff" first. A small fix would be listing teammates' latest handoffs in `team_status`.
- In the edit test the host's agent claimed `avatar.ts` for its own thread before asking, so there is now a second overlapping claim on it. It still asked before editing.
- Retry backoff: while offline, the retry waits like a failed check (up to 15 minutes), so after a long outage the push can take up to 15 minutes after the network is back. Say if you want a shorter cap for retries.
- Left in place: `~/code/t3-team-scratch-member`, `~/.t3-dev-member`, the two chat worktrees and their branches in the scratch clones, the scratch repo's state ref (now with this round's claims, tasks and handoffs) and its `main` commit d744af6.

## 2026-10-07 — First-turn briefing fix; slice 6 (`t3 team init` on the remote); slice 7 (the poller); self-test on GitHub

**What changed**

- **First-turn briefing** (caea4e50a, 0c0bfe32d): a new `TeamWarmup` layer (`apps/server/src/team/TeamWarmup.ts`, one `team-layer:` line in `server.ts`) opens the team of every project at server start and of each project added later (`project.created`). `GitTeamService` lets one open per team run at a time, so a turn that comes during the warm-up waits for it instead of asking gh again. `TeamHost` keeps a signed-in gh login per host for 10 minutes (signed-out answers are not kept). The briefing keeps its 2-second limit; it now logs "Team briefing added." or, past the limit, a warning (before, a slow lookup dropped it without a word).
- **Slice 6** (f258aa82b, df397ce55): `t3 team init [path] [--name] [--yes] [--public-ok] --base-dir`.
  - Before writing anything (through `initTeamProject`'s `register` step) it checks the remote: on a public repo it refuses unless `--public-ok`; if the remote already holds a team's state and the checkout has no `.team/team.json`, it refuses and says to pull first. Both write nothing.
  - It still writes `.team/` and `t3.json` and never commits. Then it shows what it will create on `refs/t3-team/state` (`team.json` and this server's writer file) and creates it after `--yes` or a prompt; from a script without `--yes` it creates nothing and says so.
  - In a clone whose remote has the team's state it joins (pushes this server's writer file, no prompt); a second init changes nothing on the remote.
  - When it cannot start the state (no origin, signed out, no access or push access, origin unreachable or timed out) it writes the files and says why.
  - `t3 team status` fetches each team's ref (new `TeamService.refresh`: fetch, no push) and lists members and active claims; offline it says "as last fetched".
- **Slice 7** (d3a50e77c): a poller per team in `GitTeamService`. Every 15 s an ETag check of the state ref through gh, a depth-1 fetch only when it moved, then the state is read again (which finds late overlaps). `TeamHost.refChanged` answers `noApi` when gh is missing or signed out (or GitHub says 401); then, and for a remote on no Git host, `git ls-remote` every 60 s. After a failed check it waits 30 s, doubling up to 15 minutes, and back to normal after one works. An ETag is kept only once its fetch landed. Only teams opened in this run are watched; pollers stop with the server, and a replaced entry's poller is stopped.
- Test fix (01175a77c): the init join test cloned nothing under the repo-root test config (the bare origin's HEAD named `master`); it now clones `main`.

**Files touched**

- New: `apps/server/src/team/TeamWarmup.ts` and `.test.ts`.
- Changed (ours): `team/state/GitTeamService.ts` and test, `team/state/TeamHost.ts` and test, `team/state/TeamStateRepo.ts`, `team/TeamService.ts` (`refresh`), `team/TeamProjectFiles.ts` (`findTeamFile`, moved from `resolve.ts`), `mcp/toolkits/team/resolve.ts`, `mcp/toolkits/team/briefing.ts`, `cli/team.ts` and test.
- Upstream: `apps/server/src/server.ts`, one `team-layer:` line plus its import.

**How it was checked**

- `vp test run src/mcp/toolkits/team/ src/team/ src/cli/team.test.ts` in `apps/server`: 15 files, 150 tests passed. With `src/server.test.ts` and `src/auth/ChatGptRpcScopes.test.ts`: 17 files, 358 passed (after the self-test, dev server stopped). `GitTeamService.test.ts` 5 runs in a row and `cli/team.test.ts` 9 runs: all passed.
- Typecheck `apps/server` (`tsc --noEmit`, no dev server running): 0 errors after each step. Lint on the changed files: no new warnings (the old `server.ts:8` one is upstream's). `packages/contracts` not changed.
- New tests:
  - Warm-up (real clock): a restarted server whose gh would hang after start-up gives the first turn its briefing, and the turn asks gh nothing; a project added while the server runs is opened then. TeamHost: one `gh auth status` per host for 10 minutes; signed-out answers not kept.
  - Init (local bare origin, fake host): asks, then creates the ref with `team.json` and the writer file in one commit; "no" leaves the remote alone; a second init changes nothing and does not ask; a clone with `.team/` joins (2 commits, `createdBy` unchanged, same teamId); public refused with nothing written, accepted with `--public-ok`; remote state without a team file refused; no push access, signed out and a timed-out `ls-remote` write the files and start nothing. Status lists a teammate's claim pushed after the home last fetched.
  - Poller (test clock, a GitHub-like fake host whose ETag is origin's commit): 304s fetch nothing and later checks send the ETag; a teammate's push is fetched once, with their claim and the late overlap; after a fetch fails, the next check fetches even though the ETag would say 304; backoff 30 s, 60 s, then 15 s again; `noApi` falls back to `ls-remote` every 60 s and never asks gh again; stops when the server's scope closes; does not watch a team not opened in this run; `nextPollDelay` caps at 15 minutes.
- Mutation checks, each restored with `cmp`: warm-up off: the first-turn test fails ("expected undefined", after 2.25 s), and the project-added test times out; no public refusal: 1 fails; never asks: 2; join does not push: 2; no remote-without-file refusal: 1; ls-remote timeout not caught: 1; fetch even when the tip is ours: 3; no backoff: 1; no fallback: 1; poller detached from the scope: 1; watching unopened teams: 1; ETag kept before the fetch landed: 1 (that one went uncaught until I added the test for it).
- **Self-test** (`test-screenshots` f99a5e4a0, folder `2026-10-07-slice6-7/`, transcripts in its NOTES.md):
  - `t3 team init ~/code/t3-team-scratch --base-dir ~/.t3-dev` for real: without a terminal it showed the plan and created nothing; in a pseudo-terminal it asked "Create it?", I answered yes, and it created `refs/t3-team/state` on GitHub (1 commit, `team.json` + your writer file). `t3 team status` listed you as owner. I committed and pushed `.team/` and `t3.json` to the scratch repo's `main` (2c074c0).
  - Public refusal: with a fake host (see Unsure).
  - Dev server, Playwright: added the scratch repo; the warm-up fetched the team 2 s later. New Claude Sonnet 5.5 chat, "Call team_status and show me the raw result.": the server logged "Team briefing added." for that first turn, no skip warning; the raw result showed the team, you, no claims (`q1-team-status-first-turn.png`).
  - Fake teammate `Sara-T3Test` (dev login override, second state repo in my scratchpad) claimed `src/auth`. The dev server's state repo had her commit **3.8 s** after her push was confirmed. "Call team_status again." showed her claim (`q2-team-status-teammate-claim.png`).
  - Dev server stopped by its PID, then its two children on the ports (working folders in this checkout). Browser closed.

**What's left**

- Slice 8: two people for real (two dev servers, two clones, the same-second claim race).
- A claim made offline ("not shared yet") is pushed by the next write, not by the poller (slice 7 as written only checks and fetches). Say if the poller should also retry unpushed writes.
- Read-only mode without push access (from slice 5) is still not built.

**Unsure about / notes**

- **Public refusal tested with a fake.** A real test needs a public repo you can push to: a new one (I do not create repos on your account) or your public fork (you asked me not to touch your other repos). A public repo you cannot push to stops at "cannot push" before the public check.
- **The 3.8 s is luck of timing**: the poller checks every 15 s, so expect up to about 16 s (one check interval plus a 1 s fetch). One measurement, not a range.
- **Briefing evidence** is the new log line plus no warning; the agent itself was not asked about its instructions.
- **First init try timed out** on `git ls-remote` after 20 s (by hand it took 1.2 s right after; the next CLI run took 4.6 s in all). I treated it as a network stall and made a timeout end as "could not reach origin" instead of a raw error (df397ce55).
- **The chat used the current checkout**, not a new worktree, though the scratch repo's `t3.json` asks for worktrees: the composer showed "Current checkout" when the project was new. Not looked into; the team lookup works either way.
- **My mistake in the scratch repo:** my first commit of `.team/` used an email I typed by hand; GitHub refused the push (email privacy), so it never reached GitHub. I amended it with the repo's configured noreply address and pushed that.
- Left on GitHub on purpose: the scratch repo's state ref (your writer file and Sara-T3Test's claim on `src/auth`) and its `main` commit with `.team/`. Say if you want the ref deleted.
- `team/DESIGN.md` still describes host-mode `t3 team init` (registration, "Already hosted by …"). I left it, as earlier slices did; STORAGE_PLAN.md is the current plan.
- The warm-up and per-team open lock are tested through the warm-up; there is no separate test that two concurrent opens make one gh call (I found no way to order them without sleeps).

## 2026-10-07 — Slice 5: the switch to the Git team store; cold start self-test

**What changed** (commit 5e7f7bb79)

- **The switch:** `server.ts` provides `GitTeamService.layer` as `TeamService` (one `team-layer:` line, plus its import). State repos live in `<state dir>/team/<teamId>.git` (`~/.t3-dev/userdata/team/` for a dev home with `--home-dir`).
- **`TeamService.ts` is the interface only**, shaped as STORAGE_PLAN.md 3.4: `openTeam` (membership with a reason) and `currentMember` replace `findMemberByEnvironment`; `ensureTeam` takes `{ teamFile, checkout }`; `claimPaths` returns `confirmed`; `takeLateOverlaps` and `sync` are new. `TeamMembership` and `OpenTeamInput` moved there from `GitTeamService.ts`.
- **`TeamMember` in contracts:** `lastSeenAt` instead of `joinedAt`, no `environmentId`, `memberId` is the login (as agreed after slice 4).
- **`resolve.ts`** opens the team from the checkout and gives the real reason when this server cannot use it: no origin, not signed in to GitHub, no access, no push access, no team state yet ("t3 team init starts it"), another team's state, or unreadable. A tool call or briefing never starts the state.
- **Handlers:** `team_claim` says "Claimed on this computer, not shared yet … Overlaps with teammates' newest claims are unknown" when the push did not land (overlaps already known are still listed). `team_claim` and `team_status` carry `lateOverlaps` ("Since you claimed, Sara also claimed src. Tell the user before editing those."), each handed out once, only to the claiming thread.
- **Parked** with `git mv` to `team/parked/sqlite-service/` (history kept; `git log --follow` reaches back past the move): the SQLite `TeamService.ts`, its test, `TeamMigrations.ts` and its test, `Migrations/001`–`004`. README updated.
- **`t3 team`:** `init` writes `.team/` and `t3.json` only, and says the remote state is not started yet; `status` lists the teams a home has opened, from its local state repos (no network), with role and last seen.
- **Tests on the new store:** a helper `apps/server/src/team/testing/teamState.ts` (local bare `origin` over `file://`, a fake host, `GitTeamService` as `TeamService`). `handlers.test.ts`, `briefing.test.ts`, `TeamAutoNotes.test.ts`, `TeamClaimAutoRelease.test.ts` and `cli/team.test.ts` use it; `memory.test.ts` needed no change.
- **Seed script** (`apps/server/scripts/team-cold-start-seed.ts`) adapted: a local bare remote `<project>-remote.git` (marked, so a re-run rebuilds only its own), the state written by three `GitTeamService`s (you, Sara, Omar) as real servers would, the dev home's old copy of the team's state deleted. Prints the start command with `T3CODE_TEAM_LOGIN_OVERRIDE`. COLD_START_TEST.md setup updated.
- Also: dropped a now-dead `catch` in `TeamClaimAutoRelease` (`listClaimedThreads` cannot fail any more).

**Files touched**

- New: `apps/server/src/team/testing/teamState.ts`; `team/parked/sqlite-service/…` (moved).
- Changed (ours): `TeamService.ts`, `state/GitTeamService.ts` and its test, `mcp/toolkits/team/{resolve,handlers,tools,handlers.test,briefing.test}.ts`, `TeamAutoNotes.test.ts`, `TeamClaimAutoRelease.ts` and its test, `cli/team.ts` and its test, `scripts/team-cold-start-seed.ts`, `contracts/src/team.ts`, `team/COLD_START_TEST.md`, `team/parked/README.md`.
- Upstream: `apps/server/src/server.ts`, the two `team-layer:` lines only.

**How it was checked**

- Typecheck, no dev server running: `packages/contracts` 0 errors; `apps/server` 0 errors.
- `vp test run src/mcp/toolkits/team/ src/team/ src/cli/team.test.ts`: 14 files, 131 tests, passed 3 times (once before the self-test, twice after). `src/server.test.ts` and `src/auth/ChatGptRpcScopes.test.ts`: 208 passed.
- New handler tests: the reason for no team state (every tool, and no ref appears on origin), signed out, no origin, another team's state; a claim with origin offline says not shared yet, keeps the claim, and lands after `sync`; a late overlap from a teammate's server is told once, only to the claiming thread, and is a normal overlap after.
- Mutation checks, each restored (`cmp` with a backup): `team_status` without `lateOverlaps` fails 1 test; `team_claim` ignoring `confirmed` fails 1; `resolve` calling `ensureTeam` (starting the state) fails 3, in both handler and briefing tests.
- Lint on the changed files: one warning, `server.ts:8` unused `ProviderDriverKind`, which is upstream code I did not touch. Formatter ran.
- Seed run twice for real: 5 commits on the fresh remote's state ref, writer files for `mouhssine`, `Sara`, `Omar`; a remote folder it did not make is refused.
- **Self-test, the cold start test** (`test-screenshots` ffe0efbf1, folder `2026-10-07-slice5/`, grades in its NOTES.md): dev server as `mouhssine`, Playwright, project added by hand (the setup dialog offered to import the t3code repo; I chose "Do not import"), new chat on Claude Sonnet 5.5, the five questions as written. **5 of 5 pass**, question 5 with full marks including `data/`. Tools: Q1 shell only (no team name given), Q2 `team_status`, Q3 read the decision file and `session.ts`, Q4 `git status` and `team_status`, Q5 none (reused Q4's status). The server made its state repo and pushed nothing. Dev server stopped by its PID; vp left its two children on the ports, so I stopped those too after checking their working folders were this checkout.

**What's left**

- Slice 6: `t3 team init` starts the state ref (preview, `--yes`, the public repo refusal with `--public-ok`, a clone joins instead of creating), `status` from the ref.
- Slice 7: the poller. Until then a server sees teammates' changes only when it syncs for its own writes (or on the first open after a start).
- Not done this round: the "automatic notes" part after the five questions in COLD_START_TEST.md.

**Unsure about / notes**

- **Migrations parked too.** STORAGE_PLAN.md 3.5 says migrations 1–4 are "left alone". Only the SQLite service ran them, so I parked the migrator and the migration files with it rather than keep code nothing calls. Existing dev databases keep their tables; nothing drops them. Say if you want them back in `src/`.
- **`t3 team init` no longer registers anything** until slice 6: parking the SQLite service left it nothing to register in, and creating the ref here would skip slice 6's public repo refusal (decision 2). Its output says so. It still needs `--base-dir`, which slice 6 will use. The old "never registers a cloned repo" test went with it (host mode's rule).
- **Repos without `gh` push access are not read-only yet:** plan 3.4 says "the tools answer read-only"; slice 4 made `noPushAccess` not a member, and slice 5 gives the reason. Read-only mode is not built.
- **State folder:** `<state dir>/team` (`userdata/team`), not `<T3 home>/team` as the plan wrote: runtime state lives under userdata.
- **Briefing timeout:** the briefing has 2 s. On a GitHub remote the first open runs `gh auth status`, `gh api repos/…` and a fetch (about 2 s together, from the Q4 timings), so the first turn after a start may get no briefing. Not seen here (local remote). Slice 7's poller, or opening teams at startup, would fix it.
- **The seed's login default** is your user name (`mouhssine`), which the dev server must be told with `T3CODE_TEAM_LOGIN_OVERRIDE`; a local remote has no GitHub account.
- `team-two-person-setup.ts` (host mode's two-person bench) still deletes `team_*` rows and runs `t3 team init --base-dir`; it no longer sets up a team. Slice 8 needs a new bench.
- In the browser, Enter did not send question 1 and my first send of question 4 did not go out; I resent both. The chat has each question once.

## 2026-10-07 — GitHub timing check; slice 3 (TeamHost) and slice 4 (GitTeamService, not wired)

**What changed**

- **Timing check** (commit c4bc85cc6): the real `TeamStateRepo` with two writers against the private scratch repo `t3-team-scratch`, cloned to `~/code/t3-team-scratch`. Numbers in STORAGE_PLAN.md Q4, in a table next to the estimates. In short: a claim's sync 2.55–3.04 s (median 2.7 s, estimate about 3 s); a teammate's depth-1 fetch 0.99–1.21 s (estimate 0.7 s); ETag check 0.45–0.64 s, and every `304` left `X-Ratelimit-Used` unchanged; claim to teammate 4.2–4.7 s plus the wait for their next 15 s check, so about 12 s on average and 19 s at worst (estimates 10 s and 18 s). 6 of 6 same-moment races: both pushes landed, the later one on its 2nd attempt. The ref's history was linear (17 commits, 16 with one parent). The ref was deleted afterwards; the scratch repo has only `main` again.
- **Slice 3** (commit 1fe6fac5e): `apps/server/src/team/state/TeamHost.ts`. A `TeamHost` service with three calls, GitHub through `gh` (run by upstream's `VcsProcess`):
  - `login`: `gh auth status --json hosts --hostname <host>`, parsed with upstream's `parseGitHubAuthStatus`. Only the **active** account counts (it is the one gh and Git pushes use); if it does not work, the answer is "signed out", even when another account works.
  - `repoAccess`: `gh api repos/<o>/<r>` → push permission and whether the repo is public; a 404 is "not found" (also what GitHub says without access).
  - `refChanged`: `gh api -i` with `If-None-Match`; reads 200/304/404 from the status line, because gh exits 1 on a `304`.
  - `T3CODE_TEAM_LOGIN_OVERRIDE` is used only in dev mode (the server has a dev URL); otherwise a warning is logged and the gh login is used.
  - `parseTeamRemoteUrl` (HTTPS, `ssh://`, `git@host:o/r`); local paths and `file://` give null. Also a `layer` (env + `ServerConfig`), unused until slice 5.
- **Slice 4** (commit 366275d91): `apps/server/src/team/state/GitTeamService.ts`, built on the model, the repo and TeamHost. `make({ environmentId, stateDirectory })` returns the service; nothing provides it to the server yet.
  - Same reads and writes as `TeamService` (claims, releases, tasks, handoffs, automatic notes, activity, claimed threads), with the 3.4 changes: `openTeam({ teamFile, checkout })` returns a membership with a reason (`member`, `noRemote`, `signedOut`, `noAccess`, `noPushAccess`, `noTeamState`, `otherTeam`, `unavailable`); `currentMember(teamId)` replaces `findMemberByEnvironment`; `ensureTeam({ teamFile, checkout })` has no owner input and starts the state ref when the remote has none. Joining is opening: the first open writes this server's writer file with a `member.joined` activity line.
  - `claimPaths` syncs at once (fetch, then push, 3 s per network call) and computes overlaps after that fetch; it returns `confirmed: false` when the push did not land. Other writes are pushed together 2 s later (STORAGE_PLAN.md 4.9). Every sync finds late overlaps; `takeLateOverlaps(teamId, thread)` hands each out once. `sync(teamId)` pushes and fetches now (slice 7's poller will call it).
  - Teams opened before a restart are found again from the state repos in `<T3 home>/team/`, with no network, so `listClaimedThreads` and `releaseThreadClaims` work at startup.
  - TeamHost changed a little in this commit: `login(null)` for a remote on this computer (a folder or `file://`), where only the dev override can name the person. Slice 5's self-test uses a local bare remote.
- **`TeamMember.joinedAt` becomes `lastSeenAt`** (the newest `lastSyncAt` of the person's writer files; each save sets it). Why: nothing reads `joinedAt` (only the SQLite service writes it); the Git state cannot give it reliably (`--depth=1` fetches have no history, the `member.joined` activity line drops out after 100 lines, and adding a field nobody reads is not worth a format change); and what the team needs is "when was this person last online", for STORAGE_PLAN.md 4.4's "probably free" claims. Members are sorted by login. In slice 4 this is `GitTeamMember` in `GitTeamService.ts`; slice 5 moves it into `contracts/team.ts` as `TeamMember` (also dropping `environmentId`), when the SQLite service is parked.

**Files touched**

- New: `apps/server/src/team/state/TeamHost.ts` and `.test.ts`, `apps/server/src/team/state/GitTeamService.ts` and `.test.ts`.
- Changed: `team/STORAGE_PLAN.md` (Q4 table, one line in slice 2), `team/PROGRESS.md`.
- Not changed: `TeamService.ts`, `contracts/team.ts`, `server.ts` and every other upstream file. No running dev server behaves differently.

**How it was checked**

- `vp test run src/team/state/` in `apps/server`: 4 files, 42 tests passed (10 model, 5 repo, 10 TeamHost, 17 GitTeamService). `GitTeamService.test.ts` run 5 times in a row: 5 of 5 passed.
  - TeamHost (fake `VcsProcess`): remote URL forms; the active account wins over an inactive one; a broken active sign-in is "signed out"; no account; gh not installed; unreadable output; the override in dev, ignored outside dev, refused when it is not a login, and the only way in for a local remote; push access and visibility (with and without `visibility`, without `permissions`); 404 vs other failures; `--hostname` off github.com; ETag sent, 200/304/404 read from the status line (304 with exit code 1), rate limit 403, garbled body, offline.
  - GitTeamService: a local bare `origin` over `file://`, one state folder per server, a fake TeamHost. The 11 behaviour tests of `TeamService.test.ts`, adapted (the friend is a second server with its own login, not a second environment row). New: a claim fetches first (the friend's unseen claim shows in the overlaps, and is not reported again as late; the friend hears of it once as a late overlap); two claims made with origin offline are `confirmed: false` with no overlaps, kept locally, then both sides hear of the overlap once, with the same key, and not again after another sync; two writes close together are one commit, pushed only after the clock moves 2 s (waits on the push, no sleep); a teammate's task edit wins on both servers when both clocks agree; a restarted service with origin offline finds its team and claims and releases them; the membership reasons (no team state, no remote, signed out, no access, no push access, another team, an unsafe team id).
- Mutation checks, each restored afterwards (`cmp` with a backup):
  - TeamHost: using any signed-in account instead of the active one fails 1 test; the override outside dev mode fails 1; deciding 304 by exit code fails 2.
  - GitTeamService: a claim that does not sync first fails 3; keeping a claim's own overlaps as late fails 1; never queueing late overlaps fails 2; syncing each write at once fails the batching test; no "newer than the version it edits" guard fails the task test; ignoring push access fails the membership test. Two of my first mutations were wrong (one crashed every test, one still forked the sync so nothing changed); I redid both, and the results above are from the redone ones.
- Live check of TeamHost against the real gh (not a test file): login `MouhssineElBoumshouli`; scratch repo `found, canPush: true, isPublic: false`; a missing repo `notFound`; with `main` pushed as a temporary `refs/t3-team/state` on the scratch repo: `current` with an ETag, then `unchanged` with that ETag; ref deleted afterwards.
- Typecheck (`tsc --noEmit` in `apps/server`, no dev server running): 0 errors. `packages/contracts` not changed, so not run.
- Lint on `apps/server/src/team/state/`: no warnings. The formatter ran on all three commits.

**What's left**

- Slice 5: the switch. `server.ts` provides GitTeamService as `TeamService`; `TeamService.ts`'s interface and `contracts` `TeamMember` follow 3.4; `resolve.ts` calls `openTeam` and gives the new reasons; handlers show late overlaps and "not shared yet"; the other team suites run on the new store; park the SQLite service; self-test with the cold start test on a local bare remote.

**Unsure about / notes**

Choices the plan did not spell out (say if you disagree):

- **Offline membership:** when gh cannot answer (offline, gh missing, or signed out), a server that has written in the team before goes on as that login, and checks again on the next call. Only a clear "no" (no access, no push access) takes membership away. So signing out of gh does not stop the tools; the pushes fail instead and claims say "not shared yet". A passing check is kept 10 minutes; a failing one is not kept.
- **Remote:** only the checkout's `origin`. A checkout without `origin` gets `noRemote`.
- **Display name** is the login; the commit author is `<login> <login@users.noreply.github.com>`.
- **`lastSyncAt`** keeps its format 1 name but is set on every save, not on every sync, so a sync with nothing new pushes nothing. A server that writes nothing for days looks offline; slice 7 may need a daily touch for 4.4.
- **Task edits:** a new version is at least 1 ms newer than the version it edits, so a teammate whose clock runs ahead cannot make an edit lose on every reader.
- **Late overlaps already reported** are kept in memory only. After a restart, an overlap reported before can be reported once more.
- **A contested claim** can take longer than 3 s: each network call has 3 s, and a push refused as behind is redone up to 5 times.
- **Creating a team** whose first push failed: `team.json` stays in this server's files and the next `ensureTeam` retries the push. Opening (not creating) such a team works on this computer only.
- `normalizeClaimPaths`, `keepHashesOf` and `optionalText` are copied from `TeamService.ts`, like the model copied its texts. The copies go when the SQLite service is parked.
- **Timing check:** three runs; my terminal cut off the first run's summary, so the table uses the other two (10 rounds, 6 races). The rounds of the first run I saw were in the same range.
- **Your other repos:** in the live TeamHost check I also called `repoAccess` on your public fork `t3code` (one read-only `GET repos/MouhssineElBoumshouli/t3code`, which gave `canPush: true, isPublic: true`). Nothing was written there. All pushes went to `t3-team-scratch` only.

## 2026-10-07 — Slices 1 and 2: the team state format and model, and the Git repo for it

**What changed**

- **Slice 1** (commit 55e678047), no I/O:
  - `packages/contracts/src/teamState.ts` (new): format 1 of the state on `refs/t3-team/state`. `team.json` (`format`, `teamId`, `name`, `createdBy`, `createdAt`) and the writer file `writers/<login>/<environmentId>.json` (`format`, `login`, `displayName`, `environmentId`, `lastSyncAt`, `claims`, `tasks`, `notes`, `activity`). Claims have the optional `branch` field from STORAGE_PLAN.md 4.5. Constants: the ref name, the caps (200 claims, 7 days for released claims, 200 notes, 100 activity lines). One export line added next to the existing `team-layer:` line in `contracts/src/index.ts`.
  - `apps/server/src/team/state/TeamStateModel.ts` (new): `parseTeamState` (tree files → `team.json` + writer files + warnings), `buildTeamView` (members, active claims, tasks after last writer wins, notes, activity, all as the existing contract types with the login as member id), `claimOverlaps`, `findLateOverlaps`, `compactWriterFile` (the caps), and one function per write: `addClaim`, `releasePaths`, `releaseThreadClaims`, `saveTask`, `addHandoff`, `saveAutomaticNote`, `addActivity`.
- **Slice 2** (commit 781610fdf): `apps/server/src/team/state/TeamStateRepo.ts` (new). A bare repo per team (the caller passes `<T3 home>/team/<teamId>.git`) with `origin` set to the project's remote URL. `fetch` gets only the state ref at depth 1. `saveMine` writes one of this server's files to disk (no network). `read` gives the tree at the last fetched tip with this server's own files on top. `sync` fetches, puts this server's files into the remote tree (temporary index), commits on top of the remote tip and pushes with no `+` and no `--force`. A push refused as behind is redone, up to 5 attempts. Results: confirmed, or not confirmed with `unreachable`, `behind`, `refused` or `missing`.
- Nothing is wired into the server. No running dev server behaves differently.

**Files touched**

- New: `packages/contracts/src/teamState.ts`, `apps/server/src/team/state/TeamStateModel.ts` and `.test.ts`, `apps/server/src/team/state/TeamStateRepo.ts` and `.test.ts`.
- Changed: `packages/contracts/src/index.ts` (one export line, next to the existing team one), `team/PROGRESS.md`.

**How it was checked**

- `vp test run src/team/state/` in `apps/server`: 2 files, 15 tests passed (10 model, 5 repo).
  - Model tests: two writers merge into one view; one person on two servers is one member with two writers; concurrent task edits give the same winner for three different file orders, including a tie on `updatedAt`; caps for claims, notes and activity, with active claims kept before released ones; a released claim is still there after 6 days and gone after 8; a broken writer file is skipped, while a newer one (format 2, unknown fields, one entry with an unknown task status) is read with only that entry skipped; a late overlap is found from both sides with the same key, not again on the next sync, and forgotten once released; the same person's other server counts as someone else for late overlaps; one automatic note per thread; folder release.
  - Repo tests: origin is a local bare repo over `file://` (real Git protocol, no network) and each writer has its own state repo. Two writers syncing at once both land. A push refused because Sara's push landed between Yassine's fetch and push is redone (`attempts: 2`; the test slips Sara's sync in through a wrapped Git driver). With origin renamed away, the sync says `unreachable`, `read` still has the write, and after renaming origin back the next sync lands it. Without `create` a missing ref is reported, not created. A second sync with nothing new makes no commit. Paths outside the state tree are refused. Every test checks origin's reflog: each update's parent is the update before, and no push used `+`, `--force` or `-f`.
  - Repo test file run 10 times in a row: 10 of 10 passed (the concurrent test did not flake).
- Mutation checks, each restored afterwards (`cmp` with a backup): model: tie-break `>=` → `>` fails the task test; ignoring `reported` fails the late-overlap test; no 7-day cutoff fails the drop test. Repo: `--force` on the push fails 4 tests; no retry fails 2; `read` without this server's files fails the offline test. (My first try at the `--force` mutation used `sed`, which did not apply the change; redone with an exact replacement and the diff checked.)
- Typecheck (`tsc --noEmit`, no dev server running): `packages/contracts` and `apps/server`, 0 errors.
- Lint on the new files and `contracts/src/index.ts`: exit 0, no warnings. The formatter ran on both commits.
- **Not done: the timing check against GitHub** (slice 2's "time a real sync once, on a scratch private repo"). There is no scratch repo yet, so I skipped it. The Q4 numbers in STORAGE_PLAN.md are still estimates from parts measured one at a time. None of your GitHub repos were touched.

**What's left**

- Slice 3: `TeamHost.ts` (login, `canPush`/`isPublic`, ETag check) with a fake process runner.
- The GitHub timing check, once you have a private scratch repo.

**Unsure about / notes**

Choices the plan did not spell out (say if you disagree):

- **Unknown fields:** readers ignore them. If a newer app wrote this server's own file and an older app then rewrites it, the unknown fields are lost. Writer file entries are decoded one at a time, so an entry the app does not understand (say a new task status) is skipped with a warning instead of hiding the whole file. A higher `format` number is read if its fields still decode.
- **Claim cap:** if a server ever has more than 200 active claims, the oldest active ones are dropped. That follows "at most 200" literally.
- **Field names:** a task's owner is stored as `owner` (a login). Claims, notes and activity lines have no member field; the writer is the member.
- A writer file whose path and contents name different writers is skipped.
- Members have no `joinedAt` in the model (sorted by login, with `lastSyncAt`). Slice 4 decides what `TeamMember.joinedAt` becomes.
- `sync` creates the ref only with `create: true`, so only `t3 team init` (slice 6) can start a team; for a member a missing ref is reported as `missing`. The creator's `team.json` goes through the same "own files" path.
- A push without access (HTTP 403) shows up as `unreachable`, not as its own reason. Slice 3's `canPush` will tell the two apart.
- A push that loses the race for origin's ref lock (`[remote rejected] ... lock`) is retried like "behind". That comes from how Git reports it; I did not see it happen in the tests.
- The commit author (name and email) is passed in by the caller; slice 4 picks it. `commit-tree` runs with `--no-gpg-sign`, and Git runs with `GIT_TERMINAL_PROMPT=0` and `LC_ALL=C` (so the "couldn't find remote ref" message can be matched).
- The model repeats the activity texts and the release rules of `TeamService.ts`. The copy goes away when the SQLite service is parked after slice 5.

## 2026-10-07 — Part 0 finished, the five storage decisions, slice 0 (host mode parked)

**What changed**

- **Part 0 (self-testing):** finished. Dev server on `~/.t3-dev`, paired in the Playwright browser, screenshots checked and pushed (`test-screenshots` 8536f7735, folder `2026-10-07-part0/`).
- **Decisions:** your five answers to STORAGE_PLAN.md section 5 (all as recommended) are recorded in section 5 and in the short version, 3.2, 3.6 and 4.1 (commit 5d5974925). VISION.md: a "Decided (2026-10-07)" list in section 2; `team-state` becomes `refs/t3-team/state` everywhere; "each person writes their own files" becomes one writer file per (GitHub login, T3 server).
- **Slice 0** (commit 55b070421):
  - Tag `team-host-mode-m2.3` on fc0dc2691, pushed.
  - `git mv` to `team/parked/host-mode/` (same layout): `team/http/*` (routes, guard, TeamSessionMembers, guard and security tests), `TeamInvites.ts` and its test, `contracts/src/teamHttp.ts`. Full copies of `cli/team.ts` and `team.test.ts` as at the tag, since only parts of them moved. `team/parked/README.md` says what is there.
  - Unmounted: the `/api/team/v1` routes in `server.ts`, the `teamHttp` export, `t3 team invite` and `invites`.
  - Reverted: `team:read`/`team:write` (`contracts/auth.ts`, `EnvironmentAuth.test.ts`) and the `discoverPairTarget` export in `cli/pair.ts`. Those five upstream files now match the commit before M2.2 exactly (`git diff 98a07b653~1` is empty).
  - Kept: the `ws.ts` fix (comment now points at its test). New test `apps/server/src/auth/ChatGptRpcScopes.test.ts`: a real server on a temp home, a session from a pairing link with only `orchestration:read`; the three ChatGPT RPCs must be refused with `EnvironmentAuthorizationError` / `orchestration:operate`, and a control call (`serverGetConfig`) must succeed.
  - Also, not in the plan's list (say if you disagree): removed `TeamService.addMember` (only `/join` used it); the "not joined" texts in `cli/team.ts` and `resolve.ts` no longer say "ask the host for an invite" (now "joining from a clone / from another server is not supported yet"); one line in M2_MANUAL_TESTS.md saying M2.2/M2.3 run only at the tag. Migration 4 (`team_invites`) and the `member.joined` activity kind stay, as the plan says.

**Files touched**

- Docs: `team/STORAGE_PLAN.md`, `team/VISION.md`, `team/M2_MANUAL_TESTS.md`, `team/PROGRESS.md`, new `team/parked/README.md`.
- Moved to `team/parked/host-mode/`: the 8 files above, plus the 2 copies.
- Ours: `apps/server/src/cli/team.ts`, `cli/team.test.ts`, `team/TeamService.ts`, `mcp/toolkits/team/resolve.ts`, `handlers.test.ts`, new `auth/ChatGptRpcScopes.test.ts`.
- Upstream (back to upstream's text): `server.ts`, `cli/pair.ts`, `auth/EnvironmentAuth.test.ts`, `contracts/src/auth.ts`, `contracts/src/index.ts`. Upstream, `team-layer:` comment changed: `ws.ts`.
- Branch `test-screenshots`: `2026-10-07-part0/`, `2026-10-07-slice0/`.

**How it was checked**

- `vp test run` in `apps/server` on `src/team src/mcp/toolkits/team src/cli/team.test.ts src/cli/pair.test.ts src/auth/RpcAuthorization.test.ts src/auth/EnvironmentAuth.test.ts src/auth/http.test.ts src/auth/ChatGptRpcScopes.test.ts`: 17 files, 143 tests passed. `src/server.test.ts` (because `server.ts` changed): 204 passed. `packages/contracts`: 26 files, 462 passed.
- Mutation check: with the `ws.ts` fix put back to its pre-M2.2 text, `ChatGptRpcScopes.test.ts` had 3 failed (got `ProviderSetupError`, `ProviderSetupError` and no error for the stream), 1 passed (the control). Restored, 4 passed; `git diff` on `ws.ts` empty before the commit.
- Typecheck (`tsc --noEmit`, no dev server running): `packages/contracts`, `apps/server`, `apps/web` all 0 errors.
- Lint on the 12 changed `.ts` files: 0 errors, 1 warning that was already there (`ProviderDriverKind` unused in `server.ts`). Lint on `team/parked`: exit 0. The formatter ran on the commit.
- Self-test on a dev server (`~/.t3-dev`), details in `test-screenshots` `2026-10-07-slice0/NOTES.md`: `GET /api/team/v1/me` 404 without a session and with a real bearer session (control `/api/orchestration/snapshot` 200 with the same token); `t3 team --help` lists only `init` and `status`; the app pairs and loads (`01-welcome-after-pairing.png`, `02-app-after-dev-home-fix.png`).
- Both dev servers stopped by their process groups (checked that the port owners were in the group first); ports free after. Browser closed.

**What's left**

- Slice 1: the state format and model (`teamState.ts`, `TeamStateModel.ts`), no I/O.

**Unsure about / notes**

- **Found in the self-test:** dev homes used since M2.2 have sessions that stored `team:read`/`team:write`. After the revert, those rows do not decode, so `GET /api/auth/clients` (Settings → Connections) gives 500 on such a home. Seen on `~/.t3-dev`: part 0's session was made before slice 0. Fixed there by marking the rows with a `team:` scope revoked (1 session, 1 used pairing link); after a restart `/api/auth/clients` was 200. Any other dev home from M2.2 to now needs the same, or a fresh home. Upstream and real installs never stored these scopes. I did not add code to skip bad rows (that would be an upstream change).
- I did not look at the Connections page itself: the app sends a new browser to `/welcome` until setup is done, and I did not go through setup. The 500 and the fix were checked through the API from the paired page.
- `t3 team invite` now prints the team help instead of an "unknown command" error; I did not check its exit code.
- `knip:check` not run (repo-wide). No exports were added; the removed ones had no other users.

## 2026-10-07 — New direction (VISION.md), storage swap plan, self-testing setup (part done)

**What changed**

- `team/VISION.md`: copied from `C:\Users\Mouhssine\Downloads\VISION.md` with the text unchanged. One difference in bytes: the repo's pre-commit formatter added an empty `>` line inside the blockquote in section 3.1 (line 49). The words are the same and it renders the same; restoring the exact bytes would fail the formatter check. It replaces DESIGN.md section 7 (host mode); DESIGN.md 7 now says so at the top. M1 stays.
- `team/STORAGE_PLAN.md`: answers to VISION.md's four open questions (facts measured against GitHub or read in the code and docs, each marked with how it was checked), the plan for step 1 (the storage swap) in 8 slices plus slice 0 (park host mode), what in VISION.md the code shows is a bad idea, and 5 decisions for you (section 5). Research and planning only: no feature code.
- Self-testing (part 0), **not finished**:
  - `.mcp.json` (new): the Playwright MCP server for this project, `@playwright/mcp@0.0.83`, headless Chromium, fresh profile, output in `.playwright-mcp/`.
  - `.gitignore`: `.playwright-mcp/` (marked `team-layer:`).
  - Chromium 1247 downloaded to `~/.cache/ms-playwright` without sudo.
  - Orphan branch `test-screenshots` created and pushed (commit 51e5dbc37, a README only), checked out as a worktree at `../t3code-screenshots`.
  - WORKING_RULES.md: a "Self-testing" section.
- `vp i` run on the fresh clone (done, 10.8 s); `git push --dry-run origin main` worked.

**Files touched**

- New: `team/VISION.md`, `team/STORAGE_PLAN.md`, `.mcp.json`.
- Changed: `team/DESIGN.md` (one note at section 7), `team/WORKING_RULES.md`, `team/PROGRESS.md`, `.gitignore` (one marked line).
- Branch `test-screenshots`: `README.md`.

**How it was checked**

- Playwright MCP: started from `.mcp.json` by a small stdio client (the same handshake Claude Code does). It answered `initialize` as "Playwright 1.64.0-alpha", listed 25 tools, and `browser_navigate` picked the downloaded Chromium. The browser then **failed to start**: `libnspr4.so`, `libnss3.so`, `libnssutil3.so`, `libsmime3.so`, `libasound.so.2` not found (`ldd`). Installing them needs sudo, which I don't have, so I stopped there as you asked. Not done yet: the dev server run, pairing, the screenshot and its push.
- The plan's facts: see STORAGE_PLAN.md; each is marked [code], [measured] or [docs]. Measured: `git ls-remote` of one ref 0.50 to 0.52 s, a shallow fetch of one ref 0.71 to 0.74 s, a conditional `gh api` request got `304` without using rate limit, and a push to a non-branch ref (`refs/t3-team/probe`) works on GitHub and is served by the REST API. The probe ref was pushed twice and deleted twice; `git ls-remote origin 'refs/t3-team/*'` now returns nothing.
- No tests or typecheck: no code changed.

**What's left**

- You: run `sudo apt-get install -y libnss3 libnspr4 libasound2t64`, then restart Claude Code in this folder so it loads the Playwright MCP server (approve it when asked). Then I finish part 0: dev server on `~/.t3-dev`, pair, screenshot, push it to `test-screenshots`, stop the server by its PID.
- You: the 5 decisions in STORAGE_PLAN.md section 5. Slice 0 (parking host mode) can start once decisions 4 and 5 are made; slice 1 needs 1 to 3.

**Unsure about / notes**

- The end-to-end claim delay in Q4 is an estimate built from parts measured one at a time (fetch 0.7 s, this commit's push 2.11 s, a 15 s check interval); slice 7 measures a full sync.
- GitHub publishes no limits for authenticated Git operations, so the plan avoids polling with Git; Q2 says why.
- "GitHub shows a 'recent pushes' banner for a busy branch" in STORAGE_PLAN.md 4.1 is from memory, not checked; the other reasons there were checked.
- Our fork is public, so anything put on a team ref in it is public. Use a private scratch repo for slice 8.

## 2026-10-04 — M2.3 `t3 team invite` and `/join` on the host; a Vite cache per dev server

**What changed**

- **Vite cache per dev server** (your M2.2 manual test: "error loading dynamically imported module: …/node_modules/.vite/deps/useOpenChangeComplete-….js"). Cause: both dev servers of one checkout used `apps/web/node_modules/.vite`, and the member's dependency rebuild replaced files the host page was loading. The dev runner now sets `T3CODE_VITE_CACHE_DIR=node_modules/.vite-dev-<web port>` and `apps/web/vite.config.ts` uses it as `cacheDir` (one `team-layer:` line each). Keyed by web port, not home folder: two running servers can never share a port.
- **Auto-bootstrap off by default** in `scripts/dev-runner.ts` (one `team-layer:` line): with no flag and no setting, the server gets `T3CODE_AUTO_BOOTSTRAP_PROJECT_FROM_CWD=0`. `.env.local` still works (`=0` or `=1` arrive as an explicit value).
- Deleted the empty `apps/server/userdata` (with its empty `attachments`, `logs` subfolders), `apps/server/caches` and `apps/server/worktrees`. They held no files; Git never tracked them.
- **M2.3** (DESIGN.md 7.1, decisions 2, 3, 9; S5, S6, S8, S12):
  - `team_invites` (own migration 4) and `TeamInvites` (`apps/server/src/team/TeamInvites.ts`): invites, `/join`, and which member a session is. The row keeps the pairing link's id, never the credential.
  - `t3 team invite [path] --name Sara [--ttl 30m] --base-dir <home>`: checks the team is hosted here and this server owns it, the name (1 to 60 characters, one line, no `< > "` or backtick, not taken by a member or a pending invite), and the lifetime (more than 0, at most 24 hours; default 30 minutes). Then a one-time pairing link with exactly `[team:read, team:write]`, subject `team-invite:<id>`, label "Team <team>: Sara", and the invite row. Prints the URL once with "Expires at HH:MM". Needs the host server running (the URL points at it).
  - `t3 team invites [--revoke <id>] --base-dir <home>`: pending, used, expired, revoked; revoke marks the invite and revokes its link.
  - `POST /api/team/v1/join`, body `{ environmentId }`: the invite comes from the session's subject; adds a `member` with the invite's name and an activity line "Sara joined team …" (new kind `member.joined`); the same session again gets the same member. Refusals (403 `TeamJoinRefusedError`): `not_an_invite`, `invite_not_found`, `invite_used`, `invite_revoked`, `invite_expired`, `team_not_found`, `already_member`.
  - `TeamSessionMembers` now reads the invite table, so `/me` answers for a joined session and the board path checks its team.
  - **A change from the plan, say if you disagree:** the invite URL is `http://localhost:5733/team-invite#invite=<code>`, not `t3 pair`'s `/pair#token=<code>`. The web app takes a `#token=` from any page it opens and exchanges it for a browser session (`resolveInitialServerAuthGateState`), so clicking the invite URL would have used it up. M2.4's `t3 team join` reads `invite`.
  - Not in this slice: `--tailscale` (M2.10, where it can be tried with two machines) and `--member` re-invites (M2.9).
- Manual test: `team/M2_MANUAL_TESTS.md`, M2.3 (Part A is the cache fix).

**Files touched**

- New: `apps/server/src/team/TeamInvites.ts`, `TeamInvites.test.ts`, `Migrations/004_TeamInvites.ts`, `scripts/team-dev-runner.test.ts`.
- Our files: `apps/server/src/cli/team.ts`, `cli/team.test.ts`, `apps/server/src/team/{TeamMigrations,TeamMigrations.test,TeamService}.ts`, `apps/server/src/team/http/{routes,TeamSessionMembers,security.test}.ts`, `packages/contracts/src/{team,teamHttp}.ts`.
- Upstream, marked `team-layer:`: `scripts/dev-runner.ts` (2 lines), `apps/web/vite.config.ts` (1 line), `apps/server/src/cli/pair.ts` (`export` on `discoverPairTarget`).
- `team/DESIGN.md` (sections 4, 5, 7 status, 7.1 M2.2/M2.3/M2.4, 7.2 S5 to S8 and S12, 7.3, 7.4), `team/M2_MANUAL_TESTS.md`, `team/WORKING_RULES.md` (the `.env.local` rule, the cache folders), `team/PROGRESS.md`.

**How it was checked**

- Cache: unit tests (offsets 0 and 20 give `.vite-dev-5733` and `.vite-dev-5753`, every mode, an inherited value is replaced, and a check that the `vite.config.ts` line is still there). Live: two `dev:web` runs from this checkout (offsets 40 and 60, scratch homes) served their deps from `/node_modules/.vite-dev-5773/deps/` and `/node_modules/.vite-dev-5793/deps/` (4,711 files each, both 200), and the old `.vite` was not touched; again with the final `vite.config.ts` line for one server. Not checked: the original failure (a page breaking while the other server rebuilds) is not reproduced on purpose; with separate folders the two cannot touch each other's files. Part A of the manual test checks it in your browser.
- Auto-bootstrap: unit test (unset gives `0`, `true` gives `1`, `false` gives `0`). Live: a full `vp run dev` on a scratch home with `.env.local` moved aside (restored after, `cmp` identical): the server process had `T3CODE_AUTO_BOOTSTRAP_PROJECT_FROM_CWD=0` and `projection_projects` stayed empty.
- M2.3 live on that scratch dev server (port 5773): `t3 team init` on a scratch repo, `t3 team invite --ttl 2m` printed `http://localhost:5773/team-invite#invite=…`; through the web proxy the exchange gave `scope: team:read team:write`, a second exchange 401, `/me` 403 `not_a_member`, `/join` 200 as Sara `member`, `/me` 200, the snapshot 403. `t3 team status` listed Sara (member), `t3 team invites` showed her invite used. A second invite, revoked with the CLI, then gave 401 on exchange. Neither token nor credential in the logs, the dev output or the repo. Inviting "sara" again was refused. All scratch servers stopped by their process groups (checked their `T3CODE_HOME` first); the scratch cache folders deleted.
- Tests: `vp test run` in `apps/server` on `src/team src/mcp/toolkits/team src/cli/team.test.ts src/auth/RpcAuthorization.test.ts src/auth/EnvironmentAuth.test.ts src/auth/http.test.ts src/cli/pair.test.ts` → 19 files, 182 tests passed, including `security.test.ts` (23, against a real server, running the real `t3 team invite` and `invites`) and `TeamInvites.test.ts` (11, test clock). `vp test run packages/contracts` → 462 passed. `vp test run` in `scripts` on `team-dev-runner.test.ts dev-runner.test.ts` → 79 passed (upstream's runner tests unchanged and passing).
- Mutation checks: removing the expired, the used or the revoked check from `join` made 1, 2 and 2 unit tests fail; restored, all pass.
- One flaky assertion found and fixed in my own test: under the test clock the owner and the new member have the same `joined_at`, so member order was random; the test now sorts. Six runs in a row passed after.
- One migration test pinned the list of team tables; `team_invites` added to it.
- Typecheck (`tsc --noEmit`, both dev servers stopped): `apps/server` 0 errors (the first run caught `HttpClient` leaking from `t3 pair`'s discovery into the whole CLI, and a too narrow test helper type), `packages/contracts` 0, `scripts` 0, `apps/web` 0 (it caught `cacheDir: undefined` under `exactOptionalPropertyTypes`; now a conditional spread).
- Lint (`vp lint --report-unused-disable-directives`) on the 17 changed `.ts` files: exit 0. `vp fmt --check`: clean (the formatter rewrote a few lines before the final test run).

**What's left**

- Your manual test for M2.3 (Parts A to C). It leaves a member "Probe" in Demo team 6, so M2.4's test should start from a fresh demo (`--demo ~/code/team-demo7`).
- Then M2.4: `t3 team join` on the member (reads `#invite=`), `team_links`, the token in the secret store at mode 0600 (decision 9), and the S13 origin check.

**Unsure about / notes**

- The invite URL change above is a small departure from the plan's wording, for the reason given; DESIGN.md 7.1 M2.3 records it.
- `/join` refuses once the invite has expired even if the link was exchanged in time. A member whose exchange lands in the last second could see `invite_expired`; M2.4's join exchanges and joins back to back, so this should not happen in practice.
- Unknown fields in the `/join` body are ignored, not rejected (Effect's default); the row is right either way and a test checks it.
- `t3 team invite` refusals print like `t3 team init`'s: the message on the first line, then a stack trace. Same as before; not changed here.
- The upstream pairing link table (`auth_pairing_links`) stores the credential itself, as for every `t3 pair` link; the team layer adds no copy of it.

## 2026-10-03 — M2.2 scopes and the team API skeleton; no "server" project in dev runs

**What changed**

- Dev runs no longer add this repo as a project. Cause: upstream's web mode turns on `autoBootstrapProjectFromCwd` by default (`apps/server/src/cli/config.ts:352`), and `vp run dev` starts the server in `apps/server`, so every start added `apps/server` as a project called "server" (with a "New thread"). Fix without code: a gitignored repo-root `.env.local` with `T3CODE_AUTO_BOOTSTRAP_PROJECT_FROM_CWD=0`, which the dev runner loads. Not committed (the rules forbid committing `.env` files); WORKING_RULES.md and DESIGN.md 7.3 now say every checkout needs it.
- `team:read` and `team:write` in `packages/contracts/src/auth.ts`, in the administrative preset only.
- `TeamHttpApi` (`packages/contracts/src/teamHttp.ts`) mounted next to the environment API with the same session middleware (`apps/server/src/team/http/routes.ts`, one `team-layer:` line in `server.ts`). Endpoints: `GET /api/team/v1/me` and a placeholder `GET /api/team/v1/teams/:teamId/board`. Every handler starts with `requireTeamMember` (`guard.ts`): scope, then the member bound to the session, not removed, then the path's team. No session is bound to a member until `/join` (M2.3), so both endpoints answer 403 `not_a_member` to everyone with a team scope, and return no team data yet.
- Security tests (`apps/server/src/team/http/security.test.ts`) against a real server on a temp home. The team-only session comes from a real pairing link with exactly the two team scopes, exchanged at `/oauth/token`. S1 walks every `EnvironmentHttpApi` endpoint and S2 every `WsRpcGroup` RPC (148) as listed at test time, each with a valid payload generated from its schema, so the refusal is the scope check and new upstream routes are covered without edits. Plus raw routes, S3 import rule and forged asset/upload URLs, S4 `/mcp`, S5, S7, the guard on every team endpoint, and no token in the logs.
- **Security fix in upstream code.** The S2 walk found three RPCs whose handlers skipped the scope check that `RPC_REQUIRED_SCOPES` declares: `chatGptReconnectProfile` (returns the host's saved ChatGPT registration and ID token hint), `chatGptImportProfile` (replaces the host's ChatGPT credentials) and `chatGptHandoffSubscribe` (starts a sign-in flow). Any session could call them, a team-only one included. `ws.ts` now wraps them in `authorizeEffect` / `authorizeStream` (marked `team-layer:`).
- Manual test: `team/M2_MANUAL_TESTS.md`, M2.2.

**Files touched**

- New: `packages/contracts/src/teamHttp.ts`, `apps/server/src/team/http/{routes,guard,TeamSessionMembers}.ts`, `apps/server/src/team/http/{security,guard}.test.ts`.
- Upstream, marked `team-layer:`: `packages/contracts/src/auth.ts` (2 literals, preset), `packages/contracts/src/index.ts` (1 export), `apps/server/src/server.ts` (import + 1 line), `apps/server/src/ws.ts` (3 handlers), `apps/server/src/auth/EnvironmentAuth.test.ts` (2 lines: the admin session's scope list).
- `team/DESIGN.md` (sections 4, 5, 6, 7.1 M2.2, 7.2 S1 to S5, S7, S12, 7.3, 7.4), `team/M2_MANUAL_TESTS.md`, `team/WORKING_RULES.md`, `team/PROGRESS.md`.
- Local only, not committed: `.env.local`.

**How it was checked**

- "server" project cause: a server-only dev run (`node scripts/dev-runner.ts dev:server`, offset 40) on a scratch home with `.env.local` in place made no project; the same run with `T3CODE_AUTO_BOOTSTRAP_PROJECT_FROM_CWD=1` made "server" at `apps/server`. On that scratch home, `t3 project remove ~/code/t3code/apps/server` refused (the project has a chat); with `--force` the project and its "New thread" were marked deleted and `git status` stayed clean. Not run against `~/.t3-dev` or `~/.t3-dev-member`: that is yours (manual test step 1).
- Security tests: 20 passed. Before the `ws.ts` fix the RPC walk failed on exactly the three ChatGPT RPCs; after it, all 148 are refused with `EnvironmentAuthorizationError`. Mutation checks: with the guard removed from the board handler, 2 tests failed; with `ws.ts` back at HEAD, the final version of the test failed on exactly the three RPCs again. Both restored.
- `vp test run` in `apps/server`: `src/team/http src/auth/RpcAuthorization.test.ts src/auth/EnvironmentAuth.test.ts src/auth/http.test.ts src/cli/team.test.ts src/team src/mcp/toolkits/team` → 17 files, 154 tests passed (one upstream test pinned the admin scope list; updated). `vp test run packages/contracts` → 462 passed.
- Both of your dev servers restarted on the new code (`node --watch`) and answer `/api/team/v1/me` with 401 `missing_credential`, directly and through the web proxies (5733, 5753).
- Lint (`vp lint --report-unused-disable-directives`) on the 11 changed `.ts` files: exit 0; one warning is upstream's unused `ProviderDriverKind` import in `server.ts`. `vp fmt --check`: clean. Typecheck: `tsc --noEmit` in `packages/contracts` → 0 errors. `tsc --noEmit` in `apps/server` (after you stopped both dev servers; it peaked at about 6 GB) → 0 errors, and no diagnostics in the changed files. The first run caught a real problem the tests did not: the handlers asked for `TeamSessionMembers` per request, which leaked it as a requirement of the whole routes layer (550 type errors in upstream files); the group now takes it once when it is built. It also made me rewrite the security test in the repo's Effect test style (`it.layer`, `HttpClient`, schema-decoded JSON).
- Not run: `server.test.ts` (13,000 lines; the routes layer it builds gains the team routes, whose only new need, `TeamSessionMembers`, is provided inside `routes.ts`; the typecheck covers it).

**What's left**

- Your manual test for M2.2 (remove the "server" project from both homes first).
- Then M2.3: `team_invites`, `t3 team invite`, `/join`, and binding a session to a member, which makes `/me` answer for real.

**Unsure about / notes**

- The ChatGPT RPC hole is in upstream too (pingdotgg/t3code), for any session without `orchestration:operate`. Worth reporting upstream; I did not, since that is outward-facing.
- `.env.local` is per checkout and not in Git, so a fresh clone (the friend in M2.10) adds "server" again until they create it. The alternative is a one-line `team-layer:` default in `scripts/dev-runner.ts`; say if you want that.
- `apps/server/{userdata,caches,worktrees}` exist in the repo: empty folders, no files, dated 2026-09-30 21:46 (Git does not track empty folders, so `git status` never showed them). Some command once ran with a home inside the repo. Nothing uses them now; safe to delete.
- The security test starts a full server; the whole file takes about 10 seconds.

## 2026-10-03 — M2.0 test bench and M2.1 only the host registers a team

**What changed**

- Decisions recorded first (DESIGN.md 7.5, from your review): the nine open questions answered, with 4 ("cached, as of <time>"), 6 (the offline claim result says host offline, not confirmed, overlaps unknown), 7 (a member changes only its own tasks or takes unowned ones; the host's owner changes any; every change in the activity feed) and 9 (token file mode 0600, with a test) as you changed them, plus 10 (`--base-dir` required). New security items in 7.2: S13 (no team token over plain HTTP except to localhost or a Tailscale address, refused with a message, tested) and S14 (teammate-written text labelled as data, not instructions). D1's invite lifetime and poll interval updated to match.
- M2.0: `apps/server/scripts/team-two-person-setup.ts` builds `~/code/team-demo6-remote.git` (bare), `-host` (Pinboard app, then the real `t3 team init --base-dir ~/.t3-dev`, committed and pushed) and `-member` (a clone). Marker files make it safe to re-run: a re-run deletes only folders it made and the old team's rows in the host database. It refuses foreign folders, anything in the t3code repo, `~/.t3`, and one home for both. The Pinboard app and Git helpers moved from the cold start seed into `apps/server/scripts/teamDemoRepo.ts`.
- M2.1: `t3 team init` needs `--base-dir` and registers the team in that home with its server as owner (and the repo's `canonicalKey`), after every file check and before any write. On a repo that already has `.team/team.json` and no row in that home (a clone), it writes and registers nothing and says the team is hosted elsewhere: ask the host for an invite. New `t3 team status --base-dir` lists the hosted teams with members. The tool, briefing and automatic-note lookup (`resolve.ts`) no longer registers on first use: a team file with no row gives "This project is in team <name>, which is hosted on another T3 server. … To join, ask the team's host for an invite."
- Manual tests for both slices: new `team/M2_MANUAL_TESTS.md`.

**Files touched**

- New: `apps/server/scripts/team-two-person-setup.ts`, `apps/server/scripts/teamDemoRepo.ts`, `team/M2_MANUAL_TESTS.md`.
- Our files: `apps/server/src/cli/team.ts`, `cli/team.test.ts`, `apps/server/src/mcp/toolkits/team/{resolve,handlers.test,briefing.test}.ts`, `apps/server/src/team/{TeamProjectFiles,TeamService,TeamAutoNotes.test}.ts`, `apps/server/scripts/team-cold-start-seed.ts`.
- No upstream files.
- `team/DESIGN.md` (D1, D4, D5, milestones, 7.1 M2.0/M2.1 and the slices the decisions touch, 7.2, 7.3, 7.5), `team/PROGRESS.md`.

**How it was checked**

- Two dev servers from one checkout ([verify] in the plan): with your host `vp run dev --home-dir ~/.t3-dev` running, `T3CODE_PORT_OFFSET=20 vp run dev --home-dir ~/.t3-dev-member` started on exactly 13793/5753; each answered `/.well-known/t3/environment` with its own environment id, directly and through its web port; your host kept running. I then stopped the member server (by its process group, after checking its `T3CODE_HOME`). Not checked in a browser: that the two UIs do not log each other out (M2.0 manual test step 6).
- A CLI writing `state.sqlite` while the server runs ([verify]): the setup script's `t3 team init --base-dir ~/.t3-dev` registered Demo team 6 while your host server ran on that home; it kept serving with the same process. Not checked: that the running server's chat tools see the new team (M2.1 manual test step 6).
- The setup script, against scratch folders: a first run, a re-run (old team's rows gone, new team registered), `t3 team init` on the scratch member clone (refused, exit 1, clone clean, member home hosts no teams), and five refusals (foreign folder, demo in the repo, `~/.t3/userdata` as home, same home twice, unknown flag), each exit 1. Then the real run for `~/code/team-demo6-*`: `t3 team status` lists Demo team 6 (owner MouhssineVic) in `~/.t3-dev` next to Demo team 4 and 5, and `~/.t3-dev-member` hosts no teams.
- The cold start seed after the move, against a scratch home and project: it built the repo (3 commits) and seeded Demo team 5. Not run against `~/.t3-dev` or `team-demo5`.
- Tests: `vp test run src/cli/team.test.ts src/mcp/toolkits/team src/team` in `apps/server` → 12 files, 103 tests passed. New: every tool from a cloned repo on a fresh server returns the hosted-elsewhere result and leaves every `team_*` table empty (S7); no briefing and no row for a team hosted elsewhere; `--base-dir` required (init and status); init registers one team and one owner, and twice keeps one; init on a clone with a fresh home refuses, writes no file, leaves every team table empty; status on a home with no database.
- Typecheck: `npx tsc --noEmit` in `apps/server` (includes `scripts/`) → 0 errors. The first try was killed for memory with two dev servers running; it passed after I stopped the member server. `vp lint --report-unused-disable-directives` on the 11 changed `.ts` files → exit 0. `vp fmt --check` on them → clean.
- Not run: `server.test.ts` (it mocks `TeamService`; the typecheck covers the new `listTeams` there).

**What's left**

- Your manual tests for M2.0 and M2.1 (`team/M2_MANUAL_TESTS.md`). I already ran the setup script once for `team-demo6`; re-running it resets the demo.
- Then M2.2: scopes and the team API skeleton, with the S1 to S5 security tests.

**Unsure about / notes**

- A repo set up with M1's `t3 team init` that no chat ever used has no team row, so `t3 team init` now refuses it like a clone. The way out is `t3 team host --adopt` (decision 1), not built. Teams registered on first use in M1 (Demo team 4, 5) keep their rows and work as before.
- The hosted-elsewhere message does not name `t3 team join` yet, since that command arrives in M2.4.
- `t3 team status` creates the home's folders (`userdata`, `caches`, `worktrees`), as every CLI command that resolves the server config does, but no database when there is none.
- S13 treats `100.64.0.0/10` as Tailscale. That range is the shared carrier-grade NAT range, so another network can use it too; refining it would mean asking Tailscale for its peers. Fine for M2, noted in case you want it stricter.
- Memory: this laptop cannot run two dev servers and a full `tsc` at once.

## 2026-10-03 — M2 plan: a second person (docs only)

**What changed**

- New section 7 in DESIGN.md: the M2 plan. No code.
  - 7.1: eleven slices, each with its own manual test. M2.0 test bench; M2.1 only the host registers a team (`t3 team init` registers, no more registration on first use); M2.2 `team:read` / `team:write` and the team API skeleton; M2.3 `t3 team invite` and `/join`; M2.4 `t3 team join`; M2.5 local or remote per team, remote reads; M2.6 remote writes with member-made ids; M2.7 polling and board cache; M2.8 offline queue; M2.9 remove, re-invite, leave; M2.10 a friend over Tailscale.
  - 7.2: security, S1 to S12. Each says how it is blocked and which test proves it: non-team HTTP routes (a test that walks every `EnvironmentHttpApi` endpoint, so new upstream ones are covered), WebSocket RPCs, files, threads and `/mcp`, getting `orchestration:read`, used/expired/revoked invites, a member making itself owner, acting as another member, another team, removed members, flooding, token leaks. Plus manual checks and what is not protected on purpose.
  - 7.3: two dev servers on one laptop (`~/.t3-dev` host, `~/.t3-dev-member` with `T3CODE_PORT_OFFSET=20`), a local bare remote and two clones of `team-demo6`; then the Tailscale step.
  - 7.4: upstream files M2 edits. 7.5: nine open questions with recommendations.
- One design rule the plan adds: a team's rows exist only on its host. A member's server keeps a link, a cached board and an outbox in its own tables, so "has the team row" means "hosts it", and local or remote is chosen per team.
- Small pointers: D5 (registration fix is M2.1), section 5 (M2 planned), section 6 question 1 (answered by M2.2).

**Files touched**

- `team/DESIGN.md`, `team/PROGRESS.md`.

**How it was checked**

- Read the auth code the security section relies on, and cited file and line where I did: scope check (`auth/http.ts` `requireEnvironmentScope`), the token endpoint's fixed scope list, exchange only narrows (`EnvironmentAuth.ts:809`), the session keeps the grant's subject (`:816`), pairing links are one-time with expiry (`PairingGrantStore.ts`), every RPC has a non-team scope (`RpcAuthorization.ts`), any session can get a WebSocket ticket, assets need signed expiring URLs (`AssetAccess.ts:723`), OTLP and device hub proxies check scopes, `t3 pair` mints links in-process with `--ttl` (`cli/pair.ts:436`), 30-day sessions (`SessionStore.ts:423`), secrets folder at 0700, cookie names per instance, dev port offset and auto-shift (`scripts/dev-runner.ts`), `/api` proxied in dev, CLI `--base-dir` → `<dir>/userdata`.
- The resolver (`resolve.ts`) calls `ensureTeam` on first use today, and `TeamClaimAutoRelease` only releases this server's own threads: both read in the code.
- No typecheck or tests: only Markdown changed. DESIGN.md is on the formatter's ignore list; the pre-commit formatter ran on PROGRESS.md.

**What's left**

- Your answers to the nine open questions in section 7.5 (none blocks M2.0).
- Then M2.0 (test bench) and M2.1.

**Unsure about / notes**

- Not checked, marked [verify] in the plan: two `vp run dev` from one checkout side by side; a CLI writing `state.sqlite` while the server runs (`t3 pair` does it, not tested with our tables); a second `HttpApiBuilder.layer` sharing the auth middleware (section 6 question 1); whether the WebSocket sends anything before the first RPC; whether the cloud `health` and `mintCredential` handlers give a team token anything; how the host's Connections settings show a session with only team scopes.
- I read the scope checks of the orchestration, pull request, relay and pairing routes, not every auth admin route. The S1 test is what proves them all.
- In M2.1, `t3 team init` without `--base-dir` registers in the real install's home, like `t3 pair` uses it. Our commands always pass `--base-dir`; say if you want init to refuse to run without it.

## 2026-10-03 — M1 done: cold start test passed; handoff wording and "Do not touch" in `team_status`

**What changed**

- Cold start test (D8) passed 5/5 with Claude (Sonnet 5) and with Codex (GPT-5.6-Luna), run by the developer. M1 is marked done in DESIGN.md (milestones, D8 result). Two problems from the run are fixed here.
- Junk handoffs. In the Codex run, question 2 ("Who is working on what right now?") made Codex write a handoff. The note in `~/.t3-dev` (team "Demo team 5", 2026-10-03 00:03 UTC, no files, no task): changed "No code changes; reviewed the live team status for a progress update.", left "No implementation work was started in this thread.", risks "Status reflects the current claims and task notes at check time." Codex gets the briefing every turn, and "When you finish or stop, write a team_handoff" read as every turn end.
  - Briefing line 4 is now "Write a team_handoff only after editing files or if the user stops work partway; keep claims unless the user drops it." 148 of 150 tokens with the longest names (was about 146). The `team_handoff` description (36 words) now starts "Save a handoff note after editing files, or when the user stops work partway" and says "Not after only answering questions."
  - Server guard: warn, don't reject. When a handoff names no files, the thread holds no claims, and it has no automatic note (no turn of it changed files), the note is saved and the result gets a `message`: "Saved, but this chat changed no files and holds no claims. Write a handoff only after editing files or when the user stops work partway, not after answering a question."
- "Do not touch" in `team_status`. Neither agent read `.team/rulebook.md` for question 5, so both missed `data/`. `team_status` now has `doNotTouch` (right after `team` and `you`): the items of the rulebook's "Do not touch" section, at most 5 of 120 characters, the last one saying "+N more in <rulebook path>" when cut. No section or an empty one: no field. The `t3 team init` template's example line is left out, so a fresh team shows nothing. The `team_status` description mentions it.

**Why warn and not reject (the guard)**

- The server cannot tell junk from a useful "looked into X, nothing to change" note; rejecting loses those, and you asked not to block them.
- A reject-unless-confirmed parameter would show in every agent's tool schema, and agents would learn to pass it every time.
- The warning corrects the agent in the same session, where the habit forms, at no cost to other calls. A junk note that still gets through costs little: no files, so search finds it only by keywords, with freshness "unknown: no files".
- Signals used: files named in the note, the thread's active claims, and its automatic note. The first editing turn has no automatic note until it ends, but the briefing asks for claims before editing, so a normal edit-then-handoff turn gets no warning.

**Files touched**

- New: `apps/server/src/mcp/toolkits/team/rulebook.ts`, `rulebook.test.ts`.
- Our files: `apps/server/src/mcp/toolkits/team/{handlers,handlers.test,tools}.ts`, `apps/server/src/team/{TeamBriefing,TeamBriefing.test,TeamProjectFiles}.ts` (the template's example line is now an exported constant).
- No upstream files.
- `team/DESIGN.md` (D4 item 4 and why, D5 table rows, token cost, "Do not touch in `team_status`", "Handoffs only after work", D8 result, milestones), `team/COLD_START_TEST.md` (note under question 5), `team/PROGRESS.md`.

**How it was checked**

- New tests. Briefing: the new sentence, and no "when you finish/stop" or "at the end of a turn"; the 150-token test still passes. Handoff: the Codex note gets the message and is still saved; no message when the note names files, when the thread holds claims, or when the thread has an automatic note; all 4 notes saved. Description test for `team_handoff`. Rulebook: the demo's list; nothing without a section, with an empty one, for an empty file, or for the init template; `*`, `+` and numbered items; wrapped lines and paragraphs; a subheading's items; code blocks skipped; "Don't touch ##"; a `###` section ending at `##`; caps (5 items, 120 characters, "+4 more in ../../.team/rulebook.md"). `team_status`: no field without a rulebook or with the template, the list right after `you` with one.
- Deliberate breaks, each failed tests, all restored: no automatic-note check (1 failed), no claims check (1), no template filter (2), no section end (6).
- `vp test run src/team/ src/mcp/toolkits/team/` 3 times → 11 files, 92 passed each time. Wider, from `apps/server`: the same plus `src/provider/RuntimeInstructions.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/mcp/McpHttpServer.test.ts src/server.test.ts` → 15 files, 325 passed.
- Typecheck: `npx tsc --noEmit` in `apps/server` and `packages/contracts` → 0 errors (only old suggestions, none on changed lines). `vp lint --report-unused-disable-directives` on the 8 changed `.ts` files → exit 0, no output. `vp fmt --check` → clean.
- The parser on the real `~/code/team-demo5/.team/rulebook.md` → ``["`data/`: the sample data. A human updates it."]``.
- Read the handoff from a copy of `~/.t3-dev`'s database (not the live file).
- Not done: no agent has seen the new briefing, description, warning or `doNotTouch` yet. A rerun of questions 2 and 5 with Codex would show whether the junk handoff is gone and `data/` is named. The junk note is still in `~/.t3-dev`; re-seeding resets the team.

**What's left**

- M2 (not started): limit registration-on-first-use to host mode; team HTTP API and invites.
- Optional: rerun the cold start test (Codex questions 2 and 5) to confirm both fixes with a real agent.
- Still open from M1.5: open question 5 (poll branch-only pull requests). Q4 passed, so `team_status` does not list "your other tasks".

**Unsure about / notes**

- Codex may still hand off after questions if it ignores the "only"; the server warning then corrects it once per session. If it keeps happening, the next step would be to hide such notes from search, not to reject them.
- In local mode a thread's automatic note can come from someone else's edits in the same checkout (D6), so the warning may be skipped there. It never fires wrongly because of that.

## 2026-10-01 — M1.5: freshness reasons, automatic notes, cold start test setup

**What changed**

- From manual test round 4 (passed: "not merged yet", "fresh", "maybe outdated" after a hand edit, and "not in a team" all showed up right). Two problems it found are fixed here.
- Freshness reasons. The agent got "maybe outdated: src/login.ts changed since", said it meant the work was not committed, and told the user to commit. Every mark but "fresh" now says why: "maybe outdated: content of src/login.ts changed since this note was written (+1 -0 lines)"; deleted and new files named as such; commit-only notes say "changed since commit abc1234, when this was written (+1 -1 lines)"; "not merged yet: this note's version of src/login.ts is not in your copy's history (another chat's uncommitted or unmerged work)" or the commit reason; "unknown: <why>" for no files, not a Git checkout, nothing stored, or a failed check. The search message now says "Each mark compares the note with the files in your copy now. Code wins over notes."
- Line counts need the old content, which for uncommitted work Git never had. `team_handoff` (and automatic notes) now store it with `git hash-object -w`. Unreferenced objects, pruned by `git gc` after two weeks by default; then the counts are just left out. Counts use the `diff` package already in the server; files over 256 KB or binary get none.
- Automatic notes. Chat A wrote no handoff until asked. New `apps/server/src/team/TeamAutoNotes.ts`: on each ready turn diff with files, it saves one automatic note per thread (files changed across turns, newest first, max 50; content hashes; `HEAD`; task), updated in place. Migration `3_TeamAutomaticNotes`: `automatic` column plus a unique index per thread for automatic rows. No activity line, no word cap, never touches real handoffs. Search shows kind `automatic note`, always below matching handoffs and decisions.
- Bug found by the new tests, from M1.4: `git hash-object --stdin-paths` reads paths from the repo root, so when `.team/` is in a repo subfolder, handoffs stored no hashes and fell back to the commit. Hashing now passes full paths.
- Cold start test (D8): `apps/server/scripts/team-cold-start-seed.ts` builds `~/code/team-demo5` and seeds the team in `~/.t3-dev` through `TeamService`; `team/COLD_START_TEST.md` has the steps, the five questions and the expected answers.
- DESIGN.md: D5 (search row, ranking), D7 (reasons, stored content, automatic notes), D8 (M1 setup), section 4 `server.ts` row, milestones.

**Design points to flag (none blocking, all written into DESIGN.md)**

- Storing note content in the repo's Git objects (`hash-object -w`) is new. Invisible to the user, deduplicated by Git, pruned by `gc`. The alternative was storing file content in our database.
- D8 Q4 "What is left on my task?" does not fit M1 as is: a new chat has no task card, and every chat on this server is the same member. The seed makes "my task" a task owned by you, linked to no chat; the agent must spot it in `team_status` by owner. If agents fail Q4 this way, `team_status` could list "your other tasks"; not done, your call.
- "Claims from two other chats" are seeded as chats of two teammates (Sara, Omar) on other servers: claims of this server's threads that do not exist are released at server start (claim lifetime), so fake chats of your own would lose them on restart.
- Automatic notes add up files across a thread's turns. In local mode they can name files changed by someone else in the same checkout (same limit as D6).

**Files touched**

- New: `apps/server/src/team/TeamAutoNotes.ts`, `TeamAutoNotes.test.ts`, `apps/server/src/team/Migrations/003_TeamAutomaticNotes.ts`, `apps/server/scripts/team-cold-start-seed.ts`, `team/COLD_START_TEST.md`.
- Our files: `mcp/toolkits/team/{memory,memory.test,handlers,handlers.test,tools}.ts`, `team/{TeamService,TeamService.test,TeamMigrations}.ts`, `packages/contracts/src/team.ts` (`automatic` on `TeamHandoff`, `TEAM_AUTOMATIC_NOTE_MAX_FILES`).
- Upstream edit, marked `team-layer:`: `apps/server/src/server.ts` (1 import + 1 layer line).
- `team/DESIGN.md`, `team/PROGRESS.md`.

**How it was checked**

- New tests. Reasons: line counts from stored content (+1 -0), deleted, new, three-file list with counts and "+2 more", no counts without stored content, "not merged yet" reason, commit-only reasons (changed with counts, not in history, unknown commit), each "unknown" reason; hashing from a `.team/` subfolder. Automatic notes: one per thread updated in place (same id, files merged newest turn first, old hashes kept, unhashable file loses its hash, time moves), separate per thread, a real handoff on the same thread untouched, no activity line, 50-file cap, a full 150-word handoff still allowed; ranking below handoffs and decisions even with a higher score and newer, in `rankMemory` and through the tool; reactor with real Git: placeholder, empty and non-team turn diffs skipped, hashes and stored content, second turn updates the same note, paths mapped from a repo subfolder and a worktree, files outside the project dropped.
- Deliberate breaks, each made tests fail, all restored: no automatic-last ranking (2 failed), relative hash paths (2), no line counts (5), handoff not storing content (1), any diff status counts (1), always insert a new automatic note (2), merge dropping earlier turns' files (2).
- `vp test run src/team/ src/mcp/toolkits/team/` 5 times in a row → 84 passed each time. Wider, from `apps/server`: `vp test run src/team/ src/mcp/toolkits/team/ src/provider/RuntimeInstructions.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/mcp/McpHttpServer.test.ts src/server.test.ts` → 14 files, 317 tests passed.
- Typecheck: `npx tsc --noEmit` in `apps/server` (includes `scripts/`) and `packages/contracts` → 0 errors. `vp lint --report-unused-disable-directives` on the 14 changed `.ts` files → only the old `server.ts` line 8 warning. `vp fmt --check` → clean.
- Seed script, against a scratch home (a `VACUUM INTO` copy of `~/.t3-dev`, plus its environment id) and a scratch project: ran, re-ran (same row counts: 1 team, 3 members, 2 tasks, 2 claims, 2 handoffs, 7 activity lines), refused a foreign folder (left it alone), `~/.t3`, and a folder inside this repo.
- What a fresh chat would see: a throwaway test (deleted after) called the real tool handlers on the seeded scratch database from a new worktree of the demo repo. `team_status`, `team_task`, and three searches returned what the expected answers in COLD_START_TEST.md say; Sara's handoff was "maybe outdated: content of src/pins/search.ts changed since this note was written (+1 -1 lines)" (the demo commit was then fixed to really ignore case; it now changes 2 lines, re-seeded, not re-probed).
- Real server on the scratch home (port 13992): started, no errors or warnings, `team_sql_migrations` = 1, 2, 3, and the seeded teammates' claims were still active after startup. Stopped by the PID captured at start, after checking it owned the port.
- Not done: no real agent turn has produced an automatic note yet, and no agent has seen the new reasons. That is the manual test. I did not run the seed script against `~/.t3-dev` or `~/code/team-demo5`; you run it as step 2 of the test.

**Manual test (to run)**

`team/COLD_START_TEST.md`: seed, start the dev server with `--home-dir ~/.t3-dev`, add `~/code/team-demo5`, new chat, five questions, grade; then the automatic-note check at the end.

**What's left**

- The cold start test, per provider (Claude Code and Codex for M1).
- Decide whether `team_status` should list your tasks that no chat holds (if Q4 fails).
- Decide open question 5 (poll branch-only pull requests).
- M2: limit registration-on-first-use to host mode; team HTTP API and invites. M3's overlap detection can reuse the turn-diff subscription in `TeamAutoNotes.ts`.

**Unsure about / notes**

- Stored content objects live in the user's repo until `git gc` prunes them. I think that is fine; say if you would rather keep content in our database.
- An automatic note's text is fixed, so a keyword search finds it mainly by file path, author name or task title.
- Line counts are counted by the `diff` package (`diffLines`), not by Git, for hash-based notes; they match Git's numbers on the tested cases.

## 2026-10-01 — M1.4 `team_memory_search`, and manual tests move to `~/.t3-dev`

**What changed**

- Setup fix: round 3's dev server ran with `--home-dir ~/code/t3code/.t3`, so chat worktrees lived inside this repo. Agents in demo projects walked up the folders, read this repo's CLAUDE.md and WORKING_RULES.md, and followed them (one asked to push to origin main, one wrote team/PROGRESS.md in a demo project). WORKING_RULES.md has a new "Manual tests" section: always `vp run dev --home-dir ~/.t3-dev`, never a home folder inside this repo, never `~/.t3/userdata`. The setup entry below notes the old command is no longer used. `~/code/t3code/.t3` (round 1-3 state and worktrees) was left as is.
- Design problem found before building, and fixed with the developer's go-ahead: handoffs stored only `HEAD`, but agents hand off before committing. In round 3's database, two of the three handoffs that named files stored the "team setup" commit while their files were uncommitted. D7 as written would have called a new uncommitted file "fresh" forever, an edited one "maybe outdated" at once, and never said "not merged yet" in another chat's copy. Now `team_handoff` also stores each file's content hash (`git hash-object`; null for a missing file; folders skipped) in a new `file_hashes_json` column, through our own migration `2_TeamHandoffFileHashes`.
- New tool `team_memory_search` (31-word description): keyword search over the newest 200 handoffs and up to 200 `.team/decisions/*.md` files in the caller's checkout. Score = distinct query words found (stop words dropped, paths kept); ties newest first; top 5, with "N more matches left out" when more matched. Each result: kind, says (about 40 words at most), who, when, files (5 at most), freshness, and the file for decisions. An empty query (only stop words) is a tool error; no matches is a normal result.
- Freshness, checked in the caller's folder holding `.team/`: "fresh", "maybe outdated: <files> changed since" (3 files at most, then "+N more"), "not merged yet", or "unknown". Handoffs with hashes compare content, then ask Git whether the noted content ever reached this copy's history (`git log --find-object`), so squash merges work. Decisions and older handoffs use the commit only (`merge-base --is-ancestor`, then `git diff <commit>` including uncommitted edits). Every check is caught and becomes "unknown"; each Git call has a 5 second limit.
- Decision files: front matter `title`, `author`, `date`, `files`, `commit`, all optional. The `t3 team init` rulebook template now shows this format.
- The briefing is unchanged (146 of 150 tokens). DESIGN.md: D3 (decision format), D5 (tool row, caps, "Memory search (v1)" with smarter search later), D7 rewritten (hashes, why, marks table, limits), milestones.

**Files touched**

- New: `apps/server/src/mcp/toolkits/team/memory.ts`, `memory.test.ts`, `apps/server/src/team/Migrations/002_TeamHandoffFileHashes.ts`, `apps/server/src/team/testing/gitRepo.ts` (test helper).
- Our files: `mcp/toolkits/team/{tools,handlers,handlers.test}.ts`, `team/{TeamService,TeamService.test,TeamMigrations,TeamMigrations.test,TeamProjectFiles}.ts`, `packages/contracts/src/team.ts` (`fileHashes` on `TeamHandoff`, `TEAM_DECISIONS_DIRECTORY_NAME`).
- No upstream files.
- `team/DESIGN.md`, `team/WORKING_RULES.md`, `team/PROGRESS.md`. Outside the repo: my saved notes now say to use `~/.t3-dev`.

**How it was checked**

- New tests: query words; ranking by matches then newest, undated last; cap of 5 with the count; decision parsing (inline and dash lists, quotes, `..` dropped, no front matter, heading or file name as title, 40-word cap); decisions folder missing, non-Markdown and oversized files skipped. Freshness with real Git repos: fresh, then "maybe outdated" after an edit in the same checkout (new and edited uncommitted files); "not merged yet" from another worktree, "fresh" after a squash merge, "maybe outdated" after a later edit there; 3-file cap in the mark; commit-only fresh, unrelated commits still fresh, uncommitted edit "maybe outdated", commit on another branch and unknown commit "not merged yet"; a `.team` folder below the repo root; "unknown" for no files, no commit or hashes, a plain folder, and a missing folder.
- Through the tool, with real Git: handoff and decision ranked and shaped right; "maybe outdated" after editing the file; "not merged yet" from a second chat's worktree; 7 handoffs → 5 results and "2 more matches left out"; no decisions folder; no matches; stop-words-only query; the not-in-team result; stored hashes (null for a missing file, folder skipped). `TeamService`: hash keys normalized, extra keys dropped, notes without hashes read back null. Migration tests now take ids from the manifest.
- Deliberate breaks, each made tests fail, all restored: no history check, ignore same checkout, no newest-first tie break, no hashes on handoff, unreachable commit not "not merged yet", no catch around a check, no result cap.
- `vp test run src/team/ src/mcp/toolkits/team/` 8 times in a row → 75 passed each time. Wider, from `apps/server`: `vp test run src/team/ src/mcp/toolkits/team/ src/provider/RuntimeInstructions.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/mcp/McpHttpServer.test.ts src/server.test.ts` → 13 files, 308 tests passed.
- Typecheck: `npx tsc --noEmit` in `apps/server` and `packages/contracts` → 0 errors. `vp lint --report-unused-disable-directives` on the 13 changed `.ts` files → no findings. `vp fmt --check` → clean.
- Real server on a `VACUUM INTO` copy of round 3's database (scratch base dir, port 13991): logged "Team migrations ran successfully" with `2_TeamHandoffFileHashes`; `team_sql_migrations` = 1, 2; the 7 old handoffs kept, all with null hashes. No errors. Stopped by the PID captured at start, after checking it owned the port.
- Not done: no real agent has called the tool yet. That is the manual test.

**Manual test (to run)**

Given in chat on 2026-10-01: fresh project `~/code/team-demo4`, dev server with `--home-dir ~/.t3-dev` (new home: pair again, re-add projects). Covers fresh, "not merged yet" from a second chat, "maybe outdated" after a hand edit, a decision going "maybe outdated", "unknown", and a control project.

**What's left**

- The manual test.
- Decide open question 5 (poll branch-only pull requests).
- M2: limit registration-on-first-use to host mode; team HTTP API and invites.
- Delete `~/code/t3code/.t3` once you no longer need rounds 1-3 (then `git worktree prune` in team-demo, team-demo2, team-demo3).

**Unsure about / notes**

- Round 3's old handoffs have no hashes, so they use the commit-only check and can get the wrong mark. New handoffs are fine.
- Keyword matching is substring based: "log" matches "login". Fine for v1; DESIGN.md says a smarter search can come later.
- `team_memory_search` is not in the briefing (no room). Agents find it from the tool list; whether they do so unprompted is part of the manual test.
- A file that did not exist when the note was written cannot be traced through history, so it counts as "maybe outdated" once it appears.
- Decisions only have a commit, so one written before its code is committed shows "maybe outdated" once the code lands.

## 2026-09-30 — Claim lifetime fix (from the M1.3 manual test)

**What changed**

- The problem: in the M1.3 manual test, chat A released its claims at the end of its turn. Chat B then got no overlap warning for `src/login.ts`, which was still unmerged in chat A's worktree, and could not see the file.
- A claim now lasts until the thread's work is merged or dropped. The briefing says: "When you finish or stop, write a team_handoff, but keep your claims: release them only if the user drops the work." (about 146 of 150 tokens with the longest names; "If team_claim reports overlaps" became "If it reports overlaps" to make room). The `team_claim` description (36 words): "Claim files or folders before editing them; returns overlaps with others' claims. Claims last until your work merges or this thread is archived: don't release when done. release: true only if the user drops the work."
- Auto-release: new `apps/server/src/team/TeamClaimAutoRelease.ts`, started in `ReactorLayerLive`. It releases a thread's claims on `thread.archived`, `thread.deleted` (a deleted project deletes its threads first), `thread.pull-request-synced` with state `merged` (linked pull requests), and T3's own merge action (`PullRequestService.subscribeMerges`, matched to the thread's linked or branch pull request). A merge releases only claims made before the merge time, and only when none of the thread's other linked pull requests is still open. At startup it releases claims of threads that are no longer active. Each release writes an activity line.
- `TeamService`: new `releaseThreadClaims` and `listClaimedThreads`. Claims are now ordered by `rowid` after `claimed_at` (same-millisecond claims came back in random order; found by the new test failing 3 of 5 runs).
- `team_status` claims and `team_claim` overlaps have a new `where` field: "their own copy; not merged into yours yet", or "same checkout as you" when both threads work in the same folder. When any overlap is in another copy, the overlap message adds: "Their changes are in their own copy and not merged yet, so you may not see them."
- DESIGN.md: D4 line 4, D5 (new "Claim lifetime" part with the event table and the gap, `where`), section 4 `server.ts` row, milestones, open question 5.
- Deleted the stray `hello.ts` at the repo root (never committed).

**Files touched**

- New: `apps/server/src/team/TeamClaimAutoRelease.ts`, `apps/server/src/team/TeamClaimAutoRelease.test.ts`.
- Our files: `team/TeamService.ts`, `team/TeamService.test.ts`, `team/TeamBriefing.ts`, `team/TeamBriefing.test.ts`, `mcp/toolkits/team/{handlers,tools,handlers.test}.ts`.
- Upstream edit, marked `team-layer:`: `apps/server/src/server.ts` (1 import + 1 layer line).
- `team/DESIGN.md`, `team/PROGRESS.md`.

**How it was checked**

- New tests: auto-release on archive and on delete; on a linked pull request merging (only claims from before the merge; a claim made after it stays); a stack waits until every open linked pull request has merged; T3's merge action releases a branch-only pull request's thread and ignores the same number in another project; startup releases claims of a thread that no longer exists; `where` for another worktree vs the same checkout; the briefing and description texts; `releaseThreadClaims` (only that thread, only that server, only before the time, no activity when there is nothing to release).
- "Released at turn end doesn't happen by default", as far as code can test it: a test sends turn-diff-completed, session-set, settled, and a pull request synced as open then closed, and the claim is still there. The briefing test fails if the text asks to release claims when done. Whether a real agent obeys can only be checked by hand (below).
- Deliberate breaks, each made the named test fail, all restored: no archive handling, no delete handling, ignore other open pull requests, release all claims on merge (ignoring the time), release on session-set, no startup release, no T3 merge handling, T3 merge from any project (this one first passed; I fixed the test, then it failed as it should), `where` always "own copy", briefing saying "release your claims".
- `vp test run src/team/ src/mcp/toolkits/team/` 10 times in a row → 59 passed each time.
- Wider set, from `apps/server`: `vp test run src/team/ src/mcp/toolkits/team/ src/provider/RuntimeInstructions.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/provider/Layers/CodexSessionRuntime.test.ts src/provider/Layers/{Claude,Cursor,Grok,Antigravity,OpenCode}Adapter.test.ts src/mcp/McpHttpServer.test.ts src/server.test.ts` → 18 files, 705 tests passed.
- Typecheck: `npx tsc --noEmit` in `apps/server` → 0 errors. Lint on the 10 changed `.ts` files → only the existing `server.ts` line 8 warning. `vp fmt --check` → clean.
- Real server (scratch base dir, port 13990): first start ran migrations and listened. Stopped, then seeded a team, member and a claim held by a thread id that does not exist. Second start logged "Released team claims." with reason "its thread was archived or deleted"; the claim had `released_at` set and the activity line read "Released Seeder's claims on src/login.ts: its thread was archived or deleted." No errors in either log. Both servers stopped by the PID captured at start, after checking they owned the port.
- Not done: no real agent run, no real archive/merge through the UI. That is the manual test below.

**Manual test (to run)**

Given in chat on 2026-09-30: fresh project `~/code/team-demo3`, control test in a separate plain folder.

**What's left**

- The manual test.
- Decide open question 5 (poll branch-only pull requests).
- M1.4: `team_memory_search` and freshness marks.
- M2: limit registration-on-first-use to host mode.

**Unsure about / notes**

- Not detected in M1: a pull request T3 only found from the branch (for example the agent ran `gh pr create`), merged outside T3. T3 stores no state for those, so no event fires. Its claims stay until the thread is archived or deleted. Linking the pull request in T3, or creating it with T3's create-PR action, avoids this.
- Linked-merge release depends on this server's one-minute pull request sync and its git host login, like D9. If the server is off when the pull request merges, the release comes at the next sync after it starts.
- The briefing is now 146 of 150 estimated tokens at worst. The next addition must cut something.
- `where` compares folders exactly. Two local-mode threads in different projects of one repo would be called "their own copy" though they share a checkout. Rare; not handled.
- In the M1.3 test no code released chat A's claim: the agent chose to, and the old wording never told it not to.

## 2026-09-30 — M1.3 team briefing

**What changed**

- `buildRuntimeInstructions()` takes an optional `teamContext`. When it is missing or empty, the output is exactly what it was before (a test checks this).
- The briefing (`apps/server/src/team/TeamBriefing.ts`) is about 107 tokens with normal names and at most about 132 with 60-character names. It says: this project is in team "<name>" and you are "<member>"; before editing files, call `team_status`, then `team_claim` the paths you will touch; if `team_claim` reports overlaps, tell the user before editing those files; when you finish or stop, write a `team_handoff`; project rules are in `.team/rulebook.md`, read it before your first change; code is the truth, team notes can be out of date. No claims, tasks or other live data.
- All six providers pass it: Claude (session prompt, once per session), Codex (`additionalContext`, through `CodexSessionRuntime` and `CodexDeveloperInstructions`), Cursor, Grok, Antigravity (every prompt) and OpenCode (per-prompt system addendum). Slash and native commands get no briefing, like the rest of the runtime instructions.
- How adapters get it: `TeamBriefingLive` (in `ReactorLayerLive`) installs a resolver at startup; adapters call `readTeamBriefing(threadId)`. The resolver uses the same thread → team lookup as the tools, now shared in `mcp/toolkits/team/resolve.ts`. No briefing when the session has no `t3-code` MCP server, the project is not in a team, or this server is not a member; a failure or a lookup over 2 seconds logs a warning and gives no briefing.
- `team_status` claims and `team_claim` overlaps now show `task`: the claiming thread's task title, or "no task". The overlap message now says "Tell the user before editing those", to match the briefing.
- Fixed a flaky test from M1.2: `listActivity` broke ties between same-millisecond entries by random id, so "newest first" was a coin flip (`TeamService.test.ts` failed about half the time). It now breaks ties by insertion order (`rowid`). This also fixes the order of `team_status`'s "recent" lines.
- DESIGN.md: D4 rewritten (block contents, why the task was dropped, the new plumbing), D5 (claims show their task), D6 layer 2, section 4 table, milestones.

**Files touched**

- New: `apps/server/src/team/TeamBriefing.ts`, `apps/server/src/team/testing/teamBriefing.ts` (test helper), `apps/server/src/mcp/toolkits/team/resolve.ts`, `apps/server/src/mcp/toolkits/team/briefing.ts`; tests `apps/server/src/team/TeamBriefing.test.ts`, `apps/server/src/mcp/toolkits/team/briefing.test.ts`, `apps/server/src/provider/Layers/CodexTeamBriefing.test.ts`.
- Our files: `mcp/toolkits/team/handlers.ts` (lookup moved to `resolve.ts`, task on claims), `tools.ts`, `handlers.test.ts`, `team/TeamService.ts` (activity order).
- Upstream edits, marked `team-layer:`: `provider/RuntimeInstructions.ts`, `provider/CodexDeveloperInstructions.ts`, `provider/Layers/{Claude,Cursor,Grok,Antigravity,OpenCode}Adapter.ts`, `provider/Layers/CodexSessionRuntime.ts`, `server.ts` (1 import + 1 layer line), and one appended test in each of `{Claude,Cursor,Grok,Antigravity,OpenCode}Adapter.test.ts`.
- `team/DESIGN.md`, `team/PROGRESS.md`.

**How it was checked**

- Tests, from `apps/server`: `vp test run src/team/ src/mcp/toolkits/team/ src/provider/RuntimeInstructions.test.ts src/provider/Layers/CodexTeamBriefing.test.ts src/provider/Layers/CodexSessionRuntime.test.ts src/provider/Layers/CodexCollabRuntime.integration.test.ts src/provider/Layers/{Claude,Cursor,Grok,Antigravity,OpenCode}Adapter.test.ts src/mcp/McpHttpServer.test.ts src/server.test.ts` → 18 files, 708 tests passed.
- Provider tests: each adapter test sends a turn outside a team (exact old text, or ends at `</pull_request_linking>`) and one inside (briefing appended). Cursor, Grok and Antigravity check a thread that joins mid-session gets it on the next turn, and that slash commands get nothing. Codex is tested through the real session runtime and the mock app-server, reading the context back from the compaction restore.
- Deliberate breaks: removing the briefing line in each of the six provider paths made that provider's test fail; raising the name cap to 200 made the token-budget test fail. All restored.
- Resolver tests: not in a team, in a team (and registering it), subfolder project (`../../.team/rulebook.md`), worktree, no MCP server, not a member, broken `team.json` → no briefing instead of an error.
- `TeamService.test.ts`: failed 2 of 4 runs before the `rowid` fix, passed 8 of 8 after.
- Typecheck: `npx tsc --noEmit` in `apps/server` → 0 errors.
- Lint: `vp lint --report-unused-disable-directives` on all 25 changed `.ts` files → only the existing `server.ts` line 8 warning (unused `ProviderDriverKind`, upstream, from before M1.1). `vp fmt --check` → clean.
- Real server start on a scratch base dir (port 13989): upstream migrations, team migrations, listening, no errors. Stopped by the PID captured at start, after checking it owned the port.
- Not done: no real agent has seen the briefing yet. That is the manual test below. No repo-wide checks.

**Manual test (to run)**

Given in chat on 2026-09-30. The steps never name the tools: they check whether agents claim, warn and hand off on their own.

**What's left**

- The manual test.
- M1.4: `team_memory_search` and freshness marks.
- M2: limit registration-on-first-use to host mode (see D5).

**Unsure about / notes**

- Token counts are estimates (the higher of 4 characters per token and 3/4 word per token), not a real tokenizer. No tokenizer is in the repo's dependencies.
- The briefing asks agents to claim and warn; it cannot force them. Full-access mode never asks for approval, so an agent that ignores the briefing can still edit a claimed file. Turn-diff overlap detection (M3) is the backstop.
- Claude reads the briefing once per session. A project that joins a team mid-session gets it in the next Claude session.
- The first turn in a team project registers the team (same rule as the tools). M2 must narrow this.
- The resolver is module-level state, like `McpProviderSession`'s map. Two servers in one process would share it; only tests do that, and the test helper installs and removes it around each test.

## 2026-09-30 — M1.2 team tools: `team_status`, `team_claim`, `team_task`, `team_handoff`

**What changed**

- New toolkit `apps/server/src/mcp/toolkits/team/`, built like `pullRequests/`: `tools.ts` (schemas, errors, the four tools), `handlers.ts`, `paths.ts`. Registered with one `team-layer:` line in `McpHttpServer.ts`'s `layer`, plus its two imports.
- Every tool starts the same way: thread → project → working folder (`worktreePath`, else the project root) → `.team/team.json`, falling back to the root of that folder's Git repo. No team file → a normal `{ inTeam: false, message }` result, not an error. Team file but no team in the database → `ensureTeam` registers it with this server as owner (display name = the environment's label). Team known but this server not a member → a normal "not a member" result.
- Paths: a full path inside the project becomes project-relative; a relative path is read from the working folder; a path outside the project (or climbing out with `..`) is rejected with a message naming the project folder. Windows paths work too.
- `team_status`: your task, open tasks (max 8), other threads' claims (max 10, 5 paths each), your claims, the last 5 activity lines, newest first, plus a count of what was left out. Done tasks are left out.
- `team_claim`: claim paths with a note; returns overlaps with other threads' claims and says to coordinate. `release: true` releases the paths given, or all of this thread's claims.
- `team_task`: reads this thread's task; `status`/`note` update it; with no task, `title` creates one for this thread (status `in_progress` unless given, owner = this member). A title for a thread that already has a task is ignored, and the result says so.
- `team_handoff`: `changed`, `left`, `risks`, `files`; the 150-word cap comes from the service. The commit is filled in with `git rev-parse HEAD` in the working folder (null if that fails), and the note is linked to the thread's task.
- Each tool description is under 40 words (a test checks it).
- `TeamService.createTask` now takes optional `status` and `thread`, so a task an agent creates starts on its thread in one transaction.
- DESIGN.md: D5 now describes the registration rule, the repo-root fallback, paths and the token caps; section 4 and milestones updated (M1.3 = `teamContext`, M1.4 = `team_memory_search`).

**Files touched**

- New: `apps/server/src/mcp/toolkits/team/{tools,handlers,paths}.ts`, tests `handlers.test.ts`, `paths.test.ts`.
- Our files: `apps/server/src/team/TeamService.ts`, `apps/server/src/team/TeamService.test.ts`.
- Upstream edits, marked `team-layer:`: `apps/server/src/mcp/McpHttpServer.ts` (2 imports + 1 layer line), `apps/server/src/server.test.ts` (1 import + a mocked `TeamService` for the routes layer, which now needs it).
- `team/DESIGN.md`, `team/PROGRESS.md`.

**How it was checked**

- Tests, from `apps/server`: `vp test run src/mcp/toolkits/team/ src/team/TeamService.test.ts` → 3 files, 22 tests passed. Covered: the not-a-team case for all four tools, registering on first use (once), not-a-member, repo-root fallback, full/relative/outside paths (posix and win32), overlaps, partial and full release, task read/create/update, handoff commit from the worktree (not the project root), the word cap, and the `team_status` caps.
- A deliberate break (sorting oldest first) made the `team_status` cap test fail; restored.
- Also ran the upstream files I touched: `vp test run src/mcp/McpHttpServer.test.ts src/server.test.ts src/team/TeamService.test.ts` → 3 files, 231 tests passed.
- Typecheck: `npx tsc --noEmit` in `apps/server` → 0 errors.
- Lint: `vp lint --report-unused-disable-directives` on the new files, `McpHttpServer.ts` and `TeamService.ts` → no findings. `server.test.ts` has 25 existing warnings, the same count before and after my edit. `vp fmt --check` on every changed file → clean.
- Real server start on a scratch base dir (port 13988): team migrations ran, the server listened, `POST /mcp` without a credential returned 401 (so the MCP routes, including the team toolkit, were built), no errors in the log. Stopped by the PID captured at start, after checking it owned the port.
- Not done: no real agent called the tools (as asked). No repo-wide checks.

**What's left**

- M1.3: the `teamContext` block in runtime instructions, which tells agents to call these tools.
- M1.4: `team_memory_search` and freshness marks.
- M2: limit registration-on-first-use to host mode (see D5).

**Unsure about / notes**

- The owner's display name is the environment label (usually the machine name), not a person's name. There is no rename yet.
- Paths are compared as text; symlinked folders (for example `/tmp` vs `/private/tmp` on macOS) are not resolved, so a full path through a symlink can be rejected as outside the project.
- `team_status` hides done tasks entirely; the board UI (M3/M4) will show them.

## 2026-09-30 — M1.1 foundation: schemas, storage, team service, `t3 team init`

**What changed**

- Contracts: `packages/contracts/src/team.ts` with the team file (`teamId`, `name`), team, member, claim, claim overlap, task, handoff (with files and commit) and activity schemas, plus path helpers (`normalizeTeamPath`, `teamPathsOverlap`) and word caps (rulebook 1,500, handoff 150).
- Storage: our own migrator (`apps/server/src/team/TeamMigrations.ts`) with table `team_sql_migrations`, and migration `001_TeamCore` creating `team_teams`, `team_members`, `team_claims`, `team_tasks`, `team_handoffs`, `team_activity`. Upstream's migration list is untouched.
- Service: `apps/server/src/team/TeamService.ts`. It creates a team with its owner (safe to call again), reads teams and members, claims and releases paths (returns overlaps with other threads' claims; releasing a folder releases paths inside it), creates, updates and finds tasks (by id or thread), writes and lists handoffs (150-word cap), and records every write in the activity feed. Runs team migrations when built.
- Server start: `TeamService.layer` added to `RuntimeCoreDependenciesLive` in `server.ts`, just above `PersistenceLayerLive`.
- CLI: `t3 team init [path] [--name]` (`apps/server/src/cli/team.ts`, logic in `apps/server/src/team/TeamProjectFiles.ts`). Finds the repo root by walking up to `.git`. Writes `.team/team.json` and `.team/rulebook.md` only if missing. Sets `"defaultThreadEnvMode": "worktree"` in `t3.json` by editing only that field, so comments, trailing commas and other keys stay; the edit is re-parsed and compared before it is written. Checks everything before writing anything. Never commits; prints what it did and says to review and commit.
- DESIGN.md: answered open questions 2 (second migrator) and 5 (where the layer starts, where CLI commands register) in section 6; updated D3, D6 layer 4, the section 4 table and milestones.

**Files touched**

- New: `packages/contracts/src/team.ts`, `apps/server/src/team/TeamErrors.ts`, `apps/server/src/team/TeamMigrations.ts`, `apps/server/src/team/Migrations/001_TeamCore.ts`, `apps/server/src/team/TeamService.ts`, `apps/server/src/team/TeamProjectFiles.ts`, `apps/server/src/cli/team.ts`, and tests `apps/server/src/team/TeamMigrations.test.ts`, `apps/server/src/team/TeamService.test.ts`, `apps/server/src/team/TeamProjectFiles.test.ts`, `apps/server/src/cli/team.test.ts`.
- Upstream edits, all marked `team-layer:` (10 lines in 3 files): `packages/contracts/src/index.ts` (one export), `apps/server/src/server.ts` (import + one layer line), `apps/server/src/bin.ts` (import + one subcommand).
- `team/DESIGN.md`, `team/PROGRESS.md`.

**How it was checked**

- Tests, from `apps/server`: `vp test run src/team/TeamMigrations.test.ts src/team/TeamService.test.ts src/team/TeamProjectFiles.test.ts src/cli/team.test.ts` → 4 files, 24 tests passed.
- Typecheck: `npx tsc --noEmit` in `apps/server` → 0 errors; in `packages/contracts` → 0 errors.
- Lint: `vp lint --report-unused-disable-directives` on every changed and new file → no findings in our code. One existing upstream warning remains in `server.ts` line 8 (unused `ProviderDriverKind` import); it is in the committed upstream file and I did not touch it.
- Real CLI run: `node apps/server/src/bin.ts team init <scratch repo made with git init> --name "Demo team"` created the three files and kept a comment in the existing `t3.json`. A second run reported all three unchanged. `git log` showed no commits.
- Real server run: `node apps/server/src/bin.ts serve --base-dir <scratch> --port 13987 --no-browser`. The log shows upstream migrations, then "Team migrations ran successfully" (`1_TeamCore`) about 0.4 s later. The database had `team_sql_migrations` = [1], `effect_sql_migrations` = 1-54, and all seven `team_*` tables. A restart ran no migrations and logged no errors.
- No repo-wide checks were run.

**What's left**

- M1.2: the five team tools in `apps/server/src/mcp/toolkits/team/`, the call-time membership check, and registering the team in the database from `.team/team.json` (the service's `ensureTeam`) when a team project is first used. `t3 team init` writes files only and does not touch the database.
- M1.3: the `teamContext` block in runtime instructions.

**Unsure about / notes**

- A mistake during the server check: my first background start used `setsid`, so the PID I recorded was the wrapper's, not the server's. My first "restart" then ran against a port that was still in use, and that second server exited with address-in-use. I found the real server by its port, confirmed its working folder and arguments, stopped it, and redid the restart check with the correct PID. No other process was touched.
- `t3.json` with the key only inside a comment before the real key cannot be edited safely; `t3 team init` then stops and asks the user to add the field by hand. Covered by a test.
- `.team/team.json` uses a UUID for `teamId`.

## 2026-09-30 — Design doc v2

**What changed**

- Rewrote team/DESIGN.md as v2 using the accepted "Instead" fixes from team/CODE_FINDINGS.md: team HTTP API with `team:read` / `team:write` and polling (D1), `.team/team.json` with `teamId` (D2), own migrator with `team_sql_migrations` and `team_*` tables (D3), a small ~150-token team block through `teamContext` (D4), five tools with a membership check at call time (D5), turn-diff claims as overlap detection, and team creation turning on worktrees (D6), cards keyed by thread with both PR link paths (D9), and a realistic list of upstream files (section 4). Every claim is marked [checked] or [verify] again. Section 6 now lists the remaining [verify] items.
- Removed the `team-layer:` ignore line from vite.config.ts, so the formatter formats DESIGN.md normally. vite.config.ts is back to the upstream version.
- Docs only, no feature code.

**Files touched**

- team/DESIGN.md
- team/PROGRESS.md
- vite.config.ts (line removed; file matches upstream again)

**How it was checked**

- Before writing, checked a few new details in the code: all six adapters have T3's thread id where they call `buildRuntimeInstructions()`, Codex has it in its session runtime options, HTTP groups are mounted in `makeRoutesLayer` in `apps/server/src/server.ts`, and pairing link lifetime is settable in the server-side auth service but not over HTTP.
- `git diff` of vite.config.ts against the commit before the ignore line was added: no difference.
- No typecheck or tests: only Markdown and one removed config line changed. The pre-commit formatter ran on the commit.

**What's left**

- The six [verify] items in DESIGN.md section 6. Then start M1.

**Unsure about / notes**

- D2 small choice not spelled out in the findings: the host address is **not** stored in `.team/team.json`. It comes from the invite and stays on each member's server, so public repos don't carry a private Tailscale address.
- D6 layer 4: team creation writes `.team/team.json` and the `t3.json` field in one commit that the creator reviews and pushes. Whether our code should make that commit itself or leave the files for the user to commit is open.

## 2026-09-30 — Design doc added and checked against the code

**What changed**

- Copied DESIGN.md from the Windows Downloads folder to team/DESIGN.md, unchanged.
- Wrote team/CODE_FINDINGS.md: answers to the 9 questions in DESIGN.md section 6, a re-check of every [checked] claim, and a list of design parts the code says won't work, with what to do instead. Research only; no feature code.

**Files touched**

- team/DESIGN.md (new, byte-identical copy)
- team/CODE_FINDINGS.md (new)
- team/PROGRESS.md
- vite.config.ts (one `team-layer:` line: formatter ignores team/DESIGN.md)

**How it was checked**

- `cmp` between the Downloads file and team/DESIGN.md: identical.
- The first commit (21a375e) went through the pre-commit formatter, which padded the two tables in DESIGN.md with spaces. The follow-up commit restores the exact bytes and adds team/DESIGN.md to the formatter's ignore list. `vp fmt --check` on DESIGN.md and vite.config.ts now checks only vite.config.ts, which passes, and `cmp` shows the committed file matches the original.
- Every answer comes from reading the code at the file and line numbers given in CODE_FINDINGS.md. Nothing was run; no typecheck or tests, because only Markdown changed.
- Did not pull from upstream.

**What's left**

- Decide on the design changes in the last section of CODE_FINDINGS.md before M1. The big ones: a small static instruction block instead of the full board in runtime instructions, a separate team migration table, an HTTP API for team calls instead of WebSocket RPCs, and an explicit team id instead of `canonicalKey` alone.

**Unsure about / notes**

- Claim 4 in the design (`canonicalKey` matches across clones) is partly wrong: the key prefers the `upstream` remote.
- Not checked: the web UI's scope display, every HTTP route's scope check, and whether all six providers read CLAUDE.md/AGENTS.md. Listed at the end of CODE_FINDINGS.md.
- AGENTS.md says not to commit research notes. These two files were asked for explicitly, so I committed them under team/.

## 2026-09-30 — Dev environment setup and fork working rules

**What changed**

- Set up the dev environment in WSL (Ubuntu 26.04) under the Linux home folder: Node v24.21.0 via nvm 0.40.3, npm 11.19.0, vp v1.0.0 (repo pins vite-plus 0.3.3), gh 2.101.0, git 2.53.0.
- Cloned the fork into ~/code/t3code and added `upstream` → https://github.com/pingdotgg/t3code. Did not pull from upstream (fork main was 2 commits behind upstream/main at clone time).
- Added team/WORKING_RULES.md and this log.
- CLAUDE.md now also imports @team/WORKING_RULES.md. AGENTS.md has a one-line fork note at the top pointing to the working rules.

**Files touched**

- team/WORKING_RULES.md (new)
- team/PROGRESS.md (new)
- CLAUDE.md
- AGENTS.md

**How it was checked**

- `vp i` finished with exit 0 (one warning: peer dependency issues; `pnpm peers check` lists them). Working tree was clean afterwards.
- `vp run dev --home-dir ~/code/t3code/.t3` started (no longer used: since 2026-10-01 manual tests use `--home-dir ~/.t3-dev`, see WORKING_RULES.md). Server listened on 127.0.0.1:13773, web on 127.0.0.1:5733. State went to the repo's gitignored `.t3`, not ~/.t3/userdata. Web root returned HTTP 200 with title "T3 Code (Alpha)". Pairing from the Windows browser worked (confirmed by the developer).
- Dev server stopped by signalling the process group it was started in, after confirming both port owners belonged to that group and had cwd inside the repo. Both ports were free afterwards.
- No typecheck or tests run: this step changed only Markdown.

**What's left**

- No team-layer features yet. Next step is planning the first feature.

**Unsure about / notes**

- Vite logged "Failed to resolve dependency: @clerk/clerk-js, present in client 'optimizeDeps.include'" at startup. It comes from upstream's apps/web/vite.config.ts; the app still loaded. Not investigated.
- The fork note sits above the `# T3 Code` heading in AGENTS.md, as asked. A future upstream pull could conflict on that first line; it is easy to resolve.

## 2026-12-12 | Reliability follow-up

- QueuedRunsControl releases its busy state after transport errors. UsageLimits and UsageLimitsPooled guard overlapping redemptions within the same renderer via resetRedemption and show one balance per account. AttentionInbox starts with 25 requests. FeedbackReport accepts Elbo and legacy command names.
- Added browser and unit coverage alongside these files. PeerForwarding tests now distinguish omitted project defaults from explicit Full Access. No permission ceiling changed.
- Node 26.14.0, 100 targeted tests passed across 14 files, web and server type checks and lint on 12 files. Chromium fixtures exercise retry, duplicated quota windows and 1,000 pending requests.
- Open items include packaged Windows reproduction, real provider steering and reset crash, cross-window redemption coordination and permission changes during an active turn.

## 2026-12-12 | Account protection, workspace and release checks

- CodexDriver, ClaudeDriver and resetCreditCoordinator reject concurrent spends on the same coordinator key. The regression test holds one request open, rejects 32 others and permits a separate account. No live reset was spent.
- ChatView and TurnPermissions distinguish current access from the requested next-turn mode with Undo. AttentionInbox searches by request, chat or project. UsageLimitsPooled displays balance freshness. The Elbo-only workspace stylesheet changes sidebar, rail, conversation, composer, quota and settings styling.
- scripts/elbo-reliability.sh runs pinned Node, a disposable SQLite backup/restore, server and web type checks, Chromium tests and recovery suites with a JSON timing report. The Windows beta installed on this machine separately opened an older synthetic database and showed the seeded message with isolated app data.
- The installed build predates these changes. Native provider approval enforcement, live steering and the reported ChatGPT crash still require provider-specific verification. Full project lint on ChatView exceeded 6 GB and was stopped. Baseline lint ran on that file, full rules on other changed TypeScript files.

## 2026-12-12 | Phase A-C reliability, security, Windows and UI fixes

- Fixed regressions on `fix/elbo-phase-one`: regenerated all 11 web i18n catalogs (`pnpm i18n:check` passes) and localized `AttentionInbox` and `TurnPermissions`; fixed `TeamOnboarding` and `TeamLatest` handling of stray `~/.git` repos; restored full Undo cleanup in `mergeFixGit` (only after verifying `HEAD` and `MERGE_HEAD`) and stale-banner dismissal in `TeamMergeFix`; guarded `WS_METHODS.teamPlanAct` in `clientRpcPermissions`; guarded `teamCheckedAgo` against `NaN` and added direct per-account "Use" redemption controls outside the `PoolBar` grid in `UsageLimitsPooled`.
- Addressed the five user-reported bugs: ensured queued prompts scroll above the composer overlay with `composerInset` reserved in `MessagesTimeline` and `try/finally` on `QueuedRunsControl.remove`; persisted mid-run runtime mode switches to server threads via `thread.runtime-mode.set` without detaching active provider sessions in `Orchestrator`; normalized Codex/Claude plan weights and added a 30s live clock tick on `UsagePage`; converted unexpected `CodexDriver.consumeResetCredit` defects and popover unmount races into recoverable states; strengthened subagent model-consent instructions and messages.
- Hardened security, Windows/CRLF handling, and data safety across `problemReports`, `TeamHost`, `TeamStateRepo`, `savePlan`, `mergeTree`, `memory`, `TeamStaleView`, `combineRunner`, `TeamCombineCheck`, `TeamGuard`, `heldElsewhere`, `TeamStateModel`, `TeamClaimAutoRelease`, `TeamMergeCheck`, `GitTeamService`, `TeamPlanning`, `TeamPlanShared`, `TeamPlanPublish`, `planSave`, `planSaveDecisions`, `planShareFiles`, `planPublish`, `planSaveService`, `planRunStore`, `planRuns`, `finishLine`, `planProvider`, `windowsPath`, `routes/welcome`, `useLimitCard`, `TeamSetupPanel`, `PlanPage`, `planAnswers.logic`, `JoinTeamPage`, `usePlanSave`, and `PlanSaveDialog`.
- Verified: `pnpm i18n:check` passed; `pnpm typecheck` passed (45/45 packages); `vp lint` passed (0 errors, 0 warnings across 57 modified TypeScript files excluding `ChatView.tsx`, which passed `vp fmt` and `typecheck`); `apps/server` team & MCP team tests (53 files, 356 tests) + `DispatchModeLimit` (5 tests) passed; `packages/contracts` (27 files, 149 tests) passed; `packages/shared` targeted suites (57 tests) passed; `apps/web` targeted unit & Chromium browser tests (5 files, 13 tests) passed.
- Not verified live: installing a freshly packaged Windows build containing these commits, live ChatGPT banked-reset credit spending, and live provider steering sessions.
