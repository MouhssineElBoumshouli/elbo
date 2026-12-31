#!/usr/bin/env node
// oxlint-disable effecttsgo/node-builtin-import, effecttsgo/global-timers, effecttsgo/global-date, effecttsgo/global-console -- drives Playwright (promises), an installer and PowerShell on a CI machine.
// team-layer: times a new Windows user from installing Elbo to the first AI answer
// (.github/workflows/team-first-run.yml). The real installer, the real app and the real Claude Code
// installer behind upstream's Set up; the sign-in is stubbed with an API key and a local fake
// Anthropic API, because a real one needs a person in a browser. The folder is typed into the real
// Windows dialog. Measures machine time per step, not the user's reading time.
//
// With --ai opencode it takes the path for people without a paid plan instead: "Free or other
// models (OpenCode)", its real install, a free model picked on Welcome, and a real answer from it.
//
//   node scripts/team-first-answer.ts --tag v1.0.0-nightly.20261209.1 [--repo owner/name] [--ai opencode]
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeHttp from "node:http";
import * as NodePath from "node:path";
import * as NodeUtil from "node:util";

import { chromium, type Browser, type Page } from "playwright-core";

import { firstAnswerMarkdown, firstAnswerReport, type TimedStep } from "./lib/team-first-answer.ts";

const BUDGET_MS = 120_000;
const DEBUG_PORT = 9333;
const REPLY = "Hello from the first-run check.";
const WORK = "C:\\elbo-first-answer";
const PROJECT = NodePath.join(WORK, "demo");
const SHOTS = NodePath.join(WORK, "shots");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const { values } = NodeUtil.parseArgs({
  options: {
    tag: { type: "string" },
    repo: { type: "string", default: "MouhssineElBoumshouli/elbo" },
    ai: { type: "string", default: "claude" },
  },
});
if (!values.tag) throw new Error("--tag is required");
const OPENCODE = values.ai === "opencode";

// The test's copy of server-metrics' fake (that file runs its CLI when imported): one short reply.
function serveFakeAnthropic(): Promise<{
  readonly port: number;
  readonly server: NodeHttp.Server;
}> {
  const event = (type: string, data: object) =>
    `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  const server = NodeHttp.createServer((request, response) => {
    let raw = "";
    request.on("data", (chunk: Buffer) => (raw += chunk.toString()));
    request.on("end", () => {
      const url = request.url ?? "";
      if (url.includes("count_tokens")) {
        response.writeHead(200, { "content-type": "application/json" });
        return response.end(JSON.stringify({ input_tokens: 100 }));
      }
      if (!url.startsWith("/v1/messages")) {
        response.writeHead(404, { "content-type": "application/json" });
        return response.end(JSON.stringify({ type: "error", error: { type: "not_found_error" } }));
      }
      const body = (() => {
        try {
          return JSON.parse(raw) as { stream?: boolean; model?: string };
        } catch {
          return {};
        }
      })();
      const model = body.model ?? "claude-sonnet-4-5";
      const message = { id: "msg_first_run", type: "message", role: "assistant", model };
      if (body.stream !== true) {
        response.writeHead(200, { "content-type": "application/json" });
        return response.end(
          JSON.stringify({
            ...message,
            content: [{ type: "text", text: REPLY }],
            stop_reason: "end_turn",
            stop_sequence: null,
            usage: { input_tokens: 10, output_tokens: 8 },
          }),
        );
      }
      response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
      response.end(
        [
          event("message_start", {
            message: {
              ...message,
              content: [],
              stop_reason: null,
              stop_sequence: null,
              usage: { input_tokens: 100, output_tokens: 1 },
            },
          }),
          event("content_block_start", { index: 0, content_block: { type: "text", text: "" } }),
          event("content_block_delta", { index: 0, delta: { type: "text_delta", text: REPLY } }),
          event("content_block_stop", { index: 0 }),
          event("message_delta", {
            delta: { stop_reason: "end_turn", stop_sequence: null },
            usage: { output_tokens: 8 },
          }),
          event("message_stop", {}),
        ].join(""),
      );
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({ port: typeof address === "object" && address ? address.port : 0, server });
    });
  });
}

function run(command: string, args: ReadonlyArray<string>, env?: NodeJS.ProcessEnv) {
  return new Promise<void>((resolve, reject) => {
    const child = NodeChildProcess.spawn(command, args, { stdio: "inherit", env });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} exited with ${code}`)),
    );
  });
}

/** PowerShell's SendKeys types into the window in front: here, the folder dialog. */
const typeKeys = (keys: string) =>
  run("powershell.exe", [
    "-NoProfile",
    "-Command",
    `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('${keys}')`,
  ]);

/** The environment of an app started from the Start menu (see team-first-run-check.ts). */
const startMenuEnvironment = (): NodeJS.ProcessEnv =>
  Object.fromEntries(
    Object.entries(process.env).filter(([name]) => name.toLowerCase() !== "psmodulepath"),
  );

async function connect(): Promise<Browser> {
  const deadline = Date.now() + 120_000;
  for (;;) {
    try {
      return await chromium.connectOverCDP(`http://127.0.0.1:${DEBUG_PORT}`);
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await sleep(250);
    }
  }
}

async function appPage(browser: Browser, text: string): Promise<Page> {
  const deadline = Date.now() + 180_000;
  for (;;) {
    for (const page of browser.contexts().flatMap((context) => context.pages())) {
      if (
        await page
          .getByText(text)
          .first()
          .isVisible()
          .catch(() => false)
      )
        return page;
    }
    if (Date.now() > deadline) throw new Error(`no window showed "${text}"`);
    await sleep(250);
  }
}

