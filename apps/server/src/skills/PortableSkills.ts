/**
 * team-layer: the file side of portable SKILL.md skills. Team skills live in
 * `<repo>/.team/skills/<name>/SKILL.md`, personal ones in
 * `<home>/.elbo/skills/<name>/SKILL.md`. Saves never write anywhere else, so
 * provider folders (`.claude/`, `.gemini/`, `.agents/`) are never touched.
 */
import * as NodeOS from "node:os";

import {
  PortableSkillError,
  type PortableSkillSaveInput,
  type PortableSkillSaveResult,
  type PortableSkillScope,
} from "@t3tools/contracts/portableSkills";
import type { ServerProviderSkill } from "@t3tools/contracts/server";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Semaphore from "effect/Semaphore";
import * as Path from "effect/Path";

import {
  hashSkillContents,
  isSafeSkillName,
  parsePortableSkill,
  mergePortableSkills,
  PERSONAL_SKILLS_SEGMENTS,
  PORTABLE_SKILL_LIMITS,
  portableSkillFromFile,
  renderPortableSkill,
  saveInputRefusal,
  saveRefusal,
  SKILL_FILE_NAME,
  TEAM_SKILLS_SEGMENTS,
} from "./portableSkillsCore.ts";

export { skillLibrary } from "./portableSkillsCore.ts";

export interface PortableSkillRoots {
  /** The project's workspace root; null when there is no project. */
  readonly repoRoot: string | null;
  readonly homeDir: string;
}

const refuse = (detail: string) => Effect.fail(new PortableSkillError({ detail }));
const ioError = (cause: unknown) =>
  new PortableSkillError({ detail: "Could not access the skill: " + String(cause) });

const checkPath = Effect.fn("PortableSkills.checkPath")(function* (
  target: string,
  type: "Directory" | "File",
  create = false,
) {
  const fs = yield* FileSystem.FileSystem;
  if (create)
    yield* fs.makeDirectory(target).pipe(
      Effect.catchReason("PlatformError", "AlreadyExists", () => Effect.void),
      Effect.mapError(ioError),
    );
  const info = yield* fs.lstat(target).pipe(
    Effect.catchReason("PlatformError", "NotFound", () => Effect.succeed(null)),
    Effect.mapError(ioError),
  );
  if (!info && type === "File") return null;
  if (info?.type !== type || (yield* fs.realPath(target).pipe(Effect.mapError(ioError))) !== target)
    return yield* refuse("This path points outside its skills folder or has the wrong type.");
  return info;
});

const skillsRoot = Effect.fn("PortableSkills.root")(function* (
  owner: string,
  origin: PortableSkillScope,
  create = false,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const [parent, folder] = origin === "team" ? TEAM_SKILLS_SEGMENTS : PERSONAL_SKILLS_SEGMENTS;
  const base = path.join(yield* fs.realPath(owner).pipe(Effect.mapError(ioError)), parent);
  yield* checkPath(base, "Directory", create);
  const root = path.join(base, folder);
  yield* checkPath(root, "Directory", create);
  return root;
});

export interface PortableDocument {
  readonly skill: ServerProviderSkill;
  readonly body: string;
}

const discoverIn = Effect.fn("PortableSkills.discoverIn")(function* (
  owner: string,
  origin: PortableSkillScope,
  budget: { remaining: number },
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* skillsRoot(owner, origin).pipe(Effect.orElseSucceed(() => null));
  if (!root) return [];
  const entries = yield* fileSystem
    .readDirectory(root)
    .pipe(Effect.orElseSucceed((): ReadonlyArray<string> => []));
  const skills: PortableDocument[] = [];
  for (const entry of [...entries].sort().slice(0, PORTABLE_SKILL_LIMITS.skillsPerRoot)) {
    if (budget.remaining <= 0) break;
    if (!isSafeSkillName(entry)) continue;
    const dir = path.join(root, entry);
    const skillPath = path.join(dir, SKILL_FILE_NAME);
    const info = yield* checkPath(dir, "Directory").pipe(
      Effect.andThen(checkPath(skillPath, "File")),
      Effect.orElseSucceed(() => null),
    );
    const size = info ? Number(info.size) : null;
    if (size === null || size > PORTABLE_SKILL_LIMITS.fileBytes || size > budget.remaining) {
      continue;
    }
    budget.remaining -= size;
    const contents = yield* fileSystem
      .readFileString(skillPath)
      .pipe(Effect.orElseSucceed(() => null));
    if (contents === null) continue;
    const parsed = parsePortableSkill(contents);
    const skill = portableSkillFromFile({
      parsed,
      origin,
      directoryName: entry,
      path: skillPath,
      contents,
    });
    if (skill) skills.push({ skill, body: parsed.body });
  }
  return skills;
});

