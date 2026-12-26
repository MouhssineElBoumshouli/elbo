import { describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { TEAM_IDENTITY } from "@t3tools/shared/teamIdentity";

import { makeCli } from "../binCli.ts";

const makeListed = Effect.map(makeCli({ cloudEnabled: false }), (cli) => ({
  cli,
  listed: cli.subcommands.flatMap((group) => group.commands).filter((c) => !c.unlisted),
}));

describe("elbo command", () => {
  it.effect("is named elbo, so --version prints `elbo v…`", () =>
    Effect.gen(function* () {
      const { cli } = yield* makeListed;
      expect(cli.name).toBe(TEAM_IDENTITY.cliName);
      expect(cli.description).not.toMatch(/T3 Code|`t3/);
    }),
  );

  it.effect("lists no subcommand that names T3 Code or the t3 command", () =>
    Effect.gen(function* () {
      const { listed } = yield* makeListed;
      const leaks = listed.flatMap((command) =>
        [command.description, command.shortDescription]
          .filter((text) => text !== undefined && /T3 Code|T3's|`t3`|\bt3 /.test(text))
          .map((text) => `${command.name}: ${text}`),
      );
      expect(leaks).toEqual([]);
    }),
  );

  it.effect("does not offer upstream's update, install or uninstall of `t3`", () =>
    Effect.gen(function* () {
      const { listed } = yield* makeListed;
      for (const name of ["update", "install", "uninstall"]) {
        const command = listed.find((c) => c.name === name);
        expect(command?.description).toContain(TEAM_IDENTITY.name);
      }
    }),
  );
});
