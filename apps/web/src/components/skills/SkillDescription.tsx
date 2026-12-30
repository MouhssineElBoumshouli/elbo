// team-layer: a long skill description opens on click; upstream cuts it at two lines for good.
import { useState } from "react";

import { cn } from "~/lib/utils";

export function SkillDescription(props: { readonly text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => setOpen(!open)}
      className={cn(
        "cursor-pointer rounded-sm text-start text-muted-foreground text-xs outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        !open && "line-clamp-2",
      )}
    >
      {props.text}
    </button>
  );
}
