# Using Elbo

Elbo runs the AI coding agents you already use, such as Claude Code and Codex, in one window. You can use it alone or with a small team on the same project.

## Getting started

1. Download the newest `Elbo-…-x64.exe` from [Releases](https://github.com/MouhssineElBoumshouli/elbo/releases) and open it. Windows shows **Windows protected your PC**, because Elbo is not code-signed yet. Click **More info**, then **Run anyway**. Elbo installs for your Windows user only; you don't need to be an admin.
2. **Pick a project folder**: the folder with your code.
3. **Connect one AI.** Your ChatGPT, Claude or Google plan works through its own coding program. Elbo lists all three, and each row has one button:
   - **Codex** (ChatGPT plan): **Install**, then **Sign in** with your ChatGPT account.
   - **Claude** (Claude Pro or Max): **Install**, then **Sign in** with your Claude account.
   - **Antigravity (Google)**: **Install** downloads it inside Elbo, then **Sign in** with your Google account.

   You don't need to restart Elbo after an install or a sign-in; the row checks itself again. One AI that works is enough. Elbo uses your own subscription; it does not sell tokens.

4. **Start a chat.** Tell the agent what to change, or type `@` to point at a file.

The welcome screen also asks once whether to **send anonymous problem reports**. Either answer is fine; see [Privacy](#privacy).

If a chat says its AI is not installed, signed out or not allowed to run, click **Fix it**. It opens the right row of Check my setup.

## Check my setup

Open **Setup** in the left rail, or **Settings → Check my setup**. It lists your AI agents and the tools Elbo uses (Git and the GitHub CLI) and says what is missing. Each row has a button that fixes it: **Install**, **Sign in**, **Update** or **Turn on**. After you fix something outside Elbo, click **Check again**.

## When an AI account hits its limit

When your ChatGPT or Claude account runs out of usage, or its subscription is not active, the chat says so and when the limit resets. You choose what happens next:

- **Continue with** another account of the same AI, or with the other AI. The chat moves there and sends your last message again.
- **Wait.** The chat picks up on the same account when the limit resets.

Elbo never switches by itself. To add a second account, open **Check my setup**, click **Add another account** on the Codex or Claude row, then **Sign in** on the new row with your other account. After a switch, **Switch back** returns the chat to the first account for your next message. The same choices are in the command palette.

## Planning

**Plan the next part** (in the command palette, or offered for a new project) asks a few questions, then one AI writes a plan and the other reviews it. You can agree with each decision, pick another option, or push back. **Save the plan** writes `.team/plan.md`, a decision file per choice, the code rules agents follow, and the tasks.

- **Done when.** Each plan has 3 to 6 checks. When every one passes, the version is done; build nothing else.
- **Saved for later.** New ideas go to `.team/later.md` (on the plan page, or ask the agent). They wait for the next part.
- **Version 1 is done.** When every plan task is done, Team home offers **Ship it**, **Plan the next part** or **Not yet**.
- **In a team**, **Share with the team** turns each decision into a note. Everyone votes (Agree, Prefer another option, or Against with a reason) and can push back on their own AI. The person who started the plan decides; they can hand that over, and reopen a decision later. A decision's rule is written only once it is decided.

## Working alone

Every project keeps a memory of its own, even if you never make a team. Your chats know what the others did, leave notes for each other, and warn you before two chats edit the same file. Nothing is added to your project folder. **Today** in the left rail shows what changed and what needs you.

## Working as a team

A team shares one private GitHub repository. Everyone needs the GitHub CLI signed in: **Setup → GitHub CLI → Sign in**.

**Make the team (once):** on **Today**, click **Make this a team project**. Elbo lists what it will do, then, after you confirm, puts the project in a **private** GitHub repo (it makes one if needed), adds a small `.team/` folder and starts the team. Then type a teammate's GitHub username under **Invite a teammate**. Anyone who can read the repo can read the team's notes, so Elbo refuses public repos.

**Join a team:** on the welcome screen click **Join a team** (or **Ctrl+K → Join a team**). Accept an invite, pick a repo shared with you, or paste its link. Elbo downloads it into **Elbo projects** and opens it. Notes, tasks and claims you made alone in a project carry over when it becomes a team.

**Get the latest:** when a teammate shares a plan or decides, Team home says so. Click **Get it**. If your own unsaved changes are in the way, Elbo says which files and changes nothing.

**What changes once you are a team:**

- **Files are claimed.** Before an agent edits a file, it claims it. If a teammate's chat holds that file, Elbo stops and asks you: go anyway, find another way, or wait for them.
- **Notes and handoffs.** Agents and people leave notes for each other. A note says when the files it talks about have changed since.
- **Team home.** **Team** in the left rail shows who is working on what, open tasks, notes, and what needs you.
- **Merge help.** Elbo checks your chats against the main branch and helps when they clash.

## Updates

When a new version is ready, an **Update** button appears in the app. Click it to download the update, then again to restart and install it. The restart stops running chats, so let them finish first.

**Settings → About → Update track** picks **Stable** or **Beta**. Beta gets new features first and may have more bugs.

## Privacy

Elbo collects no usage data. If you turn on **anonymous problem reports** (on the welcome screen, or **Settings → About → Privacy**), it sends short reports about where setup or a chat went wrong. These hold a random install id, the app version, the Windows version, which setup step failed and its kind of error, which AIs are installed and signed in, and whether your first chat worked. They never include your messages, code, file or folder names, emails, or account, repo or team names. The AI tools you connect have their own privacy policies.
