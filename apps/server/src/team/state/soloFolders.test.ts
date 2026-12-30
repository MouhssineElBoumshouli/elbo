// oxlint-disable effecttsgo/node-builtin-import -- real folders, moved like a person moves them.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { moveSoloTeam, soloTeamIdOf } from "./SoloTeam.ts";

const setUp = Effect.gen(function* () {
  const root = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "solo-folders-"));
  yield* Effect.addFinalizer(() =>
    Effect.sync(() => NodeFS.rmSync(root, { recursive: true, force: true })),
  );
  const stateDirectory = NodePath.join(root, "state");
  const at = (name: string) => NodePath.join(root, name);
  NodeFS.mkdirSync(at("shop"));
  const idOf = (name: string) => soloTeamIdOf(at(name), stateDirectory);
  const id = yield* idOf("shop");
  NodeFS.mkdirSync(NodePath.join(stateDirectory, `${id}.git`), { recursive: true });
  const move = (from: string, to: string) => {
    NodeFS.renameSync(at(from), at(to));
    return moveSoloTeam({ from: at(from), to: at(to), stateDirectory });
  };
  return { at, id, idOf, move, stateDirectory };
});

it.effect("a project keeps its tasks and notes through every folder it is moved to", () =>
  Effect.gen(function* () {
    const { id, idOf, move } = yield* setUp;
    yield* move("shop", "Boutique été");
    assert.equal(yield* idOf("Boutique été"), id);
    yield* move("Boutique été", "shop3");
    assert.equal(yield* idOf("shop3"), id);
    yield* move("shop3", "shop");
    assert.equal(yield* idOf("shop"), id);
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);

it.effect("a new project in the folder left behind starts without the old one's tasks", () =>
  Effect.gen(function* () {
    const { at, id, idOf, move } = yield* setUp;
    yield* move("shop", "moved");
    NodeFS.mkdirSync(at("shop"));
    assert.notEqual(yield* idOf("shop"), id);
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);

it.effect("a project without tasks takes what the new folder has", () =>
  Effect.gen(function* () {
    const { at, id, idOf, stateDirectory } = yield* setUp;
    NodeFS.mkdirSync(at("empty"));
    yield* moveSoloTeam({ from: at("empty"), to: at("shop"), stateDirectory });
    assert.equal(yield* idOf("shop"), id);
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
);
