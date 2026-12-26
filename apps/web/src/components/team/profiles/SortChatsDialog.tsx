// team-layer: "Sort chats into profiles": the person picks their profiles, the AI suggests a place
// for each chat from its title, and nothing moves until they use the sorting.
import {
  MAX_SORTED_CHATS,
  type SidebarProfile,
  type SidebarProfiles,
} from "@t3tools/contracts/sidebarProfiles";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { CircleAlertIcon, FolderIcon, PlusIcon } from "lucide-react";
import { useState } from "react";

import { randomUUID } from "~/lib/utils";
import { usePrimaryEnvironmentId } from "~/state/environments";
import { teamPlanning } from "~/state/teamPlanning";
import { useAtomCommand } from "~/state/use-atom-command";

import { Alert, AlertDescription, AlertTitle } from "../../ui/alert";
import { Button } from "../../ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../ui/dialog";
import { Input } from "../../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../../ui/select";
import { Spinner } from "../../ui/spinner";
import { Toggle } from "../../ui/toggle";
import { failureText } from "../planning/planFailure";
import {
  groupProfileId,
  type ProfileProjectGroup,
  profileIdOf,
  threadKeyOf,
} from "./profiles.logic";
import { nextLook, PROFILE_IDEAS, ProfileIcon } from "./profileLook";
import { changeProfiles } from "./profileStore";
import {
  applySorting,
  placeOf,
  placesFromSuggestion,
  reviewSections,
  type SortItem,
  type SortPlaces,
} from "./sorting.logic";
import type { SidebarProfilesView } from "./useSidebarProfiles";

export type SortableProject = ProfileProjectGroup;

/** What has no profile yet: projects with a folder, then chats without one, newest first. */
function unsortedItems(
  state: SidebarProfiles,
  roots: ReadonlyArray<EnvironmentThreadShell>,
  projects: ReadonlyArray<SortableProject>,
): SortItem[] {
  const folders = projects.filter((project) => !project.isScratch);
  const inFolder = new Set(
    folders.flatMap((project) =>
      project.memberProjectRefs.map((ref) => `${ref.environmentId}:${ref.projectId}`),
    ),
  );
  return [
    ...folders
      .filter((project) => groupProfileId(state, project) === null)
      .map((project) => ({
        key: project.projectKey,
        title: project.displayName,
        projectRefs: project.memberProjectRefs,
      })),
    ...roots
      .filter(
        (thread) =>
          !inFolder.has(`${thread.environmentId}:${thread.projectId}`) &&
          profileIdOf(state, thread) === null,
      )
      .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((thread) => ({ key: threadKeyOf(thread), title: thread.title, projectRefs: null })),
  ];
}

type Step =
  | { readonly kind: "choose"; readonly error: string | null }
  | { readonly kind: "asking" }
  | { readonly kind: "review"; readonly places: SortPlaces };

