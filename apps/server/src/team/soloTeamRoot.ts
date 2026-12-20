import type { TeamPathApi } from "../mcp/toolkits/team/paths.ts";

/**
 * The folder a solo chat's claims and notes are relative to: the chat's own folder, so chats in
 * different worktrees of one project name a file the same way.
 *
 * "No project" chats share one project, but each has an unrelated folder inside it. Relative to
 * their own folders, two chats' `index.html` would look like the same file.
 */
export const soloTeamRoot = (
  input: {
    readonly workingFolder: string;
    readonly projectRoot: string;
    readonly scratchRoot: string;
  },
  path: TeamPathApi,
): string =>
  path.relative(input.scratchRoot, input.projectRoot) === ""
    ? input.projectRoot
    : input.workingFolder;
