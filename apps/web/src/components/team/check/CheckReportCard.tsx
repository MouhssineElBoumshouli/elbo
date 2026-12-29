/**
 * team-layer: what the agent saw when it used its own work like the person would
 * (`check_report`). Pictures come from Elbo's browser, never from the agent.
 */
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import type { CheckItem, CheckReport, CheckResult } from "@t3tools/shared/checkReport";
import { useGT } from "gt-react";
import { CheckIcon, CircleDashedIcon, CircleHelpIcon, XIcon } from "lucide-react";

import { ChatMarkdownAssetImage } from "~/components/chat/ChatMarkdownMedia";
import type { ExpandedImagePreview } from "~/components/chat/ExpandedImagePreview";
import { cn } from "~/lib/utils";

const LOOK = {
  works: { Icon: CheckIcon, color: "text-success-foreground" },
  broken: { Icon: XIcon, color: "text-destructive-foreground" },
  not_checked: { Icon: CircleDashedIcon, color: "text-muted-foreground" },
} as const satisfies Record<CheckResult, unknown>;

/** Broken by the agent's word alone: it read the code, or misread it. */
const UNPROVEN = { Icon: CircleHelpIcon, color: "text-warning-foreground" };
const isUnproven = ({ result, picture }: CheckItem) => result === "broken" && picture === undefined;

export function CheckReportCard(props: {
  readonly report: CheckReport;
  readonly threadRef: ScopedThreadRef | null;
  readonly onImageExpand: (preview: ExpandedImagePreview) => void;
}) {
  const gt = useGT();
  const words: Record<CheckResult, string> = {
    works: gt`Works`,
    broken: gt`Broken`,
    not_checked: gt`Not checked`,
  };
  return (
    <section
      aria-label={gt`What was checked`}
      data-check-report
      className="rounded-lg bg-secondary text-sm dark:bg-input/20"
    >
      <h3 className="px-3 pt-2.5 pb-1 font-medium text-foreground">{gt`Tried it like you would`}</h3>
      <ul className="divide-y divide-border/60">
        {props.report.items.map((item) => (
          <CheckRow
            key={item.what}
            item={item}
            word={isUnproven(item) ? gt`Maybe broken` : words[item.result]}
            threadRef={props.threadRef}
            onImageExpand={props.onImageExpand}
          />
        ))}
      </ul>
    </section>
  );
}

function CheckRow(props: {
  readonly item: CheckItem;
  readonly word: string;
  readonly threadRef: ScopedThreadRef | null;
  readonly onImageExpand: (preview: ExpandedImagePreview) => void;
}) {
  const { item, threadRef } = props;
  const { Icon, color } = isUnproven(item) ? UNPROVEN : LOOK[item.result];
  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", color)} />
      <div className="min-w-0 flex-1">
        <p className="text-foreground">
          {item.what} <span className={cn("ms-1 font-medium", color)}>{props.word}</span>
        </p>
        {item.note === undefined ? null : (
          <p className="mt-0.5 text-muted-foreground">{item.note}</p>
        )}
      </div>
      {item.picture === undefined || threadRef === null ? null : (
        <div className="w-32 shrink-0">
          <ChatMarkdownAssetImage
            environmentId={threadRef.environmentId}
            resource={{ _tag: "media-file", threadId: threadRef.threadId, path: item.picture }}
            alt={item.what}
            maxHeightRem={6}
            onImageExpand={props.onImageExpand}
          />
        </div>
      )}
    </li>
  );
}
