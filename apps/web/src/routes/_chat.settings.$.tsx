import { createFileRoute, redirect } from "@tanstack/react-router";

// team-layer: an address no settings page has showed an empty page.
export const Route = createFileRoute("/_chat/settings/$")({
  beforeLoad: () => {
    throw redirect({ to: "/settings/general", replace: true });
  },
});
