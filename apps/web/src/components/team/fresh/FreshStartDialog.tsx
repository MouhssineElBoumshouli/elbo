// team-layer: "Fresh start": the note the AI goes on from, which the person can correct first.
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { TEAM_FRESH_NOTE_MAX_CHARS } from "@t3tools/contracts/teamFreshChat";
import { isAtomCommandInterrupted } from "@t3tools/client-runtime/state/runtime";
import { CircleAlertIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "../../ui/alert";
import { Button } from "../../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../ui/dialog";
import { Spinner } from "../../ui/spinner";
import { Textarea } from "../../ui/textarea";
import { failureText } from "../planning/planFailure";
import type { FreshDraft } from "./freshDrafts";

export function FreshStartDialog(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly draft: FreshDraft | null;
  readonly onDraft: (draft: FreshDraft) => void;
  /** The chat's latest run now; a note from an earlier one misses what was said since. */
  readonly runKey: string;
  /** The AI works in this chat, or something else has to happen there first. */
  readonly busy: boolean;
  /** Sends the note as the first message of a new session; resolves to an error, or null. */
  readonly onStart: (note: string) => Promise<string | null>;
  readonly onClose: () => void;
}) {
  const writeNote = useAtomCommand(teamPlanning.writeFreshNote, { reportFailure: false });
  const { draft, runKey } = props;
  const [writeError, setWriteError] = useState<string | null>(null);
  const [rewriting, setRewriting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const startSent = useRef(false);

  const write = (signal: AbortSignal) =>
    writeNote(
      { environmentId: props.environmentId, input: { threadId: props.threadId } },
      { signal },
    ).then((result) => {
      if (signal.aborted) return;
      setRewriting(false);
      if (result._tag === "Success") props.onDraft({ ...result.value, runKey });
      else if (!isAtomCommandInterrupted(result)) setWriteError(failureText(result));
    });
  const writeFirst = useEffectEvent((signal: AbortSignal) => {
    if (draft === null) void write(signal);
  });
  const closed = useRef<AbortController | null>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- holds the note writer's request while the window is open, and stops it on close
  useEffect(() => {
    const controller = new AbortController();
    closed.current = controller;
    writeFirst(controller.signal);
    return () => controller.abort();
  }, []);

  const writeAgain = () => {
    if (closed.current === null) return;
    setRewriting(true);
    setWriteError(null);
    void write(closed.current.signal);
  };

  const start = async () => {
    // State is too late for a fast double click.
    if (startSent.current || draft === null) return;
    startSent.current = true;
    setStarting(true);
    setStartError(null);
    const error = await props.onStart(draft.note);
    startSent.current = false;
    setStarting(false);
    if (error === null) props.onClose();
    else setStartError(error);
  };
  const writing = rewriting || (draft === null && writeError === null);
  const outdated = draft !== null && draft.runKey !== runKey && !starting;

  return (
    <Dialog open onOpenChange={(open) => !open && !starting && props.onClose()}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Fresh start</DialogTitle>
          <DialogDescription>
            The AI goes on from this note instead of reading the whole chat again. Your files and
            your earlier messages stay here.
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {writing ? (
            <p role="status" className="flex items-center gap-3 py-6 text-sm">
              <Spinner className="size-4" />
              Writing the note. This can take up to a minute…
            </p>
          ) : draft === null ? (
            <Alert variant="warning">
              <CircleAlertIcon />
              <AlertTitle>The note was not written</AlertTitle>
              <AlertDescription>{writeError}</AlertDescription>
              <AlertAction>
                <Button size="xs" variant="outline" onClick={writeAgain}>
                  Try again
                </Button>
              </AlertAction>
            </Alert>
          ) : (
            <div className="flex flex-col gap-3">
              {props.busy && !starting ? (
                <Alert variant="warning">
                  <CircleAlertIcon />
                  <AlertTitle>This chat is busy</AlertTitle>
                  <AlertDescription>
                    You can continue from the note when the AI has finished.
                  </AlertDescription>
                </Alert>
              ) : outdated ? (
                <Alert variant="warning">
                  <CircleAlertIcon />
                  <AlertTitle>The chat went on after this note was written</AlertTitle>
                  <AlertDescription>
                    Add what is new yourself, or have the note written again. That replaces your
                    changes.
                  </AlertDescription>
                  <AlertAction>
                    <Button size="xs" variant="outline" onClick={writeAgain}>
                      Write it again
                    </Button>
                  </AlertAction>
                </Alert>
              ) : null}
              {writeError === null ? null : (
                <p role="alert" className="text-sm text-destructive">
                  The note was not written again. {writeError}
                </p>
              )}
              {draft.quoted ? (
                <Alert variant="warning">
                  <CircleAlertIcon />
                  <AlertTitle>No AI could write the note</AlertTitle>
                  <AlertDescription>
                    This only quotes your last messages. Add what is missing, or cancel and go on as
                    before.
                  </AlertDescription>
                </Alert>
              ) : null}
              <label htmlFor="fresh-start-note" className="text-sm">
                Is anything wrong or missing? Change it here.
              </label>
              <Textarea
                id="fresh-start-note"
                value={draft.note}
                maxLength={TEAM_FRESH_NOTE_MAX_CHARS}
                rows={14}
                disabled={starting}
                onChange={(event) => props.onDraft({ ...draft, note: event.target.value })}
              />
              {startError === null ? null : (
                <p role="alert" className="text-sm text-destructive">
                  The fresh start did not work. {startError}
                </p>
              )}
            </div>
          )}
        </DialogPanel>
        <DialogFooter>
          <Button variant="outline" disabled={starting} onClick={props.onClose}>
            Cancel
          </Button>
          <Button
            disabled={
              writing || props.busy || starting || draft === null || draft.note.trim() === ""
            }
            onClick={() => void start()}
          >
            {starting ? "Starting…" : "Continue from this note"}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
