# Beta test guide (December 21 Beta)

This guide walks you through everything new in this Beta, plus the main features of Elbo, in the order they make sense. **Part 1** you do alone (about 45 minutes). **Part 2** needs a friend on their own computer (about 1 hour 15 minutes).

How to report:

- Each step says what you should **see**. When something doesn't match, is confusing or breaks, write down the step number and what happened, and take a picture of the Elbo window.
- Pictures must never show an email, a password, a code or an invite link.
- Button names may differ slightly from what's written here. If you can't find one, that's worth reporting too.

---

## Part 0: Install the Beta

1. Go to github.com/MouhssineElBoumshouli/elbo/releases and download the newest `Elbo-…-x64.exe` (marked **Pre-release**). If Elbo is already installed, you can instead click **Update** in the app (or **Check for updates**), then click it again to restart.
2. If Windows shows **Windows protected your PC**, click **More info**, then **Run anyway**.
3. **See:** Elbo opens. If it's a fresh install: "Welcome to Elbo".

---

## Part 1: On your own

### A. Your AIs

4. Open **Setup**. **See:** each AI (Claude, Codex, Antigravity…) with **Ready**, or **Set up**. Set up at least one you pay for (two is better for step 9).
5. Also in Setup: **Git** and **GitHub CLI** should say **Ready**. If not, click **Install**, then **Sign in** with your GitHub account.

### B. Chats

6. Pick a small test folder (make one with a text file in it) and start a chat: "Make a file hello.txt that says hi." **See:** the AI does it, and you can follow its work in the chat.
7. While a chat waits for you (a question or an approval), look at the sidebar. **See:** an orange dot beside its name, and the whole name stays readable. Pop-up messages show one at a time, in the bottom right corner.
8. Press **Ctrl+K**. **See:** a search box for chats, projects, profiles and actions. Type part of a chat's name and open it.
9. **Switch AI in the middle of a chat:** in an existing chat, pick another AI from the AI/model picker under the message box, then ask "What did we just do?" **See:** the new AI knows what happened before, because Elbo passed the conversation over.

### C. Profiles (School, Personal, Work…)

10. At the top of the sidebar, open the profile menu and choose **New profile…**. Make "School" with a color and a picture. Make a second one, "Personal".
11. Right-click a project in the sidebar and use **Move to** to put it in "School"; its chats go with it. (Only a chat without a project can be moved by itself.) **See:** switching profiles shows only that profile's chats and projects.
12. Open the profile menu and choose **Sort chats into profiles…**. Click **Suggest a sorting**. **See:** "Check the sorting", with the AI's suggestion. Click **Use this sorting** if you like it; nothing moves before that.
    12b. **Switch between chats of different profiles (new):** open a chat in "School", then one in "Personal". **See:** **Open chats** at the top of the sidebar lists both, each with its profile's picture. Click the School one, or press **Ctrl+Tab**. **See:** that chat opens and the sidebar stays on Personal. The dot on a row is orange when the chat needs you, blue while the AI works, green when it finished. Point at a row and click **×** to take it off the list; the chat itself stays.
13. Open a chat. **See:** the open chat has the profile's color. Press **Ctrl+K** and type a profile name. **See:** you can switch profiles from there.

### D. Computer use and the built-in browser

14. In a Codex or Claude chat, ask: "Open Notepad and type hello." **See:** the AI asks for permission, then controls the app. It must not need the Codex desktop app installed.
15. Open Elbo's built-in browser and try signing into Google there. **See:** Elbo explains that Google blocks sign-in inside apps, and offers to open your normal browser instead.

### E. Plans and the task board

