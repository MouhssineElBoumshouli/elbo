# Projects, and friends in a chat (plan)

Asked for by Mouhssine on 2026-12-20, after Claude Code Projects, Cursor Projects and Raycast Agents. Mockup approved the same day ("go ahead"): a project page, a coordinator, and three ways to bring a teammate into a chat. Build order he approved: the page, then send a copy and ask a question, then join live.

## What a project is

A team project as Elbo already has it (a GitHub repo with `.team/`). The page brings together what exists:

| Mockup                      | Source                                                         |
| --------------------------- | -------------------------------------------------------------- |
| Goal                        | `.team/plan.json` → `brief.what` (and `brief.lead`)            |
| Parts, who, state           | team tasks (`TeamFeedTeam.tasks`, `doneTasks`), the task board |
| Instructions for every chat | `.team/rulebook.md`                                            |
| Decisions so far            | `.team/decisions/*.md` (first heading of each)                 |
| People, online              | `TeamFeedTeam.members`, claims                                 |
| Coordinator                 | new (slice 2)                                                  |

## Slices

1. **Project page.** RPC `team.projectOverview` (goal, lead, rulebook text, decision titles), read from the project folder. Team mode of the Team page takes the mockup's layout: header with goal, the coordinator card (until slice 2: "Plan the next part"), Parts (the board), and a side column with instructions, decisions and people. Solo mode stays as it is.
2. **Coordinator.** A chat per project, marked as the coordinator, that reads the plan and tasks, starts a helper chat for a part (Elbo's own child chats), and reports where each part is. Its instructions are model-facing text: test with real runs before shipping.
3. **Send a copy.** A chat's messages (text only, no attachments) written to the team state for one teammate; their Elbo lists it and can open it as a new chat. Size cap; who sent it and when.
4. **Ask a question.** "@name" in the composer, or a tool for the AI, writes a team question tied to the chat (extends `TeamQuestions`, today used only by the clash card). The answer returns as a message in that chat and the AI continues.
5. **Join live.** The owner invites a teammate by name; the teammate's Elbo connects to the owner's (Elbo's environment links / pairing), sees the chat live and can send messages, shown with their name. Runs on the owner's computer and AI plan; a bar shows who is in; the owner removes anyone in one click. Only while the owner's computer is on.

Each slice: checks, tests, a picture, PROGRESS.md. No Beta until Mouhssine says everything is good.
