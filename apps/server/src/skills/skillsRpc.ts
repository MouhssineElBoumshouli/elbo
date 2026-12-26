// team-layer: the `skills.list` and `skills.save` transport handlers. They only resolve
// the project's folder and the home folder; the rules live in PortableSkills.ts.
import * as NodeOS from "node:os";

import type { ProjectId } from "@t3tools/contracts/baseSchemas";
import {
  PortableSkillError,
  type PortableSkillListInput,
  type PortableSkillSaveInput,
} from "@t3tools/contracts/portableSkills";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import { ProjectService } from "../project/ProjectService.ts";
import { ProviderRegistry } from "../provider/ProviderRegistry.ts";
import { discoverPortableSkills, savePortableSkill, skillLibrary } from "./PortableSkills.ts";

export const makeSkillsRpcHandlers = Effect.fn("SkillsRpc.make")(function* () {
  const projectService = yield* ProjectService;
  const providerRegistry = yield* ProviderRegistry;
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;

  const repoRootOf = Effect.fn("SkillsRpc.repoRootOf")(function* (
    projectId: ProjectId | undefined,
  ) {
    if (projectId === undefined) return null;
    const project = yield* projectService
      .getById(projectId)
      .pipe(Effect.option, Effect.map(Option.flatten));
    if (Option.isNone(project)) {
      return yield* new PortableSkillError({ detail: "Project not found." });
    }
    return project.value.workspaceRoot;
  });

  const list = Effect.fn("SkillsRpc.list")(function* (input: PortableSkillListInput) {
    const repoRoot = yield* repoRootOf(input.projectId);
    const portable = yield* discoverPortableSkills({ repoRoot, homeDir: NodeOS.homedir() });
    const providers = yield* providerRegistry.getProviders;
    return { skills: skillLibrary(providers, repoRoot, portable) };
  });

  const save = Effect.fn("SkillsRpc.save")(function* (input: PortableSkillSaveInput) {
    const repoRoot = yield* repoRootOf(input.projectId);
    const saved = yield* savePortableSkill({ repoRoot, homeDir: NodeOS.homedir() }, input);
    const providers = yield* providerRegistry.getProviders;
    const scans = providers.flatMap((provider) => {
      if (!provider.enabled) return [];
      const roots = new Set(
        input.scope === "personal"
          ? provider.workspaceSnapshots?.map((snapshot) => snapshot.cwd)
          : [],
      );
      if (repoRoot !== null) roots.add(repoRoot);
      return [...roots].map((cwd) => ({
        cwd,
        instanceId: provider.instanceId,
        skillsChanged: true,
      }));
    });
    yield* Effect.forEach(scans, (scan) => providerRegistry.refreshWorkspaceSnapshot(scan), {
      concurrency: 4,
      discard: true,
    });
    return saved;
  });

  const provide = <A, E>(effect: Effect.Effect<A, E, FileSystem.FileSystem | Path.Path>) =>
    effect.pipe(
      Effect.provideService(FileSystem.FileSystem, fileSystem),
      Effect.provideService(Path.Path, path),
    );

  return {
    list: (input: PortableSkillListInput) => provide(list(input)),
    save: (input: PortableSkillSaveInput) => provide(save(input)),
  };
});
