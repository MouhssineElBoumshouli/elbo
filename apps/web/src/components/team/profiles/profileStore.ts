// team-layer: where sidebar profiles are read and saved (this device's client settings), which
// profile dialog is open, and the folder each unsent chat was started from.
import type { SidebarProfile, SidebarProfiles } from "@t3tools/contracts/sidebarProfiles";
import { create } from "zustand";

import { getClientSettings, updateClientSettings } from "~/hooks/useSettings";

export function changeProfiles(change: (state: SidebarProfiles) => SidebarProfiles): void {
  const state = getClientSettings().sidebarProfiles;
  const next = change(state);
  if (next !== state) void updateClientSettings({ sidebarProfiles: next });
}

export type ProfileDialog =
  | { readonly kind: "profile"; readonly profile: SidebarProfile | null }
  | {
      readonly kind: "group";
      readonly group: SidebarProfiles["groups"][number] | null;
      readonly profileId: string;
      /** A chat to move into the new project. */
      readonly threadKey?: string;
    }
  | { readonly kind: "sort" };

export const useProfileDialog = create<{
  readonly dialog: ProfileDialog | null;
  readonly show: (dialog: ProfileDialog | null) => void;
}>((set) => ({ dialog: null, show: (dialog) => set({ dialog }) }));

const startedFrom = new Map<string, string>();
export const rememberStartedFrom = (threadKey: string, folderKey: string) =>
  void startedFrom.set(threadKey, folderKey);
export const startedFromFolder = (threadKey: string) => startedFrom.get(threadKey) ?? null;
