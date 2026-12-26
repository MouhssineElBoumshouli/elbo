import { managedCapabilityDenial } from "@t3tools/contracts/managedPolicy";
import type { ServerConfig } from "@t3tools/contracts/server";
import { TEAM_IDENTITY } from "@t3tools/shared/teamIdentity"; // team-layer

/**
 * team-layer: Elbo has no T3 Connect; guests arrive through Tailscale Funnel instead, so a policy
 * that turns Connect off does not turn guest links off.
 */
export const GUEST_SHARE_NEEDS_CONNECT: boolean = TEAM_IDENTITY.cloudEnabled;

/**
 * Whether an environment offers "Share with guest": the user may create links there, and its
 * Guest links beta is on (Settings > Labs). The server refuses links while the beta is off.
 * Guests arrive through T3 Connect, so a policy that turns Connect off hides sharing too.
 */
export function canShareWithGuest(
  permitted: boolean,
  config:
    | {
        readonly settings: Pick<ServerConfig["settings"], "guestSharingEnabled">;
        readonly managedPolicy?: ServerConfig["managedPolicy"];
      }
    | undefined,
) {
  return (
    permitted &&
    config?.settings.guestSharingEnabled === true &&
    (!GUEST_SHARE_NEEDS_CONNECT || // team-layer
      managedCapabilityDenial(config.managedPolicy, "connect") === undefined)
  );
}
