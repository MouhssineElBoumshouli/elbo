// team-layer: links that open Elbo. Upstream's go through T3's own site, which does not know Elbo's
// chats, and a prompt link would hand the whole message to that site.
import { promptLinkAppPath, promptLinkDeepLink } from "@t3tools/shared/promptLinks";

/** The same link for the Elbo app; any other link as it is. */
export function elboAppLink(link: string): string {
  const path = promptLinkAppPath(link);
  return path === null ? link : promptLinkDeepLink(path);
}
