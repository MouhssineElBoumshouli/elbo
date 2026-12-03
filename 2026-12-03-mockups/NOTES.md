# 2026-12-03: "navy map" design mockups (Part 5, for approval, nothing built)

Static HTML pages, rendered at 1440×900. Not app code. Main at `dc7e50e113` when made. To view the pages: serve this folder (`python3 -m http.server`) and open them.

- `1-chat-dark.png` (`chat.html`): the chat screen. Rail, a floating sidebar with "Needs you" rows on top, the chat column in the middle with a warning card and a math answer, the message box as a floating panel.
- `2-team-dark.png` (`team.html`): Team home. Needs you, who is working on what, the plan's "Done when" with progress, notes.
- `3-plan-dark.png` (`plan.html`): the plan page. Done when, decisions with votes, a push-back card, save.
- `4-chat-light.png` (`chat-light.html`): the chat screen in light mode.

## How it stays light

- The map is one still picture (`map-*.svg`, made once by `make-map.py`) used as the page background: drawn when the window opens, never redrawn while you work. No animation, no `backdrop-filter` blur, no `:has()` selectors.
- In the app it would be a pre-rendered PNG or WebP (one per theme), not this SVG of ~3,000 characters, so it decodes once and costs nothing after.
- Panels are plain colors with a 1px border and one soft shadow.

## Kept from Elbo

The cyan accent `#21b0c0`, the navy text color `#15355b` in light mode, the Elbo icon, Figtree, the rail (Chats, Team, Setup, Settings).
