// team-layer: the profile actions as command palette rows, each with the picture of the profile
// it leads to.
import type { SidebarProfiles } from "@t3tools/contracts/sidebarProfiles";
import { LayersIcon } from "lucide-react";

import { type CommandPaletteActionItem, ITEM_ICON_CLASS } from "../../CommandPalette.logic";
import { type PaletteChat, profilePaletteActions } from "./profilePalette.logic";
import { profileById } from "./profiles.logic";
import { changeProfiles } from "./profileStore";
import { ProfileIcon } from "./profileLook";

export function profilePaletteItems(
  state: SidebarProfiles,
  chat: PaletteChat | null,
): CommandPaletteActionItem[] {
  return profilePaletteActions(state, chat).map((action) => {
    const profile = profileById(state, action.profileId);
    return {
      kind: "action",
      value: `action:profile:${action.id}`,
      title: action.title,
      searchTerms: [...action.searchTerms],
      icon: profile ? (
        <ProfileIcon profile={profile} className={ITEM_ICON_CLASS} />
      ) : (
        <LayersIcon className={ITEM_ICON_CLASS} />
      ),
      run: async () => changeProfiles(action.apply),
    };
  });
}
