import { assert, describe, it } from "@effect/vitest";

import { WorkspaceRootNotDirectoryError } from "../../workspace/WorkspacePaths.ts";
import { projectErrorWords } from "./projectErrorWords.ts";

describe("projectErrorWords", () => {
  it("says that a file is not a folder", () => {
    const cause = new WorkspaceRootNotDirectoryError({
      workspaceRoot: "/lab/note.txt",
      normalizedWorkspaceRoot: "/lab/note.txt",
    });
    const words = projectErrorWords({ _tag: "ProjectOperationError", message: "raw", cause });
    assert.include(words, "a file, not a folder");
  });

  it("keeps a message meant for people and hides a technical one", () => {
    assert.equal(
      projectErrorWords({ _tag: "ProjectInvalidError", message: "Too long." }),
      "Too long.",
    );
    assert.notInclude(projectErrorWords({ _tag: "Other", message: "raw" }), "raw");
  });
});
