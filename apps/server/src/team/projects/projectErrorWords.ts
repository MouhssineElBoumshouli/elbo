// team-layer: why a project could not be added or changed, in words a person can act on. Pure.
interface Failure {
  readonly _tag: string;
  readonly message: string;
  readonly cause?: unknown;
}

const tagOf = (value: unknown) =>
  typeof value === "object" && value !== null && "_tag" in value ? value._tag : undefined;

export function projectErrorWords(error: Failure): string {
  if (error._tag === "ProjectNotEmptyError" || error._tag === "ProjectInvalidError") {
    return error.message;
  }
  return tagOf(error.cause) === "WorkspaceRootNotDirectoryError"
    ? "That is a file, not a folder. Choose the folder it is in."
    : "The project could not be changed. Try again.";
}
