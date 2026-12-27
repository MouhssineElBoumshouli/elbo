// team-layer: an AI's own start check can run out of time on a busy computer while the AI works
// fine. That is not a broken AI, so it gets calm words, and none at all once the AI is answering.
import type { ServerProvider } from "@t3tools/contracts/server";

export const isSlowCheck = (
  status: Pick<ServerProvider, "installed" | "status" | "message"> | null,
): boolean =>
  status !== null &&
  status.installed &&
  (status.status === "error" || status.status === "warning") &&
  /timed out/iu.test(status.message ?? "");

export const slowCheckWords = (name: string) => ({
  title: `${name} is slow to start`,
  message: "This computer looks busy. You can still send your message.",
  retry: "Check again",
});
