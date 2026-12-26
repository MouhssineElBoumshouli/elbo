import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import type { PortableSkillSaveInput } from "@t3tools/contracts/portableSkills";
import type { ServerProviderSkill } from "@t3tools/contracts/server";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import { discoverPortableSkills, savePortableSkill } from "./PortableSkills.ts";
import {
  isSafeSkillName,
  hashSkillContents,
  mergePortableSkills,
  parsePortableSkill,
} from "./portableSkillsCore.ts";

const writeSkill = Effect.fn(function* (skillsDir: string, name: string, contents: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  yield* fs.makeDirectory(path.join(skillsDir, name), { recursive: true });
  yield* fs.writeFileString(path.join(skillsDir, name, "SKILL.md"), contents);
});

const makeRoots = Effect.fn(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const temp = yield* fs.makeTempDirectoryScoped({ prefix: "t3-portable-skills-" });
  const repoRoot = path.join(temp, "repo");
  const homeDir = path.join(temp, "home");
  yield* fs.makeDirectory(repoRoot, { recursive: true });
  yield* fs.makeDirectory(homeDir, { recursive: true });
  return {
    temp,
    repoRoot,
    homeDir,
    teamDir: path.join(repoRoot, ".team", "skills"),
    personalDir: path.join(homeDir, ".elbo", "skills"),
  };
});

const saveInput = (overrides: Partial<PortableSkillSaveInput> = {}): PortableSkillSaveInput => ({
  scope: "team",
  name: "release-notes",
  description: "Write release notes.",
  body: "Read the merged PRs, then write notes.",
  ...overrides,
});

const failureDetail = <A>(exit: Exit.Exit<A, { readonly detail: string }>) => {
  if (Exit.isSuccess(exit)) throw new Error("expected the save to fail");
  const error = exit.cause.reasons.find((reason) => reason._tag === "Fail");
  return error?._tag === "Fail" ? error.error.detail : "";
};

const skill = (name: string, origin?: ServerProviderSkill["origin"]): ServerProviderSkill => ({
  name,
  path: `/skills/${name}/SKILL.md`,
  enabled: true,
  ...(origin ? { origin } : {}),
});

it("parses name, description, lock and owners from frontmatter", () => {
  const parsed = parsePortableSkill(
    "---\nname: Deploy\ndescription: Ship it.\nelbo:\n  locked: true\nowners: [ana, bo]\n---\nSteps\n",
  );
  assert.deepEqual(parsed, {
    name: "Deploy",
    description: "Ship it.",
    locked: true,
    owners: ["ana", "bo"],
    body: "Steps\n",
  });
  assert.isTrue(parsePortableSkill("---\nlocked: true\n---\nx").locked);
  assert.deepEqual(parsePortableSkill("no frontmatter"), {
    locked: false,
    owners: [],
    body: "no frontmatter",
  });
});

it("keeps the provider's name and renames a colliding portable skill", () => {
  const merged = mergePortableSkills(
    [skill("review")],
    [skill("review", "team"), skill("deploy", "team"), skill("deploy", "personal")],
  );
  assert.deepEqual(
    merged.map((entry) => [entry.name, entry.origin, entry.displayName]),
    [
      ["review", undefined, undefined],
      ["team:review", "team", "review"],
      ["deploy", "team", undefined],
      ["personal:deploy", "personal", "deploy"],
    ],
  );
});

