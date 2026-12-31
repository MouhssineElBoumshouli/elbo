// team-layer: which files "Undo this message" may put back in a folder that other chats share.
// Putting the whole folder back would take other chats' work with it, so only this chat's files go
// back, and only while nobody changed them since. All paths are relative to the chat's folder.

/** Who edited files in the folder while the undone messages ran. */
export interface FolderActivity {
  /** Files this chat and its helpers said they edited. */
  readonly mine: ReadonlyArray<string>;
  /** Files other chats said they edited. */
  readonly others: ReadonlyArray<string>;
  /** Another chat worked in the folder: a file nobody named could be either's. */
  readonly othersWorked: boolean;
}

export interface OwnFiles {
  readonly undo: ReadonlyArray<string>;
  /** Changed meanwhile, but not surely by this chat alone. */
  readonly left: ReadonlyArray<string>;
}

export function pickOwnFiles(input: {
  readonly changed: ReadonlyArray<string>;
  /** After a pull or a branch switch: the changes that did not come from there. Null: all. */
  readonly authored: ReadonlySet<string> | null;
  /** Changed between the undone messages, by the person or another program. */
  readonly inGaps: ReadonlySet<string>;
  readonly activity: FolderActivity;
  /** Two spellings of one name are one file, as on Windows and most Macs. */
  readonly ignoreCase: boolean;
}): OwnFiles {
  const key = (file: string) => (input.ignoreCase ? file.toLowerCase() : file);
  const mine = new Set(input.activity.mine.map(key));
  const others = new Set(input.activity.others.map(key));
  const inGaps = new Set([...input.inGaps].map(key));
  const undo: string[] = [];
  const left: string[] = [];
  const spellings = new Map<string, number>();
  for (const file of input.changed) {
    spellings.set(key(file), (spellings.get(key(file)) ?? 0) + 1);
  }
  for (const file of input.changed) {
    if (input.authored !== null && !input.authored.has(file)) continue;
    const shared = others.has(key(file));
    // Some AIs never say which files they edited: then this one could be the chat's as well.
    if (shared && mine.size > 0 && !mine.has(key(file))) continue;
    // Only the capitals of the name changed: both names are one file on disk, so removing the new
    // name would remove the file itself.
    const renamedOnly = (spellings.get(key(file)) ?? 0) > 1;
    if (
      shared ||
      renamedOnly ||
      inGaps.has(key(file)) ||
      (input.activity.othersWorked && !mine.has(key(file)))
    ) {
      left.push(file);
    } else undo.push(file);
  }
  return { undo, left };
}