export function SortChatsDialog(props: {
  readonly view: SidebarProfilesView;
  readonly projects: ReadonlyArray<SortableProject>;
  readonly onClose: () => void;
}) {
  const { state, roots } = props.view;
  // Chats that start while the dialog is open are filed by themselves.
  const [items] = useState(() => unsortedItems(state, roots, props.projects));
  const [profiles, setProfiles] = useState<ReadonlyArray<SidebarProfile>>(() =>
    state.profiles.length > 0
      ? state.profiles
      : PROFILE_IDEAS.slice(0, 2).map((idea) => ({ ...idea, id: randomUUID() })),
  );
  const [step, setStep] = useState<Step>({ kind: "choose", error: null });
  const environmentId = usePrimaryEnvironmentId();
  const sortChats = useAtomCommand(teamPlanning.sortChats, { reportFailure: false });
  const nothingToSort = items.length === 0;

  const suggest = async () => {
    if (environmentId === null) return;
    setStep({ kind: "asking" });
    const result = await sortChats({
      environmentId,
      input: {
        profiles: profiles.map((profile) => profile.name),
        groups: state.groups.flatMap((group) => {
          const profile = profiles.find((entry) => entry.id === group.profileId);
          return profile ? [{ profile: profile.name, name: group.name }] : [];
        }),
        chats: items.slice(0, MAX_SORTED_CHATS).map(({ key, title }) => ({ key, title })),
      },
    });
    setStep(
      result._tag === "Success"
        ? { kind: "review", places: placesFromSuggestion(result.value, profiles, items) }
        : { kind: "choose", error: failureText(result) },
    );
  };
  const save = (places: SortPlaces) => {
    changeProfiles((saved) => applySorting(saved, profiles, items, places, randomUUID));
    props.onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && props.onClose()}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {step.kind === "review" ? "Check the sorting" : "Sort your chats into profiles"}
          </DialogTitle>
          <DialogDescription>
            {step.kind === "review"
              ? "Nothing has moved yet. Change any place that looks wrong."
              : "Each profile has its own projects and chats, so you see one part of your life at a time."}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {step.kind === "review" ? (
            <Review
              profiles={profiles}
              items={items}
              places={step.places}
              onChange={(places) => setStep({ kind: "review", places })}
            />
          ) : step.kind === "asking" ? (
            <p role="status" className="flex items-center gap-3 py-6 text-sm">
              <Spinner className="size-4" />
              Reading the titles and finding a place for each chat…
            </p>
          ) : (
            <>
              {step.error === null ? null : (
                <Alert variant="warning">
                  <CircleAlertIcon />
                  <AlertTitle>The AI could not suggest a sorting</AlertTitle>
                  <AlertDescription>{step.error}</AlertDescription>
                </Alert>
              )}
              <ChooseProfiles profiles={profiles} kept={state.profiles} onChange={setProfiles} />
              <p className="text-sm text-muted-foreground">
                {nothingToSort
                  ? "Every chat already has a profile. To move one, right-click it."
                  : `The AI reads the titles of ${items.length === 1 ? "1 chat or project" : `${items.length} chats and projects`}, not the messages, and suggests where each one goes. You check it before anything moves.`}
              </p>
            </>
          )}
        </DialogPanel>
        <DialogFooter>
          {step.kind === "review" ? (
            <>
              <Button variant="outline" onClick={() => setStep({ kind: "choose", error: null })}>
                Back
              </Button>
              <Button onClick={() => save(step.places)}>Use this sorting</Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                disabled={step.kind === "asking" || profiles.length === 0}
                onClick={() => save(new Map())}
              >
                I'll sort them myself
              </Button>
              <Button
                disabled={step.kind === "asking" || profiles.length === 0 || nothingToSort}
                onClick={() => void suggest()}
              >
                Suggest a sorting
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

function ChooseProfiles(props: {
  readonly profiles: ReadonlyArray<SidebarProfile>;
  /** Already saved: they stay, and are edited from the sidebar. */
  readonly kept: ReadonlyArray<SidebarProfile>;
  readonly onChange: (profiles: ReadonlyArray<SidebarProfile>) => void;
}) {
  const { profiles, kept, onChange } = props;
  const [own, setOwn] = useState("");
  const named = (name: string) =>
    profiles.find((profile) => profile.name.toLowerCase() === name.trim().toLowerCase());
  const ideas = PROFILE_IDEAS.filter((idea) => named(idea.name) === undefined);
  const add = (profile: Omit<SidebarProfile, "id">) =>
    onChange([...profiles, { ...profile, id: randomUUID() }]);
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Profiles" className="flex flex-wrap gap-2">
        {profiles.map((profile) => (
          <Toggle
            key={profile.id}
            variant="outline"
            pressed
            disabled={kept.some((entry) => entry.id === profile.id)}
            onPressedChange={() => onChange(profiles.filter((entry) => entry.id !== profile.id))}
          >
            <ProfileIcon profile={profile} />
            {profile.name}
          </Toggle>
        ))}
        {ideas.map((idea) => (
          <Toggle
            key={idea.name}
            variant="outline"
            pressed={false}
            onPressedChange={() => add(idea)}
          >
            <PlusIcon />
            {idea.name}
          </Toggle>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (own.trim() === "" || named(own)) return;
          add({ ...nextLook(profiles), name: own.trim() });
          setOwn("");
        }}
      >
        <Input
          className="max-w-64"
          maxLength={32}
          placeholder="Another profile"
          aria-label="Another profile"
          value={own}
          onChange={(event) => setOwn(event.target.value)}
        />
        <Button type="submit" variant="outline" disabled={own.trim() === "" || !!named(own)}>
          Add
        </Button>
      </form>
    </div>
  );
}

const NO_PROFILE = "";

function Review(props: {
  readonly profiles: ReadonlyArray<SidebarProfile>;
  readonly items: ReadonlyArray<SortItem>;
  readonly places: SortPlaces;
  readonly onChange: (places: SortPlaces) => void;
}) {
  const { profiles, items, places } = props;
  const choices = [
    ...profiles.map((profile) => ({ value: profile.id, label: profile.name })),
    { value: NO_PROFILE, label: "Not sorted" },
  ];
  return (
    <div className="flex flex-col gap-5 text-sm">
      {reviewSections(profiles, items, places).map(({ profile, count, groups }) => (
        <section key={profile?.id ?? "none"} aria-label={profile?.name ?? "Not sorted"}>
          <h3 className="mb-1 flex items-center gap-2 border-b border-border pb-1.5 font-semibold">
            {profile ? <ProfileIcon profile={profile} /> : null}
            {profile?.name ?? "Not sorted"}
            <span className="font-normal text-muted-foreground tabular-nums">{count}</span>
          </h3>
          {groups.map((group) => (
            <div key={group.name ?? ""} className="mt-2">
              {groups.length > 1 || group.name !== null ? (
                <h4 className="font-medium text-muted-foreground">{group.name ?? "Other chats"}</h4>
              ) : null}
              <ul>
                {group.items.map((item) => (
                  <li key={item.key} className="flex min-h-9 items-center gap-2">
                    {item.projectRefs ? (
                      <FolderIcon
                        aria-label="Project"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    ) : null}
                    <span className="min-w-0 grow truncate">{item.title}</span>
                    <Select
                      items={choices}
                      value={placeOf(places, item.key).profileId ?? NO_PROFILE}
                      onValueChange={(value) =>
                        props.onChange(
                          new Map(places).set(item.key, { profileId: value || null, group: null }),
                        )
                      }
                    >
                      <SelectTrigger
                        size="sm"
                        className="w-32 shrink-0"
                        aria-label={`Profile of ${item.title}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectPopup>
                        {choices.map((choice) => (
                          <SelectItem key={choice.value} value={choice.value}>
                            {choice.label}
                          </SelectItem>
                        ))}
                      </SelectPopup>
                    </Select>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
