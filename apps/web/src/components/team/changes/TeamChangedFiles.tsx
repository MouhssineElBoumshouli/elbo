// team-layer: what "Changes" opens in simple mode: the files this chat changed, by name, each one
// click from being looked at. The line-by-line view stays one row below.
import {
  branchChangesStatusRevision,
  revisionedQuery,
} from "@t3tools/client-runtime/state/revisionedQuery";
import { projectPanelPath } from "@t3tools/client-runtime/project-entry-path";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { ListIcon, SlidersHorizontalIcon } from "lucide-react";

import { isBrowserPreviewFile } from "~/browser/openFileInPreview";
import { useTheme } from "~/hooks/useTheme";
import { useRightPanelStore } from "~/rightPanelStore";
import { useEnvironmentQuery } from "~/state/query";
import { reviewEnvironment } from "~/state/review";
import { vcsEnvironment } from "~/state/vcs";

import { PierreEntryIcon } from "../../chat/PierreEntryIcon";
import { ThreadDetailsControl } from "../../chat/ThreadDetailsControl";
import { THREAD_DETAILS_PANEL_ICON_CLASS } from "../../chat/threadDetailsPanelStyles";
import { type ChangedFile, changedFiles } from "./changedFiles.logic";
import { useOpenPage } from "./useOpenPage";

const SHOWN = 8;
const WHAT: Record<ChangedFile["what"], string> = {
  new: "New",
  edited: "Edited",
  deleted: "Deleted",
};

function FileRow(props: {
  readonly file: ChangedFile;
  readonly theme: "light" | "dark";
  readonly onOpen: (() => void) | null;
  readonly opensPage: boolean;
}) {
  const { file, onOpen } = props;
  return (
    <li>
      <ThreadDetailsControl
        type="button"
        variant="ghost"
        size="sm"
        part="row"
        disabled={onOpen === null}
        onClick={onOpen ?? undefined}
        aria-label={`${onOpen ? "Open " : ""}${file.path}, ${WHAT[file.what].toLowerCase()}`}
      >
        <PierreEntryIcon
          pathValue={file.path}
          kind="file"
          theme={props.theme}
          className="size-4 shrink-0"
        />
        <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
          <span className={file.what === "deleted" ? "truncate line-through" : "truncate"}>
            {file.name}
          </span>
          {file.folder ? (
            <span className="min-w-0 truncate text-xs font-normal text-muted-foreground">
              {file.folder}
            </span>
          ) : null}
        </span>
        <span
          className={
            props.opensPage
              ? "shrink-0 text-xs font-medium text-primary"
              : "shrink-0 text-xs font-normal text-muted-foreground"
          }
        >
          {props.opensPage ? "Open page" : WHAT[file.what]}
        </span>
      </ThreadDetailsControl>
    </li>
  );
}

export function TeamChangedFiles(props: {
  readonly threadRef: ScopedThreadRef;
  readonly cwd: string;
  readonly workspaceMutationId: string | null;
  readonly onOpenChanges: (() => void) | undefined;
}) {
  const { threadRef, cwd } = props;
  const { environmentId } = threadRef;
  const { resolvedTheme } = useTheme();
  const browser = useOpenPage(threadRef, cwd);
  const status = useEnvironmentQuery(
    vcsEnvironment.status({ environmentId, input: { cwd, omitWorkingTreeFiles: false } }),
  );
  const revision = branchChangesStatusRevision(status.data) ?? null;
  const compared = useEnvironmentQuery(
    revision === null
      ? null
      : revisionedQuery(
          reviewEnvironment.diffPreview({
            environmentId,
            input: { cwd, metadataOnly: true, sourceKind: "branch-range" },
          }),
          props.workspaceMutationId,
          { detail: revision },
        ),
  );
  const files = changedFiles({
    compared: compared.data?.sources.find((source) => source.kind === "branch-range")?.files,
    status: status.data,
    cwd,
  });

  if (files.length === 0) {
    const loading = status.data === null && status.error === null;
    return (
      <p className="px-2.5 py-2 text-sm text-muted-foreground" role="status">
        {loading ? "Looking for changes…" : (status.error ?? "Nothing has changed yet.")}
      </p>
    );
  }
  return (
    <section aria-label="Changed files" className="flex flex-col">
      <h2 className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">
        {files.length === 1 ? "1 file changed" : `${files.length} files changed`}
      </h2>
      <ul className="flex list-none flex-col">
        {files.slice(0, SHOWN).map((file) => {
          const { openPath } = file;
          const opensPage = openPath !== null && browser !== null && isBrowserPreviewFile(openPath);
          return (
            <FileRow
              key={file.path}
              file={file}
              theme={resolvedTheme}
              opensPage={opensPage}
              onOpen={
                openPath === null
                  ? null
                  : () =>
                      opensPage
                        ? void browser?.openPage(openPath)
                        : useRightPanelStore
                            .getState()
                            .openFile(threadRef, projectPanelPath(openPath))
              }
            />
          );
        })}
      </ul>
      {props.onOpenChanges ? (
        <ThreadDetailsControl
          type="button"
          variant="ghost"
          size="sm"
          part="row"
          onClick={props.onOpenChanges}
        >
          <ListIcon aria-hidden className={THREAD_DETAILS_PANEL_ICON_CLASS} />
          {files.length > SHOWN
            ? `See all ${files.length} files, line by line`
            : "See what changed, line by line"}
        </ThreadDetailsControl>
      ) : null}
    </section>
  );
}

/** The machine, branch and tools rows, one click away. */
export function TeamTechnicalToggle(props: {
  readonly open: boolean;
  readonly onChange: (open: boolean) => void;
}) {
  return (
    <div className="p-1.5">
      <ThreadDetailsControl
        size="sm"
        variant="ghost"
        part="row"
        tone="muted"
        aria-expanded={props.open}
        onClick={() => props.onChange(!props.open)}
      >
        <SlidersHorizontalIcon aria-hidden className={THREAD_DETAILS_PANEL_ICON_CLASS} />
        {props.open ? "Hide technical details" : "Technical details"}
      </ThreadDetailsControl>
    </div>
  );
}
