import { RuntimeRequestId } from "@t3tools/contracts/baseSchemas";
import { expect, it } from "vite-plus/test";

import type { PendingApproval, TimelineEntry } from "../../../session-logic";
import { approvalPurposes } from "./approvalPurpose";

const requestId = RuntimeRequestId.make("ask");
const approval = (detail: string, requestKind = "command") =>
  ({ requestId, requestKind, detail }) as unknown as PendingApproval;
const step = (input: string, description?: string) =>
  ({
    kind: "work",
    projectedItem: { item: { type: "command_execution", input, description } },
  }) as unknown as TimelineEntry;

it("takes the words of the step that runs the same command", () => {
  const steps = [step("ls -la", "List the files"), step("rm a", "Delete a file")];
  expect(approvalPurposes([approval("ls -la")], steps).get(requestId)).toBe("List the files");
});

it("says nothing when no step runs exactly that command, or it is not a command", () => {
  const steps = [step("ls", "List the files"), step("rm a")];
  expect(approvalPurposes([approval("ls && rm -rf .")], steps).size).toBe(0);
  expect(approvalPurposes([approval("rm a")], steps).size).toBe(0);
  expect(approvalPurposes([approval("ls", "file-read")], steps).size).toBe(0);
});
