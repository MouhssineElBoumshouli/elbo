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
- Upstream syncs, unless one fixes a security problem.
- Removing tasks a failed plan save already added (the save can only name them).
- New-project folder choice on mobile.
- Planning answer drafts kept in the data folder instead of the browser.
- A smarter rule-conflict check than the keyword one.
- Starting Elbo from PowerShell 7 while the app terminal falls back to Windows PowerShell can pass PowerShell 7's module path to installers (seen in the first-run job).
- `/pair#token=` links from `elbo pair` failed in the dev browser while the same kind of token worked in the pairing form.
- The first-run job checks Antigravity's sign-in state only by assumption (a Google sign-in needs a browser).
