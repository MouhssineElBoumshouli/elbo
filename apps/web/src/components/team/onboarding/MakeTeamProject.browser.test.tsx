import { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Cause from "effect/Cause";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import "~/index.css";
import { render } from "../../../../test/render";

const { previewMakeMock, makeMock } = vi.hoisted(() => ({
  previewMakeMock: vi.fn(),
  makeMock: vi.fn(),
}));

vi.mock("~/state/teamOnboarding", () => ({
  teamOnboarding: {
    previewMake: { label: "previewMake" },
    make: { label: "make" },
  },
}));

vi.mock("~/state/use-atom-command", () => ({
  useAtomCommand: (command: { label: string }) =>
    command.label === "previewMake" ? previewMakeMock : makeMock,
}));

import { MakeTeamProject } from "./MakeTeamProject";

it("opens the dialog, shows steps, and confirms team creation", async () => {
  previewMakeMock.mockReset();
  makeMock.mockReset();
  previewMakeMock.mockResolvedValue(
    AsyncResult.success({
      _tag: "ready",
      createRepo: "mouhssine/atlas-pro",
      steps: [
        "Start Git in this folder and save every file in it as the first version.",
        "Create the private GitHub repo mouhssine/atlas-pro and upload the project to it.",
      ],
    }),
  );
  makeMock.mockResolvedValue(
    AsyncResult.success({
      teamName: "Atlas Pro",
      repo: "https://github.com/mouhssine/atlas-pro.git",
    }),
  );

  await using screen = await render(
    <MakeTeamProject
      environmentId={EnvironmentId.make("local")}
      projectId={ProjectId.make("proj-1")}
      projectTitle="Atlas Pro"
    />,
  );

  await userEvent.click(screen.getByRole("button", { name: "Make this a team project" }));
  await expect.element(page.getByText("What Elbo will do")).toBeVisible();
  await expect
    .element(page.getByText(/Create the private GitHub repo mouhssine\/atlas-pro/))
    .toBeVisible();

  await userEvent.click(page.getByRole("button", { name: "Make it a team project" }));
  expect(makeMock).toHaveBeenCalledTimes(1);
});

it("surfaces server failures inline instead of leaving an empty popup", async () => {
  previewMakeMock.mockReset();
  previewMakeMock.mockResolvedValue(
    AsyncResult.failure(Cause.fail(new Error("The GitHub CLI is not installed."))),
  );

  await using screen = await render(
    <MakeTeamProject
      environmentId={EnvironmentId.make("local")}
      projectId={ProjectId.make("proj-2")}
      projectTitle="Atlas Pro"
    />,
  );

  await userEvent.click(screen.getByRole("button", { name: "Make this a team project" }));
  await expect.element(page.getByText("The GitHub CLI is not installed.")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Try again" })).toBeVisible();
});
