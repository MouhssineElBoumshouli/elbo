/**
 * Sidebar profiles (fork-only): the person's own split of their chats, such as School and Work.
 * Organizing only: a profile never changes how a chat runs. Kept in the client settings.
 */
import * as Schema from "effect/Schema";

export const SidebarProfile = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  /** Ids the client draws; an unknown one shows its default, so a downgrade keeps working. */
  icon: Schema.String,
  color: Schema.String,
});
export type SidebarProfile = typeof SidebarProfile.Type;

/** A named project made of chats that have no folder of their own. */
export const SidebarChatGroup = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  profileId: Schema.String,
});
export type SidebarChatGroup = typeof SidebarChatGroup.Type;

export const SidebarProfiles = Schema.Struct({
  profiles: Schema.Array(SidebarProfile),
  groups: Schema.Array(SidebarChatGroup),
  /** `environmentId:projectId` to profile id, for projects with a folder. */
  projects: Schema.Record(Schema.String, Schema.String),
  /** Scoped thread key to its place, for chats without a project folder. */
  chats: Schema.Record(
    Schema.String,
    Schema.Struct({ profileId: Schema.String, groupId: Schema.NullOr(Schema.String) }),
  ),
  /** The profile on screen; null shows everything. */
  current: Schema.NullOr(Schema.String),
  inviteDismissed: Schema.Boolean,
});
export type SidebarProfiles = typeof SidebarProfiles.Type;

export const NO_SIDEBAR_PROFILES: SidebarProfiles = {
  profiles: [],
  groups: [],
  projects: {},
  chats: {},
  current: null,
  inviteDismissed: false,
};

/** More chats than this are left for the person to sort; the newest go first. */
export const MAX_SORTED_CHATS = 300;

export const TeamSortChatsInput = Schema.Struct({
  profiles: Schema.Array(Schema.String),
  /** Projects the person already has, so new chats can join them. */
  groups: Schema.Array(Schema.Struct({ profile: Schema.String, name: Schema.String })),
  chats: Schema.Array(Schema.Struct({ key: Schema.String, title: Schema.String })).check(
    Schema.isMaxLength(MAX_SORTED_CHATS),
  ),
});
export type TeamSortChatsInput = typeof TeamSortChatsInput.Type;

/** Where each chat would go; a chat the AI could not place is left out. `group` null: no project. */
export const TeamSortChatsResult = Schema.Struct({
  places: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      profile: Schema.String,
      group: Schema.NullOr(Schema.String),
    }),
  ),
});
export type TeamSortChatsResult = typeof TeamSortChatsResult.Type;

export class TeamSortChatsError extends Schema.TaggedError<TeamSortChatsError>()(
  "TeamSortChatsError",
  { detail: Schema.String },
) {
  override get message(): string {
    return this.detail;
  }
}
