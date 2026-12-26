// team-layer: which chat coordinates each project on this computer (PROJECTS_PLAN.md slice 2), as
// stored in `<stateDir>/team/coordinators.json`. Pure; TeamCoordinators.ts reads and writes it.
import { ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

export type Coordinators = ReadonlyMap<ProjectId, ThreadId>;

const CoordinatorsFile = Schema.fromJsonString(
  Schema.Struct({ version: Schema.Literal(1), coordinators: Schema.Record(ProjectId, ThreadId) }),
);
const decodeFile = Schema.decodeUnknownOption(CoordinatorsFile);
const encodeFile = Schema.encodeSync(CoordinatorsFile);

/** A missing or unreadable file means no coordinators: the page offers to start one again. */
export function decodeCoordinators(text: string | null): Coordinators {
  const file = text === null ? Option.none() : decodeFile(text);
  return Option.match(file, {
    onNone: () => new Map(),
    onSome: ({ coordinators }) =>
      new Map(
        Object.entries(coordinators).map(([projectId, threadId]) => [
          ProjectId.make(projectId),
          threadId,
        ]),
      ),
  });
}

export const encodeCoordinators = (coordinators: Coordinators): string =>
  encodeFile({ version: 1, coordinators: Object.fromEntries(coordinators) });

/** One coordinator per project: a new one replaces the earlier one. */
export const withCoordinator = (
  coordinators: Coordinators,
  projectId: ProjectId,
  threadId: ThreadId,
): Coordinators => new Map([...coordinators, [projectId, threadId]]);

export const isCoordinator = (coordinators: Coordinators, threadId: ThreadId) =>
  [...coordinators.values()].includes(threadId);
