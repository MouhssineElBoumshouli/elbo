// team-layer: the chat's card for an AI that is not installed, signed out or not allowed to run:
// plain words, "Fix it" to the right row of Check my setup, and the raw error only under Details.
import { WrenchIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { ComposerBannerStackItem } from "../../chat/ComposerBannerStack";
import { InlineButton } from "../../ui/button";
import { type SetupProblemKind, setupProblemWords } from "./setupProblem.logic";

export function setupProblemItem(input: {
  readonly runId: string;
  readonly kind: SetupProblemKind;
  readonly driver: string;
  readonly details: string | null;
  readonly onFix: () => void;
  readonly buttons: ReactNode;
}): ComposerBannerStackItem {
  const words = setupProblemWords(input.kind, input.driver);
  return {
    id: `setup-card:${input.runId}`,
    variant: "warning",
    group: "environment",
    icon: <WrenchIcon />,
    title: words.title,
    children: (
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">{words.description}</p>
        {input.details ? (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">Details</summary>
            <p className="mt-1 whitespace-pre-wrap break-words font-mono">{input.details}</p>
          </details>
        ) : null}
      </div>
    ),
    actions: (
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
        <InlineButton touchTarget="padded" onClick={input.onFix}>
          Fix it
        </InlineButton>
        {input.buttons}
      </span>
    ),
  };
}
