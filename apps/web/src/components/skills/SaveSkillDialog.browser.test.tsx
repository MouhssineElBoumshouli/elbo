import "~/index.css";
import { useState } from "react";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { render } from "../../../test/render";
import { SaveSkillDialog } from "./SaveSkillDialog";
import type { SkillDraft } from "./skillDraft";

function Harness({
  onSave,
  teamAvailable = true,
}: {
  readonly onSave: (draft: SkillDraft) => Promise<string | null>;
  readonly teamAvailable?: boolean;
}) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <span data-testid="state">{open ? "open" : "closed"}</span>
      <SaveSkillDialog
        open={open}
        onOpenChange={setOpen}
        teamAvailable={teamAvailable}
        initialBody="Run the release script."
        onSave={onSave}
      />
    </>
  );
}

it("saves a team skill and closes, after showing a server refusal", async () => {
  const onSave = vi
    .fn<(draft: SkillDraft) => Promise<string | null>>()
    .mockResolvedValueOnce("A skill with this name already exists.")
    .mockResolvedValueOnce(null);
  await using screen = await render(<Harness onSave={onSave} />);

  const save = page.getByRole("button", { name: "Save skill" });
  await expect.element(save).toBeDisabled();

  await userEvent.fill(page.getByLabelText("Name"), "Release Notes");
  await expect
    .element(page.getByText(/Lowercase letters, digits and dashes/))
    .toHaveClass(/text-destructive/);
  await userEvent.fill(page.getByLabelText("Name"), "release-notes");
  await userEvent.fill(page.getByLabelText("Description"), "Write release notes.");
  await expect.element(page.getByText(".team/skills/release-notes/SKILL.md")).toBeVisible();
  await userEvent.click(page.getByRole("switch", { name: /Lock it/ }));
  await userEvent.click(save);

  await expect.element(page.getByText("A skill with this name already exists.")).toBeVisible();
  expect(onSave).toHaveBeenLastCalledWith({
    scope: "team",
    name: "release-notes",
    description: "Write release notes.",
    body: "Run the release script.",
    locked: true,
  });

  await userEvent.click(save);
  await expect.element(screen.getByTestId("state")).toHaveTextContent("closed");
  expect(onSave).toHaveBeenCalledTimes(2);
});

it("offers only a personal skill without a project", async () => {
  const onSave = vi.fn<(draft: SkillDraft) => Promise<string | null>>().mockResolvedValue(null);
  await using _screen = await render(<Harness onSave={onSave} teamAvailable={false} />);

  await expect.element(page.getByRole("button", { name: "Team" })).toBeDisabled();
  await userEvent.fill(page.getByLabelText("Name"), "notes");
  await expect.element(page.getByText("~/.elbo/skills/notes/SKILL.md")).toBeVisible();
  await userEvent.fill(page.getByLabelText("Description"), "My notes.");
  await userEvent.click(page.getByRole("button", { name: "Save skill" }));

  expect(onSave).toHaveBeenCalledWith(
    expect.objectContaining({ scope: "personal", locked: false }),
  );
});