/** Team skills first, then personal ones: the order `mergePortableSkills` expects. */
export const discoverPortableDocuments = Effect.fn("PortableSkills.discover")(function* (
  roots: PortableSkillRoots,
) {
  const budget = { remaining: PORTABLE_SKILL_LIMITS.totalBytes };
  const team = roots.repoRoot === null ? [] : yield* discoverIn(roots.repoRoot, "team", budget);
  const personal = yield* discoverIn(roots.homeDir, "personal", budget);
  return [...team, ...personal];
});

export const discoverPortableSkills = (roots: PortableSkillRoots) =>
  discoverPortableDocuments(roots).pipe(Effect.map((docs) => docs.map((doc) => doc.skill)));

/** A provider's workspace scan with the portable skills for `cwd` merged into its skills. */
export const withPortableSkills = <
  S extends { readonly skills: ReadonlyArray<ServerProviderSkill> },
>(
  snapshot: S,
  cwd: string,
) =>
  discoverPortableSkills({ repoRoot: cwd, homeDir: NodeOS.homedir() }).pipe(
    Effect.map((portable) => ({
      ...snapshot,
      skills: mergePortableSkills(snapshot.skills, portable),
    })),
  );

const locks = new Map<string, { mutex: Semaphore.Semaphore; users: number }>();
export const savePortableSkill = Effect.fn("PortableSkills.save")(function* (
  roots: PortableSkillRoots,
  input: PortableSkillSaveInput,
) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const inputProblem = saveInputRefusal(input);
  if (inputProblem !== null) return yield* refuse(inputProblem);
  // The repo or home folder must exist; the skills folders under it are created on demand.
  const owner = input.scope === "team" ? roots.repoRoot : roots.homeDir;
  if (owner === null) return yield* refuse("Open a project to save a team skill.");
  const root = yield* skillsRoot(owner, input.scope, true);
  const skillDir = path.join(root, input.name);
  const skillPath = path.join(skillDir, SKILL_FILE_NAME);
  const save = Effect.gen(function* () {
    yield* checkPath(skillDir, "Directory", true);
    const info = yield* checkPath(skillPath, "File");
    const existing = info
      ? yield* fileSystem.readFileString(skillPath).pipe(Effect.mapError(ioError))
      : null;
    const refusal = saveRefusal(existing, input);
    if (refusal !== null) return yield* refuse(refusal);

    const locked = input.locked === true;
    const contents = renderPortableSkill({ ...input, locked });
    // Rename within one folder is atomic, so readers never see half a file.
    const tempPath = path.join(skillDir, `.${SKILL_FILE_NAME}.${SecureRandom.uuidV4Unsafe()}.tmp`);
    yield* fileSystem.writeFileString(tempPath, contents).pipe(
      Effect.andThen(fileSystem.rename(tempPath, skillPath)),
      Effect.catch((cause) =>
        fileSystem
          .remove(tempPath)
          .pipe(Effect.ignore, Effect.andThen(Effect.fail(ioError(cause)))),
      ),
    );
    return {
      path: skillPath,
      name: input.name,
      scope: input.scope,
      contentHash: hashSkillContents(contents),
      locked,
    } satisfies PortableSkillSaveResult;
  });
  return yield* Effect.acquireUseRelease(
    Effect.sync(() => {
      const lock = locks.get(skillPath) ?? { mutex: Semaphore.makeUnsafe(1), users: 0 };
      lock.users++;
      locks.set(skillPath, lock);
      return lock;
    }),
    (lock) => lock.mutex.withPermit(save),
    (lock) =>
      Effect.sync(() => {
        if (--lock.users === 0) locks.delete(skillPath);
      }),
  );
});