const steps: TimedStep[] = [];
async function step<A>(name: string, counted: boolean, body: () => Promise<A>): Promise<A> {
  const started = Date.now();
  const result = await body();
  steps.push({ name, ms: Date.now() - started, counted });
  console.log(`${name}: ${((Date.now() - started) / 1000).toFixed(1)} s`);
  return result;
}

async function main() {
  NodeFS.mkdirSync(PROJECT, { recursive: true });
  NodeFS.mkdirSync(SHOTS, { recursive: true });
  const api = await serveFakeAnthropic();
  let page: Page | undefined;
  try {
    await step("Download the installer", false, () =>
      run("gh", [
        "release",
        "download",
        values.tag!,
        "-R",
        values.repo!,
        "--pattern",
        "*-x64.exe",
        "--dir",
        WORK,
        "--clobber",
      ]),
    );
    const installer = NodeFS.readdirSync(WORK).find((name) => name.endsWith("-x64.exe"));
    if (!installer) throw new Error("the release has no Windows installer");
    await step("Install Elbo", true, () => run(NodePath.join(WORK, installer), ["/S"]));
    const installDir = NodePath.join(process.env.LOCALAPPDATA ?? "", "Programs", "elbo");
    const exe = NodeFS.readdirSync(installDir).find(
      (name) => name.endsWith(".exe") && !name.toLowerCase().startsWith("uninstall"),
    );
    if (!exe) throw new Error(`no app in ${installDir}`);

    page = await step("Open Elbo to the Welcome page", true, async () => {
      NodeChildProcess.spawn(
        NodePath.join(installDir, exe),
        [`--remote-debugging-port=${DEBUG_PORT}`],
        {
          detached: true,
          stdio: "ignore",
          env: OPENCODE
            ? startMenuEnvironment()
            : {
                ...startMenuEnvironment(),
                ANTHROPIC_API_KEY: "sk-first-run",
                ANTHROPIC_BASE_URL: `http://127.0.0.1:${api.port}`,
                CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
              },
        },
      ).unref();
      return appPage(await connect(), "Welcome to Elbo");
    });
    const app = page;
    // Untimed pictures of a fresh install, for the two-person test's wording.
    await app.screenshot({ path: NodePath.join(SHOTS, "welcome.png") });
    await app.locator("[data-problem-reports-question]").scrollIntoViewIfNeeded();
    await app.screenshot({ path: NodePath.join(SHOTS, "welcome-bottom.png") });

    if (OPENCODE) {
      await step("Set up OpenCode (install)", true, async () => {
        await app.getByRole("button", { name: "Set up OpenCode" }).click();
        await app.getByRole("button", { name: "Use this model" }).waitFor({ timeout: 15 * 60_000 });
      });
      await app.screenshot({ path: NodePath.join(SHOTS, "opencode-choice.png") });
      await step("Pick a free model", true, async () => {
        await app.getByRole("button", { name: "Use this model" }).click();
        await app.getByText("enough to start").waitFor({ timeout: 60_000 });
      });
    } else {
      await step("Set up Claude (install)", true, async () => {
        await app.getByRole("button", { name: "Set up Claude" }).click();
        await app.getByText("enough to start").waitFor({ timeout: 15 * 60_000 });
      });
      steps.push({ name: "Sign in to Claude (stubbed: API key)", ms: 0, counted: true });
    }

    await step("Pick a project folder", true, async () => {
      await app.getByRole("button", { name: "Open a folder you have" }).click();
      const start = app.getByRole("button", { name: "Start a chat" });
      await sleep(1500);
      // With Claude ready, Start a chat turns on once the folder is added. Enter in the dialog's
      // Folder box can open the folder instead of choosing it; a second Enter chooses it.
      for (const keys of [`${PROJECT}{ENTER}`, "{ENTER}", "{ENTER}"]) {
        await typeKeys(keys);
        for (const deadline = Date.now() + 4000; Date.now() < deadline; await sleep(250)) {
          if (await start.isEnabled().catch(() => false)) return;
        }
      }
      throw new Error("the folder dialog did not pick the folder");
    });

    await step("Start a chat and get the first answer", true, async () => {
      await app.getByRole("button", { name: "Start a chat" }).click();
      const composer = app.getByRole("textbox").first();
      await composer.waitFor({ timeout: 60_000 });
      await composer.click();
      await app.keyboard.type("Say hello.");
      await app.keyboard.press("Enter");
      if (!OPENCODE) {
        await app.getByText(REPLY).first().waitFor({ timeout: 180_000 });
        return;
      }
      // A real free model: two words from it count as the first answer. The row's own "Elbo"
      // label is one word, so it alone does not pass.
      const reply = app
        .locator('[data-message-role="assistant"]')
        .filter({ hasText: /[a-z]{2,}\W+[a-z]{2,}/iu });
      await reply.first().waitFor({ timeout: 180_000 });
      console.log(`The answer: ${(await reply.first().innerText()).slice(0, 200)}`);
    });
  } catch (error) {
    await page?.screenshot({ path: NodePath.join(SHOTS, "failed.png") }).catch(() => undefined);
    throw error;
  } finally {
    api.server.close();
    const report = firstAnswerReport(steps, BUDGET_MS);
    console.log(JSON.stringify(report, null, 2));
    if (process.env.GITHUB_STEP_SUMMARY) {
      NodeFS.appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        `## Install to first answer (${OPENCODE ? "OpenCode, free model" : "Claude"})\n\n${firstAnswerMarkdown(report)}\n`,
      );
    }
  }
  await page?.screenshot({ path: NodePath.join(SHOTS, "first-answer.png") });
  await page?.locator('[data-team-rail-entry="Setup"]').click();
  await page?.getByText("GitHub CLI", { exact: true }).first().waitFor({ timeout: 60_000 });
  await page?.screenshot({ path: NodePath.join(SHOTS, "setup.png") });
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
