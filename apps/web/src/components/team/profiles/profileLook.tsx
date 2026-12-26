// team-layer: the pictures and colors a profile can have. Mid tones, readable on light and dark.
import {
  BriefcaseIcon,
  CodeIcon,
  GraduationCapIcon,
  HeartIcon,
  HouseIcon,
  type LucideIcon,
  PaletteIcon,
  StarIcon,
  StoreIcon,
  VideoIcon,
} from "lucide-react";
import type { SidebarProfile } from "@t3tools/contracts/sidebarProfiles";
import type { CSSProperties } from "react";

import { cn } from "~/lib/utils";

export const PROFILE_ICONS: Readonly<Record<string, { label: string; icon: LucideIcon }>> = {
  cap: { label: "Graduation cap", icon: GraduationCapIcon },
  home: { label: "House", icon: HouseIcon },
  case: { label: "Briefcase", icon: BriefcaseIcon },
  shop: { label: "Shop", icon: StoreIcon },
  code: { label: "Code", icon: CodeIcon },
  video: { label: "Video", icon: VideoIcon },
  art: { label: "Palette", icon: PaletteIcon },
  heart: { label: "Heart", icon: HeartIcon },
  star: { label: "Star", icon: StarIcon },
};

export const PROFILE_COLORS: Readonly<Record<string, { label: string; value: string }>> = {
  blue: { label: "Blue", value: "oklch(0.62 0.15 250)" },
  orange: { label: "Orange", value: "oklch(0.64 0.15 45)" },
  green: { label: "Green", value: "oklch(0.6 0.12 155)" },
  amber: { label: "Amber", value: "oklch(0.66 0.13 80)" },
  pink: { label: "Pink", value: "oklch(0.62 0.17 355)" },
  teal: { label: "Teal", value: "oklch(0.62 0.1 205)" },
};

export const profileColor = (profile: Pick<SidebarProfile, "color">) =>
  (PROFILE_COLORS[profile.color] ?? PROFILE_COLORS.blue!).value;

/** The open chat's row takes a soft wash of the profile's color, so each profile feels its own. */
export const profileTint = (
  profile: Pick<SidebarProfile, "color"> | null,
): CSSProperties | undefined =>
  profile === null
    ? undefined
    : ({
        "--contrast-sidebar-row-active": `color-mix(in oklab, ${profileColor(profile)} 17%, transparent)`,
      } as CSSProperties);

export function ProfileIcon(props: {
  readonly profile: Pick<SidebarProfile, "icon" | "color">;
  readonly className?: string;
}) {
  const Icon = (PROFILE_ICONS[props.profile.icon] ?? PROFILE_ICONS.star!).icon;
  return (
    <Icon
      aria-hidden
      className={cn("size-4 shrink-0", props.className)}
      style={{ color: profileColor(props.profile) }}
    />
  );
}

/** The profiles most people start from; the name is all anyone has to change. */
export const PROFILE_IDEAS: ReadonlyArray<Omit<SidebarProfile, "id">> = [
  { name: "School", icon: "cap", color: "blue" },
  { name: "Personal", icon: "home", color: "orange" },
  { name: "Work", icon: "case", color: "green" },
  { name: "Business", icon: "shop", color: "amber" },
];

/** A look no other profile has yet, for one the person names themselves. */
export function nextLook(taken: ReadonlyArray<Pick<SidebarProfile, "icon" | "color">>) {
  const free = (ids: string[], used: string[]) => ids.find((id) => !used.includes(id)) ?? ids[0]!;
  return {
    icon: free(
      ["star", "code", "video", "art", "heart"],
      taken.map(({ icon }) => icon),
    ),
    color: free(
      Object.keys(PROFILE_COLORS),
      taken.map(({ color }) => color),
    ),
  };
}
