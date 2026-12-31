// team-layer: the one backdrop behind the whole window. The rail, sidebar, chat and message box are
// glass over it (glass.css); backdrop.css paints its colors and the world map. Settings shows the
// same thing small.
import { useParams } from "@tanstack/react-router";

import { ElboBackdropCanvas } from "./ElboBackdropCanvas";

export function ElboBackdrop({ compact = false }: { readonly compact?: boolean }) {
  const onNewChat = useParams({ strict: false, select: (params) => "draftId" in params });
  return (
    <div aria-hidden="true" data-elbo-backdrop-layer={compact || onNewChat ? "full" : "quiet"}>
      <ElboBackdropCanvas compact={compact} />
    </div>
  );
}
