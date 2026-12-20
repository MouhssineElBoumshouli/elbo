// team-layer: the key hint at the end of the sidebar search field. Clicking it opens the command
// palette, where everything else lives (switching profile, moving a chat, settings).
import { Kbd } from "../../ui/kbd";
import { SharedTooltipTrigger } from "../../ui/shared-tooltip";

export function PaletteHint(props: { readonly label: string; readonly onOpen: () => void }) {
  return (
    <SharedTooltipTrigger
      render={
        <button
          type="button"
          aria-label={`Search or do anything (${props.label})`}
          onClick={props.onOpen}
          className="shrink-0 cursor-pointer rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        />
      }
      label="Search or do anything"
    >
      <Kbd>{props.label}</Kbd>
    </SharedTooltipTrigger>
  );
}
