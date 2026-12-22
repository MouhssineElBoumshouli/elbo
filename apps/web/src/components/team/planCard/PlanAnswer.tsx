// team-layer: the answer to a plan the AI proposed; upstream's card shows the plan with no way to
// say yes.
import { useState } from "react";

import { requestWorkspaceFocus } from "~/lib/workspaceFocus";

import { Button } from "../../ui/button";
import { toastManager } from "../../ui/toast";

const ACCEPT_PLAN_TEXT = "Yes, go ahead with this plan.";

export function PlanAnswer(props: {
  readonly onSend: (text: string) => Promise<void>;
  readonly onChangeIt?: () => void;
}) {
  const [sending, setSending] = useState(false);
  const accept = async () => {
    setSending(true);
    try {
      await props.onSend(ACCEPT_PLAN_TEXT);
    } catch (error) {
      toastManager.add({
        type: "error",
        title: "The answer was not sent",
        description: error instanceof Error ? error.message : "Try again.",
      });
    }
    setSending(false);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      <Button size="sm" disabled={sending} onClick={() => void accept()}>
        Go ahead
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={sending}
        onClick={props.onChangeIt ?? (() => requestWorkspaceFocus({ area: "composer" }))}
      >
        Change it
      </Button>
      <span className="text-muted-foreground text-xs">
        To change it, write what should be different.
      </span>
    </div>
  );
}
