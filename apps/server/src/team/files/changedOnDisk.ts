// @effect-diagnostics nodeBuiltinImport:off
import * as NodeCrypto from "node:crypto";

const UTF8_BOM = "\uFEFF";

function sha256(text: string): string {
  return NodeCrypto.createHash("sha256").update(text).digest("hex");
}

/**
 * Whether saving `contents` would erase a change the editor never saw. `onDisk` is null when the
 * file is gone. Readers never see the byte order mark, so it does not count as a change.
 */
export function changedOnDisk(
  onDisk: string | null,
  contents: string,
  expectedSha256: ReadonlyArray<string>,
): boolean {
  if (onDisk === null) return true;
  const text = onDisk.startsWith(UTF8_BOM) ? onDisk.slice(1) : onDisk;
  return text !== contents && !expectedSha256.includes(sha256(text));
}
