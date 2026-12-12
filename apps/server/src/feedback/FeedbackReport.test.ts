import { describe, expect, it } from "@effect/vitest";
import type { Command } from "effect/cli";

import { makeCli } from "../binCli.ts";
import { resolveFeedbackSubject } from "./FeedbackReport.ts";

const listedPaths = (command: Command.Command.Any, prefix: string): ReadonlyArray<string> => {
  const path = prefix === "" ? command.name : `${prefix} ${command.name}`;
  return [
    path,
    ...command.subcommands.flatMap((group) =>
      group.commands
        .filter((child) => !child.unlisted)
        .flatMap((child) => listedPaths(child, path)),
    ),
  ];
};

describe("resolveFeedbackSubject", () => {
  it("keeps every listed Elbo command as the subject", () => {
    const paths = listedPaths(makeCli({ cloudEnabled: true }), "");
    // team-layer: existing scripts still report the legacy CLI name.
    expect(paths).toContain("elbo thread send");
    expect(resolveFeedbackSubject("t3 thread send", [])).toBe("t3 thread send");
    expect(resolveFeedbackSubject("elbo unknown", [])).toBe("general");
    expect(paths.filter((path) => resolveFeedbackSubject(path, []) !== path)).toEqual([]);
  });
});
