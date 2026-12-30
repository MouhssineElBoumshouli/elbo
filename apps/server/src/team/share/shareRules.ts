// team-layer: the rules of "Share" (a chat's finished work into the shared project), pure.
// shareGit.ts runs the Git steps.

const SECRET_NAMES = new Set([
  ".netrc",
  ".pypirc",
  "credentials.json",
  "service-account.json",
  "secrets.json",
  "id_rsa",
  "id_ecdsa",
  "id_ed25519",
]);
// `.pem`, `.key` and `.npmrc` are judged by what is in them (keysInFiles.ts): a certificate, a
// Keynote talk and plain npm settings are safe.
const SECRET_ENDINGS = [".p12", ".pfx", ".keystore", ".jks"];
const ENV_TEMPLATE = /\.(example|sample|template|dist)$/u;

/** New files that probably hold passwords or keys. A share reaches everyone, so it stops on them. */
export const secretFiles = (paths: ReadonlyArray<string>): ReadonlyArray<string> =>
  paths.filter((path) => {
    if (/(^|\/)node_modules\//u.test(path)) return false;
    const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();
    if (name === ".env" || name.startsWith(".env.")) return !ENV_TEMPLATE.test(name);
    return SECRET_NAMES.has(name) || SECRET_ENDINGS.some((ending) => name.endsWith(ending));
  });

export type PushAnswer =
  | { readonly _tag: "Pushed" }
  /** Someone else shared first: start again from the new version. */
  | { readonly _tag: "Moved" }
  /** The project only takes pull requests, or this person may not change it. */
  | { readonly _tag: "NotAllowed" }
  | { readonly _tag: "Failed"; readonly detail: string };

/** What a `git push` said (English: the caller sets `LC_ALL=C`). */
export const readPush = (result: {
  readonly exitCode: number;
  readonly stderr: string;
}): PushAnswer => {
  if (result.exitCode === 0) return { _tag: "Pushed" };
  const text = result.stderr;
  // Before "rejected": GitHub refuses a protected branch as "[remote rejected]".
  if (
    /protected branch|GH006|GH013|rule violations|permission to .* denied|error: 403/iu.test(text)
  ) {
    return { _tag: "NotAllowed" };
  }
  // The last three are what two pushes at the same instant get.
  if (
    /non-fast-forward|fetch first|cannot lock ref|stale info|failed to update ref|incorrect old value|reference already exists/iu.test(
      text,
    )
  ) {
    return { _tag: "Moved" };
  }
  // Git ends with "failed to push some refs", which says nothing; the reason is above it.
  const reasons = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !/^(hint:|error: failed to push some refs)/u.test(line));
  return { _tag: "Failed", detail: reasons.at(-1) ?? "Git could not send it. Try again." };
};
