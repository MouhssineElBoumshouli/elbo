/** team-layer: Settings → Browser: whether agents try the web pages they changed. */
import type { ComponentProps } from "react";

import { ScopedSwitch } from "../../settings/ScopedSwitch";
import { SettingsRow } from "../../settings/settingsLayout";
import { useScopedSettings, useUpdateScopedSettings } from "../../settings/useScopedSettings";

export function CheckWorkSetting(
  rowProps: Omit<ComponentProps<typeof SettingsRow>, "description" | "control">,
) {
  const settings = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  return (
    <SettingsRow
      {...rowProps}
      serverScoped
      settingKeys={["agentsCheckTheirWork"]}
      description="After changing a web page, the AI tries it on computer and phone size and shows you pictures. Uses more of your AI plan. Applies to new chats."
      control={
        <ScopedSwitch
          settingKeys={["agentsCheckTheirWork"]}
          aria-label="Agents check their work"
          checked={settings.agentsCheckTheirWork}
          disabled={!settings.enableAgentBrowserAccess}
          onCheckedChange={(on) => updateSettings({ agentsCheckTheirWork: on })}
        />
      }
    />
  );
}
