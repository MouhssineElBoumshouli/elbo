import { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { expect, it, vi } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import { render } from "../../../../test/render";
import { makeThreadFixture } from "../../../test-fixtures";
import { AttentionInbox } from "./AttentionInbox";

it("collapses, expands and opens the exact chat that needs approval", async () => {
  const thread = makeThreadFixture({
    id: ThreadId.make("waiting"),
    projectId: ProjectId.make("work"),
    environmentId: EnvironmentId.make("local"),
    title: "Check layout",
  });
  const waiting = { ...thread, hasPendingApprovals: true };
  const open = vi.fn();
  await using screen = await render(
    <AttentionInbox threads={[waiting]} projectTitle={() => "Elbo"} onOpen={open} />,
  );
  const header = screen.getByRole("button", { name: /Inbox/ });
  await expect.element(screen.getByText("Approval")).toBeVisible();
  await userEvent.click(header);
  await expect.element(screen.getByText("Check layout")).not.toBeInTheDocument();
  await userEvent.click(header);
  await userEvent.click(screen.getByText("Check layout"));
  expect(open).toHaveBeenCalledExactlyOnceWith(waiting);
});

it("bounds the first render and opens a later duplicate by identity", async () => {
  const sample = makeThreadFixture({
    projectId: ProjectId.make("work"),
    environmentId: EnvironmentId.make("local"),
    title: "Review",
  });
  const threads = Array.from({ length: 1000 }, (_, i) => ({
    ...sample,
    id: ThreadId.make(String(i)),
    hasPendingApprovals: true,
  }));
  const open = vi.fn();
  await using screen = await render(
    <AttentionInbox
      threads={threads}
      projectTitle={(thread) => "Project " + thread.id}
      onOpen={open}
    />,
  );
  await expect.element(screen.getByText("Project 25", { exact: true })).not.toBeInTheDocument();
  await userEvent.click(screen.getByText("Show more (975 remaining)"));
  await userEvent.click(screen.getByText("Project 25", { exact: true }));
  expect(open).toHaveBeenCalledExactlyOnceWith(threads[25]);
  await screen.getByRole("searchbox").fill("project 999");
  await screen.getByText("Project 999", { exact: true }).click();
  expect(open).toHaveBeenLastCalledWith(threads[999]);
});
