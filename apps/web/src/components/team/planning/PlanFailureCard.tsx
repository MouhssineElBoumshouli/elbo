// team-layer: a planning step that failed: what happened in plain words, one way forward, and the
// raw message folded away for whoever helps.
import { CircleAlertIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "../../ui/alert";
import { Button } from "../../ui/button";

export function PlanFailureCard(props: {
  readonly title: string;
  readonly description: string;
  readonly details?: string | undefined;
  readonly busy?: boolean;
  readonly onRetry: () => void;
}) {
  return (
    <Alert variant="warning" controlAlignment="first-line">
      <CircleAlertIcon />
      <AlertTitle>{props.title}</AlertTitle>
      <AlertDescription>
        <p>{props.description}</p>
        {props.details ? (
          <details className="text-xs">
            <summary className="w-fit cursor-pointer">Details</summary>
            <p className="mt-1 break-words font-mono">{props.details}</p>
          </details>
        ) : null}
        <div>
          <Button size="sm" disabled={props.busy ?? false} onClick={props.onRetry}>
            Try again
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
