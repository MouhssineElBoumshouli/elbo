// team-layer: anonymous problem reports, opt-in (team/FINISH_LINE.md). Asked once on the welcome
// screen with two equal answers; the same switch is in Settings → Privacy. Nothing is sent before
// the answer (packages/shared/src/problemReports.ts).
import type { EnvironmentId } from "@t3tools/contracts";
import type { ComponentProps } from "react";

import { useEnvironmentSettings, useUpdateEnvironmentSettings } from "../../hooks/useSettings";
import { SettingsRow } from "../settings/settingsLayout";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";

/** Exactly what a report holds, in the words the person reads. */
const WHAT_IS_SENT = [
  "A random id for this install, the app version and channel, and the Windows version.",
  "Which setup step failed and what kind of error it was.",
  "Which AIs are installed and signed in (yes or no).",
  "Whether your first chat worked.",
  "Crash reports, with every file path removed.",
];
const NEVER_SENT =
  "Never sent: your messages, code, file or folder names, emails, account, repo or team names.";

function WhatIsSent() {
  return (
    <div className="text-xs text-muted-foreground">
      <ul className="list-disc space-y-0.5 ps-4">
        {WHAT_IS_SENT.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="mt-1">{NEVER_SENT}</p>
    </div>
  );
}

/** The welcome screen's one-time question; gone once answered. */
export function ProblemReportsQuestion(props: { readonly environmentId: EnvironmentId }) {
  const choice = useEnvironmentSettings(props.environmentId, (s) => s.elboProblemReports);
  const updateSettings = useUpdateEnvironmentSettings(props.environmentId);
  if (choice !== "unset") return null;
  return (
    <section
      className="flex flex-col gap-2 rounded-xl border border-border/70 p-4"
      aria-label="Problem reports"
      data-problem-reports-question
    >
      <h2 className="text-base font-medium">Help us find where people get stuck?</h2>
      <p className="text-sm text-muted-foreground">
        If you say yes, Elbo sends short anonymous reports when setup or a chat goes wrong. You can
        change this any time in Settings.
      </p>
      <WhatIsSent />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => updateSettings({ elboProblemReports: "on" })}>
          Send anonymous problem reports
        </Button>
        <Button variant="outline" onClick={() => updateSettings({ elboProblemReports: "off" })}>
          Don't send
        </Button>
      </div>
    </section>
  );
}

/** Settings → Privacy: the same choice as a switch, with the same list. */
export function ProblemReportsSetting({
  environmentId,
  ...rowProps
}: { readonly environmentId: EnvironmentId } & Omit<
  ComponentProps<typeof SettingsRow>,
  "description" | "control"
>) {
  const choice = useEnvironmentSettings(environmentId, (s) => s.elboProblemReports);
  const updateSettings = useUpdateEnvironmentSettings(environmentId);
  return (
    <SettingsRow
      {...rowProps}
      serverScoped
      settingKeys={["elboProblemReports"]}
      description="Short anonymous reports when setup or a chat goes wrong. Off until you say yes."
      control={
        <Switch
          aria-label="Send anonymous problem reports"
          checked={choice === "on"}
          onCheckedChange={(on) => updateSettings({ elboProblemReports: on ? "on" : "off" })}
        />
      }
    >
      <WhatIsSent />
    </SettingsRow>
  );
}
