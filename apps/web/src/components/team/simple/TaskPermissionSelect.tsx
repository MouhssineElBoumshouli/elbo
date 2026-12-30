// team-layer: what a scheduled task may do. Upstream always runs it with full access and says so nowhere.
import { managedRuntimeModeDenial } from "@t3tools/client-runtime/contract-labels";
import type { ManagedPolicySummary } from "@t3tools/contracts/managedPolicy";
import type { RuntimeMode } from "@t3tools/contracts/providerPolicy";
import { useMessages } from "gt-react";

import { runtimeModeConfig, runtimeModeOptions } from "../../chat/runtimeModeConfig";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../../ui/select";
import { teamAccessWords } from "./TeamPermissionList";

export function TaskPermissionSelect(props: {
  readonly id: string;
  readonly value: RuntimeMode;
  readonly disabled?: boolean;
  readonly policy: ManagedPolicySummary | undefined;
  readonly onChange: (mode: RuntimeMode) => void;
}) {
  const messages = useMessages();
  return (
    <div className="space-y-1.5">
      <Select
        value={props.value}
        disabled={props.disabled === true}
        onValueChange={(mode) => {
          if (mode) props.onChange(mode);
        }}
      >
        <SelectTrigger size="sm" id={props.id}>
          <SelectValue>{teamAccessWords(props.value).label}</SelectValue>
        </SelectTrigger>
        <SelectPopup alignItemWithTrigger={false}>
          {runtimeModeOptions.map((mode) => {
            const Icon = runtimeModeConfig[mode].icon;
            const denied = managedRuntimeModeDenial(props.policy, mode, messages);
            const words = teamAccessWords(mode);
            return (
              <SelectItem
                key={mode}
                value={mode}
                disabled={denied !== undefined}
                className="min-w-72"
              >
                <div className="grid gap-0.5">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Icon aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                    {words.label}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {denied ?? words.description}
                  </span>
                </div>
              </SelectItem>
            );
          })}
        </SelectPopup>
      </Select>
      {props.value === "full-access" ? null : (
        <p className="text-xs text-muted-foreground">
          When it asks, the task waits until you answer in its chat.
        </p>
      )}
    </div>
  );
}
