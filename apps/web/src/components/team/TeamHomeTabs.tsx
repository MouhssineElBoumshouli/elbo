// team-layer: the project page's two tabs: the work, and what people wrote about it.
import { Tabs } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

export type TeamHomeTab = "work" | "notes";

const TAB_CLASS =
  "-mb-px h-9 cursor-pointer border-b-2 border-transparent text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-active:border-primary data-active:text-foreground";

export function TeamHomeTabs(props: {
  readonly tab: TeamHomeTab;
  readonly onTab: (tab: TeamHomeTab) => void;
  readonly work: ReactNode;
  readonly notes: ReactNode;
}) {
  return (
    <Tabs.Root
      value={props.tab}
      onValueChange={(value) => props.onTab(value === "notes" ? "notes" : "work")}
      className="flex flex-col gap-5"
    >
      <Tabs.List className="flex gap-5 border-b border-border" aria-label="Project">
        <Tabs.Tab value="work" className={TAB_CLASS}>
          Work
        </Tabs.Tab>
        <Tabs.Tab value="notes" className={TAB_CLASS}>
          Notes and handoffs
        </Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="work" className="flex flex-col gap-6 outline-none">
        {props.work}
      </Tabs.Panel>
      <Tabs.Panel value="notes" className="flex max-w-3xl flex-col gap-8 outline-none">
        {props.notes}
      </Tabs.Panel>
    </Tabs.Root>
  );
}