16. Click **Today** (it says **Team** for a team project) on the far left and pick your test project at the top. Under **Tasks**, click **Plan the project**. Answer the questions (**I don't know, you choose** is fine), pick a size, then **Write the plan**. **See:** after a few minutes, a plan with its parts, **Done when** checks, and decisions with plain explanations (**Explain this to me**).
17. Save the plan. **See:** the exact files it will save, and "your other changes stay on this computer".
18. On the project page, look at **Tasks**. **See:** the plan's parts as a list, with what is being done first. Click **Add task** to add one yourself. Click **Start** on a task. **See:** a chat opens with the first message written for you. Press **Enter** to send it. The task moves under **Being done**.
    18b. **Undo a message (new):** ask for a small change, then hover over your message and click **Undo this message**, then **Revert files too**. **See:** the message is back in the message box and its file changes are gone. A file you changed afterwards stays, and Elbo names it.

---

## Part 2: With a friend

You both need Part 0 done and GitHub CLI **Ready** (step 5). Use a small test project with nothing private in it.

### F. Make a team project

19. **You:** on your test project's page, click **Make this a team project** at the top, read "What will happen", then confirm. **See:** within a minute, it becomes a team project, with a **private** GitHub repo.
20. **You:** click **Invite** at the top, type your friend's GitHub username and click **Invite**. **See:** "Invite sent to …".
21. **Friend:** press **Ctrl+K**, choose **Join a team**, find your invite under **Invites waiting for you**, and click **Accept and open**. **See:** the project opens with both your names under **Team** within a minute.

### G. The project page

22. **Both:** open the project page. **See:** at the top, the **Goal** (from the plan). Under **Work**: an orange strip if something needs you, then **Tasks** and **Coordinator**. On the side: **Team**, **Decisions so far** and **Instructions for every chat**. The second tab, **Notes and handoffs**, holds the notes and what people finished last.
23. **Friend:** open the pull requests button. **See:** only this project's pull requests, not hundreds from strangers. (This was the bug your friend hit.)

### H. Claims and notes

24. **You:** start a chat that changes a file, for example "Create index.html with a heading Test." Leave it open.
25. **Friend:** start a chat that changes the same file: "Change the heading in index.html to Hello." **See:** Elbo pauses and says you're working on it, with choices **Wait**, **Find another way** and **Go anyway**, with the suggested one on top, and **Ask … a question** below. Try asking. **You:** answer it.
26. **Friend:** on the project page, open **Notes and handoffs**, write a note to you and add it. **You:** **see** it within a minute, and reply.

    26b. **Share (new):** in a chat with its own copy of the project, let the AI change something. **See:** "Only you have this change" above the message box. **Friend:** change the same file in your own chat and click **Share** first. **You:** click **Share** too. **See:** "Fitting your change together with the work of …", then "Does this still look right?". Try it, then click **Looks good, share**. **See:** both changes in the project. **Undo** takes only yours out again.

### I. The coordinator (new)

27. **You:** on the project page, click **Start the coordinator**. **See:** a new chat opens with the question already written. Press **Enter**. The AI answers in plain words: what's done, in progress, waiting, and what it would start next.
28. Tell it: "Yes, start <one part it suggests>." **See:** it starts a new chat for that part, and that part moves under **Being done**, with you as owner.
29. Ask it to start a part that depends on another unfinished part. **See:** it refuses and says why.
30. Go back to the project page. **See:** the card now shows the coordinator's title, a status (**Working**, **Needs you** or **Ready**) and **Open coordinator**.

### J. Send a copy of a chat (new)

31. **You:** right-click a chat in the sidebar (or its **…** menu), choose **Send a copy to…**, then your friend's name. **See:** "Copy sent to … They'll get a note about it."
32. **Friend:** **see** a note saying you sent a copy. Open the project page. **See:** **Shared with you**, with the chat's title, from you, and when.
33. **Friend:** click **Open as a new chat**. Press **Enter** to send the message that is written for you. **See:** the AI briefly says where your chat stands and what's left, without you explaining anything.

### K. Ask a teammate a question (new)

34. **You:** in a chat in the team project, write: "@<friend's name> which color should the heading be?" **See:** the AI says it asked them and that the answer will come back here.
35. **Friend:** on the project page, **see** in the orange strip that you asked a question. Click **Answer**. **See:** the note "Question from …'s chat". Type an answer and click **Answer**.
36. **You:** within about a minute, **see** the answer arrive in your chat as a new message, and the AI continue with it.
37. **You:** ask another question. **Friend:** this time mark it done without answering. **You:** **see** your chat told that the question was closed without an answer.

### L. Join a chat live (new)

38. **You:** install Tailscale (free) from tailscale.com/download and sign in (Google works). Your friend doesn't need it.
39. **You:** open a chat's **…** menu and choose **Invite to this chat…**. **See:** either a link, or a clear message saying what Tailscale still needs (HTTPS or Funnel switched on in Tailscale's settings), with a link to fix it. Fix it and try again.
40. **You:** click **Send the link to <friend>** (or copy the link and send it yourself).
41. **Friend:** open the link in a browser and type your name. **See:** the chat, updating live as your AI works.
42. **Friend:** type a message. **You:** **see** it waiting with **Send** and **Dismiss**. Click **Send**. **See:** your AI answers it, and your friend sees that live.
43. **You:** click **Close invite**. **See:** your friend can't see the chat anymore.

---

## Afterwards

44. Collect the step numbers that failed or confused you, with pictures. Say which AI each of you used.
