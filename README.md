<p align="center">
  <img src="./assets/team/elbo-symbol-transparent.png" width="88" height="88" alt="Elbo logo" />
</p>

<h1 align="center">Elbo</h1>

<p align="center">
  <strong>A fast, multi-agent desktop coding workspace built for solo developers and teams.</strong>
</p>

<p align="center">
  <a href="https://github.com/MouhssineElBoumshouli/elbo/releases">
    <img src="https://img.shields.io/github/v/release/MouhssineElBoumshouli/elbo?include_prereleases&label=Windows%20Release&color=4f46e5&style=flat-square" alt="Latest Release" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-111318?style=flat-square" alt="MIT License" />
  </a>
  <img src="https://img.shields.io/badge/platform-Windows%20x64%20%7C%20WSL-262932?style=flat-square" alt="Platform: Windows x64 and WSL" />
</p>

<p align="center">
  <a href="https://github.com/MouhssineElBoumshouli/elbo/releases"><strong>Download for Windows</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="./docs/user/README.md">User Guide</a>
  &nbsp;&middot;&nbsp;
  <a href="https://github.com/MouhssineElBoumshouli/elbo/issues">Report an Issue</a>
</p>

---

## Overview

**Elbo** brings your AI coding harnesses—**Claude Code**, **Codex**, **Antigravity (Gemini & bundled Claude)**, and **OpenCode**—together in one calm, precision-engineered desktop app. Bring your own subscriptions, run multiple agents across projects in parallel, and coordinate safely with teammates without stepping on each other's files.

## Key Features

- **Unified Multi-Agent Workspace** — Switch seamlessly across Claude, Codex, Antigravity, and OpenCode from a clean top-bar model switcher using the subscriptions you already pay for.
- **Smart Auto-Organized Sidebar** — Stay oriented across dozens of chats with built-in **Needs You**, **Active**, and **Timeline** views (`Today`, `Yesterday`, `This week`, `Earlier`), project grouping, and instant search.
- **Built-in Team Coordination** — Shared project rules, automatic file-claim conflict warnings before edits collide, handoff notes that track file drift, and assisted branch merge checks.
- **Studio Design & Living Backdrops** — Crisp Obsidian Dark & Studio Light themes by default, with opt-in **Pixel Koi**, **ASCII Drift**, and **World Map** ambient backdrops plus **Frosted Glass** surfaces in `Settings → Appearance`.
- **Usage & Limits Dashboard** — Unified quota tracking across providers and accounts, live reset countdowns, and safe reset-credit redemption.
- **Privacy First** — Zero telemetry by default. Anonymous problem reports are strictly opt-in and scrub local paths, emails, and credentials before anything leaves your computer.

## Supported AI Harnesses

| Harness         | Supported Models                                                | Setup                                            |
| --------------- | --------------------------------------------------------------- | ------------------------------------------------ |
| **Antigravity** | Gemini 4 Neon / Carbon / Hydrogen, bundled Claude Opus & Sonnet | Sign in via Google account in Setup              |
| **Claude Code** | Claude Opus, Sonnet, Haiku                                      | Install `claude` and run `claude auth login`     |
| **Codex**       | GPT-6 / Codex series                                            | Install `codex` and run `codex login`            |
| **OpenCode**    | Free & custom API models (DeepSeek, Moonshot, local)            | One-click install in `Settings → Check my setup` |

## Installation (Windows)

1. Download the latest `Elbo-*-x64.exe` installer from [GitHub Releases](https://github.com/MouhssineElBoumshouli/elbo/releases).
2. Run the installer. _(Because Elbo is currently unsigned, Windows SmartScreen may show a prompt — select **More info → Run anyway**.)_
3. Elbo installs per-user with no administrator privileges required. Open a project folder, connect your preferred AI harness in `Settings → Check my setup`, and start building.

Automatic updates are built in (`Settings → About → Update track` to choose between **Stable** and **Beta**).

## Building from Source

Elbo is a TypeScript + Electron + Vite+ monorepo. See the [development runbook](./docs/operations/development.md#first-checkout) for full prerequisites.

```bash
# Install dependencies
vp install

# Start desktop dev mode
vp run dev:desktop

# Run typecheck and changed-file checks
vp run typecheck
```

For contributor workflow and release notes, see [team/WORKING_RULES.md](./team/WORKING_RULES.md), [team/PROGRESS.md](./team/PROGRESS.md), and [team/RELEASING.md](./team/RELEASING.md).

## License & Attribution

Released under the [MIT License](./LICENSE). Elbo builds upon MIT-licensed open-source foundations including [T3 Code](https://github.com/pingdotgg/t3code); all original copyright and third-party license notices are preserved in [LICENSE](./LICENSE), [TRADEMARK.md](./TRADEMARK.md), and `Settings → About → Open source licenses`.
