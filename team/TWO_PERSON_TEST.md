# Two-person test

Mouhssine and a classmate, each on their own Windows computer, test the newest Elbo Beta. It takes about an hour. Write down every step that fails or confuses you, with a picture. Pictures must never show an email, a token, a pairing link or a password.

## Both of you

1. Download the newest `Elbo-…-x64.exe` (Beta) from github.com/MouhssineElBoumshouli/elbo/releases and open it. On **Windows protected your PC**, click **More info**, then **Run anyway**.
2. On the welcome screen, answer the problem-reports question. Either answer is fine; write down which one you picked.
3. Under **Connect one AI**, click **Install** on an AI you pay for (Codex for ChatGPT, Claude for Claude, Antigravity for Google), then **Sign in**. It must turn **Ready** without restarting Elbo.
4. Open **Setup**. Make **Git** and **GitHub CLI** say **Ready**: **Install**, then **Sign in** with your own GitHub account.

## Mouhssine: make the team

5. On github.com, make a **private** repository `elbo-two-person-test` with a README. Under **Settings → Collaborators**, invite the classmate.
6. In a terminal, run `gh repo clone <you>/elbo-two-person-test` in Documents. In Elbo, **Add project** and pick that folder.
7. **Settings → About → elbo command**: install it, then open a new terminal in the project folder.
8. Run `elbo team init`, then `git add .team`, `git commit -m "Set up team"` and `git push`.

## Classmate: join

9. Accept the invite (in your email, or at github.com/notifications).
10. Clone the repository the same way (`gh repo clone <mouhssine>/elbo-two-person-test`), and **Add project** in Elbo.
11. Open **Team** in the left rail. Both names must show within a minute.

## Claims and notes

12. Mouhssine: start a chat: "Create index.html with a heading Two-person test." Leave the chat open.
13. Classmate: start a chat: "Change the heading in index.html to Hello." Elbo must stop, name Mouhssine, and offer go anyway, another way, or wait. Pick **Wait**.
14. Classmate: **Team → Notes**, write a note for everyone. Mouhssine must see it on Team within a minute, and reply.

## Plan, vote and decide

15. Mouhssine: press **Ctrl+K**, choose **Plan the next part**, answer two questions, then **Write the plan**. It takes a few minutes.
16. Check that the plan shows **Done when** with 3 to 6 checks. Type one idea under **Saved for later**.
17. **Save the plan** with **Share with the team** on. Then commit and push `.team/` and the AGENTS.md and CLAUDE.md files (`git add -A`, `git commit -m "Plan"`, `git push`).
18. Classmate: run `git pull`. Team must say how many decisions need your vote. **Agree** with one decision.
19. Classmate: on another decision, type a reason in **Push back** and click it. Your own AI answers in a minute or two.
20. Mouhssine: you must see the vote and the push-back. Decide each decision: **Decide: keep**, **Switch to**, or **Take** the push-back's answer.
21. Open `.team/decisions/` in the project. The decided files must say `status: active` and list the votes. **Reopen** one decision and decide it again.

## Updates

22. When a newer Beta is out, an **Update** button appears. Click it, wait, then click it again to restart.

## Afterwards

23. Send Mouhssine the failed or confusing steps with their pictures. Say which AI each of you used, and whether problem reports were on.
