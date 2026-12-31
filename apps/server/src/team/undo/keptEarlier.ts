// team-layer: undoing far back in a chat's own copy. Its folders go back whole, but what an earlier
// undo was told to keep stays. This is the reasoning; keepFiles.ts asks Git.

/** From the end of one message (`ended`) until another was sent; null: until now. */
export interface Stretch {
  readonly ended: number;
  readonly sent: number | null;
}

/**
 * The stretches of a folder's history that hold what an earlier undo kept. `base` is the point the
 * folder goes back to, `undone` the messages undone now, `earlier` the ones undone before.
 */
export function keptStretches(
  base: number,
  undone: ReadonlyArray<number>,
  earlier: ReadonlyArray<number>,
): ReadonlyArray<Stretch> {
  const messages = undone.toSorted((a, b) => a - b);
  return [base, ...messages].flatMap((ended, index) => {
    const sent = messages[index] ?? null;
    return earlier.some((message) => message > ended && (sent === null || message < sent))
      ? [{ ended, sent }]
      : [];
  });
}

/** The mode of a path that is not there. */
export const GONE = "000000";
const NO_ID = "0".repeat(40);

/** One path that differs between the point to go back to and the folder now. */
export interface Change {
  readonly path: string;
  /** How it is to be, as Git writes it; `GONE` when it is not. */
  readonly mode: string;
  readonly id: string;
}

/** Reads what `git diff-tree -r -z --raw` says of the second of its two versions. */
export function parseChanges(output: string): ReadonlyArray<Change> {
  const fields = output.split("\0");
  const changes: Change[] = [];
  for (let index = 0; index + 1 < fields.length; index += 2) {
    const [, mode = "", , id = ""] = fields[index]!.split(" ");
    changes.push({ path: fields[index + 1]!, mode, id });
  }
  return changes;
}

type Left = ReadonlyMap<string, Change>;

/** Whether a path cannot stand next to these: another spelling of one, its folder, or inside it. */
function clashesWith(names: Iterable<string>, key: (path: string) => string) {
  const foldersOf = (path: string) => {
    const parts = key(path).split("/");
    return parts.slice(1).map((_, index) => parts.slice(0, index + 1).join("/"));
  };
  const all = [...new Set(names)];
  const spellings = Map.groupBy(all, key);
  const folders = new Set(all.flatMap(foldersOf));
  return (path: string) =>
    spellings.get(key(path))?.some((name) => name !== path) === true ||
    folders.has(key(path)) ||
    foldersOf(path).some((folder) => spellings.has(folder));
}

/**
 * Which paths do not go back but `stay`, and which of those an undone message changed as well:
 * those keep that message's work too, so the person is told. A kept file that an undone message
 * deleted comes back, unless something else ever stood there: that could cost the other one.
 * `inTarget` names every file of the point to go back to; null: not known, so none comes back.
 * `kept` and `undone` say how those messages left each path they changed. `kept` null: what was
 * kept is not known, so everything stays. `undone` null: any path could be an undone message's.
 */
export function pickKept(input: {
  readonly changes: ReadonlyArray<Change>;
  readonly inTarget: ReadonlyArray<string> | null;
  readonly kept: Left | null;
  readonly undone: Left | null;
  /** Two spellings of one name are one file. */
  readonly ignoreCase: boolean;
}): { readonly stay: ReadonlyArray<Change>; readonly mixed: ReadonlyArray<string> } {
  const { changes, ignoreCase, inTarget } = input;
  if (input.kept === null) return { stay: changes, mixed: changes.map(({ path }) => path) };
  const key = (path: string) => (ignoreCase ? path.toLowerCase() : path);
  const kept = new Set([...input.kept.keys()].map(key));
  const undone = input.undone && new Set([...input.undone.keys()].map(key));
  const isThere = ({ mode }: Change) => mode !== GONE;
  const ofKept = changes.filter(({ path }) => kept.has(key(path)));
  const sharedPlace = clashesWith(
    [
      ...ofKept.filter(isThere).map(({ path }) => path),
      ...input.kept.keys(),
      ...(input.undone?.keys() ?? []),
    ],
    key,
  );
  // By key: another spelling of a kept file is that same file, and the kept version of it wins.
  const placeInTarget = clashesWith((inTarget ?? []).map(key), key);
  const back = [...input.kept.values()].filter(
    (file) =>
      inTarget !== null &&
      isThere(file) &&
      input.undone?.get(file.path)?.mode === GONE &&
      !sharedPlace(file.path) &&
      !placeInTarget(key(file.path)),
  );
  const comesBack = new Set(back.map(({ path }) => key(path)));
  const asNow = ofKept.filter(({ path }) => !comesBack.has(key(path)));
  const mixed = asNow.filter(({ path }) => undone === null || undone.has(key(path)));
  const stay = [...asNow, ...back];
  // What stood in the place of a file that stays cannot come back next to it.
  const inTheWay = clashesWith(
    stay.filter(isThere).map(({ path }) => path),
    key,
  );
  const named = new Set(stay.map(({ path }) => path));
  const makesRoom = (inTarget ?? changes.filter((file) => !isThere(file)).map(({ path }) => path))
    .filter((path) => !named.has(path) && inTheWay(path))
    .map((path) => ({ path, mode: GONE, id: NO_ID }));
  return { stay: [...stay, ...makesRoom], mixed: mixed.map(({ path }) => path) };
}
