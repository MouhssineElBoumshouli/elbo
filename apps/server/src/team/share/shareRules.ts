// team-layer: the rules of "Share" (a chat's finished work into the shared project), pure.
// shareGit.ts runs the Git steps.

const SECRET_NAMES = new Set([
  ".npmrc",
  ".netrc",
  ".pypirc",
  "credentials.json",
  "service-account.json",
  "id_rsa",
  "id_ecdsa",
  "id_ed25519",
]);
const SECRET_ENDINGS = [".pem", ".key", ".p12", ".pfx", ".keystore", ".jks"];
const ENV_TEMPLATE = /\.(example|sample|template|dist)$/u;

/** New files that probably hold passwords or keys. A share reaches everyone, so it stops on them. */
export const secretFiles = (paths: ReadonlyArray<string>): ReadonlyArray<string> =>
  paths.filter((path) => {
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
  if (/non-fast-forward|fetch first|cannot lock ref|stale info/iu.test(text)) {
    return { _tag: "Moved" };
  }
  return { _tag: "Failed", detail: text.trim().split("\n").at(-1)?.trim() || "git push failed." };
};