it.layer(NodeServices.layer)("portable skills on disk", (it) => {
  it.effect("discovers team skills before personal ones, with hashes and locks", () =>
    Effect.gen(function* () {
      const roots = yield* makeRoots();
      const deploy = "---\ndescription: Deploy the app.\nlocked: true\n---\nRun deploy.\n";
      yield* writeSkill(roots.teamDir, "deploy", deploy);
      yield* writeSkill(roots.personalDir, "notes", "---\ndescription: My notes.\n---\nHi\n");
      yield* writeSkill(roots.teamDir, "Bad_Name", "---\ndescription: skipped\n---\n");
      yield* writeSkill(roots.teamDir, "huge", `---\ndescription: big\n---\n${"x".repeat(70_000)}`);

      const skills = yield* discoverPortableSkills(roots);
      assert.deepEqual(
        skills.map((entry) => [entry.name, entry.origin, entry.locked, entry.description]),
        [
          ["deploy", "team", true, "Deploy the app."],
          ["notes", "personal", false, "My notes."],
        ],
      );
      assert.strictEqual(skills[0]?.contentHash, hashSkillContents(deploy));
    }),
  );

  it.effect("finds no team skills without a project", () =>
    Effect.gen(function* () {
      const roots = yield* makeRoots();
      yield* writeSkill(roots.teamDir, "deploy", "---\ndescription: d\n---\n");
      const skills = yield* discoverPortableSkills({ repoRoot: null, homeDir: roots.homeDir });
      assert.deepEqual(skills, []);
    }),
  );

  it.effect("saves atomically and reads back what it wrote", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const roots = yield* makeRoots();
      const result = yield* savePortableSkill(roots, saveInput({ locked: true }));
      const skillDir = path.join(roots.teamDir, "release-notes");
      assert.strictEqual(result.path, path.join(skillDir, "SKILL.md"));
      assert.deepEqual(yield* fs.readDirectory(skillDir), ["SKILL.md"]);
      const written = yield* fs.readFileString(result.path);
      assert.strictEqual(result.contentHash, hashSkillContents(written));
      const [found] = yield* discoverPortableSkills(roots);
      assert.deepEqual(
        [found?.name, found?.description, found?.locked],
        ["release-notes", "Write release notes.", true],
      );

      const personal = yield* savePortableSkill(roots, saveInput({ scope: "personal" }));
      assert.strictEqual(personal.path, path.join(roots.personalDir, "release-notes", "SKILL.md"));
    }),
  );

  it.effect("refuses unsafe names and never writes outside the skills folders", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const roots = yield* makeRoots();
      for (const name of ["../escape", "a/b", "..", ".claude", "Upper", "", "x".repeat(65)]) {
        const exit = yield* Effect.exit(savePortableSkill(roots, saveInput({ name })));
        assert.match(failureDetail(exit), /lowercase letters/);
      }
      assert.isFalse(yield* fs.exists(path.join(roots.repoRoot, ".team")));
      assert.isFalse(yield* fs.exists(path.join(roots.temp, "escape")));
    }),
  );

  it.effect("refuses a symlinked skills folder that leads out of the repo", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const roots = yield* makeRoots();
      const outside = path.join(roots.temp, "outside");
      yield* fs.makeDirectory(outside);
      yield* fs.symlink(outside, path.join(roots.repoRoot, ".team"));
      const exit = yield* Effect.exit(savePortableSkill(roots, saveInput()));
      assert.match(failureDetail(exit), /points outside/);
      assert.deepEqual(yield* fs.readDirectory(outside), []);
    }),
  );

  it.effect("refuses to replace a locked skill, an existing one, or a changed one", () =>
    Effect.gen(function* () {
      const roots = yield* makeRoots();
      const first = yield* savePortableSkill(roots, saveInput());

      const existing = yield* Effect.exit(savePortableSkill(roots, saveInput()));
      assert.match(failureDetail(existing), /already exists/);

      const stale = yield* Effect.exit(
        savePortableSkill(roots, saveInput({ body: "new", expectedHash: "0".repeat(64) })),
      );
      assert.match(failureDetail(stale), /changed since you opened it/);

      const updated = yield* savePortableSkill(
        roots,
        saveInput({ body: "Locked now.", expectedHash: first.contentHash, locked: true }),
      );
      assert.isTrue(updated.locked);

      const locked = yield* Effect.exit(
        savePortableSkill(roots, saveInput({ overwrite: true, body: "again" })),
      );
      assert.match(failureDetail(locked), /locked/);
    }),
  );

  it.effect("overwrites when asked", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const roots = yield* makeRoots();
      yield* savePortableSkill(roots, saveInput());
      const result = yield* savePortableSkill(
        roots,
        saveInput({ overwrite: true, body: "Second version." }),
      );
      assert.include(yield* fs.readFileString(result.path), "Second version.");
    }),
  );

  it.effect("rejects linked roots, skill directories and files even inside the repo", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      for (const level of [0, 1, 2]) {
        const roots = yield* makeRoots();
        const source = path.join(roots.repoRoot, "other");
        const name = saveInput().name;
        yield* writeSkill(source, name, "original");
        const parts = [name, "SKILL.md"].slice(0, level);
        const target = path.join(roots.teamDir, ...parts);
        yield* fs.makeDirectory(path.dirname(target), { recursive: true });
        yield* fs.symlink(path.join(source, ...parts), target);
        assert.deepEqual(yield* discoverPortableSkills(roots), []);
        assert.isTrue(
          Exit.isFailure(
            yield* Effect.exit(savePortableSkill(roots, saveInput({ overwrite: true }))),
          ),
        );
        assert.equal(yield* fs.readFileString(path.join(source, name, "SKILL.md")), "original");
      }
    }),
  );
  it.effect("serializes conflicting edits against the same hash", () =>
    Effect.gen(function* () {
      const roots = yield* makeRoots();
      const saved = yield* savePortableSkill(roots, saveInput());
      const results = yield* Effect.forEach(
        ["one", "two"],
        (body) =>
          Effect.exit(
            savePortableSkill(roots, saveInput({ body, expectedHash: saved.contentHash })),
          ),
        { concurrency: "unbounded" },
      );
      assert.equal(results.filter(Exit.isSuccess).length, 1);
    }),
  );
  it.effect("protects malformed, unterminated and dotted locks", () =>
    Effect.gen(function* () {
      const roots = yield* makeRoots();
      for (const contents of [
        "---\nx: [\n---\nbody",
        "---\nlocked: true\n",
        "---\nelbo.locked: true\n---\nbody",
      ]) {
        yield* writeSkill(roots.teamDir, saveInput().name, contents);
        assert.match(
          failureDetail(
            yield* Effect.exit(savePortableSkill(roots, saveInput({ overwrite: true }))),
          ),
          /locked/,
        );
      }
    }),
  );
});
it("matches names without case and rejects numeric names", () => {
  assert.isFalse(isSafeSkillName("123"));
  assert.isFalse(isSafeSkillName("1-2"));
  assert.deepEqual(
    mergePortableSkills(
      [skill("Review")],
      [skill("review", "team"), skill("review", "personal")],
    ).map((s) => s.name),
    ["Review", "team:review", "personal:review"],
  );
});
