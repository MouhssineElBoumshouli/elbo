import { describe, expect, it } from "vite-plus/test";

import { canShareWithGuest, GUEST_SHARE_NEEDS_CONNECT } from "./guestShare.ts";

describe("canShareWithGuest", () => {
  it("requires permission and the beta, and respects the environment's Connect policy", () => {
    const enabled = { settings: { guestSharingEnabled: true } };
    expect(canShareWithGuest(true, enabled)).toBe(true);
    expect(canShareWithGuest(false, enabled)).toBe(false);
    expect(canShareWithGuest(true, undefined)).toBe(false);
    expect(canShareWithGuest(true, { settings: { guestSharingEnabled: false } })).toBe(false);
    expect(
      canShareWithGuest(true, {
        ...enabled,
        managedPolicy: {
          organization: "Example",
          lockedSettings: [],
          limits: { connect: false },
        },
      }),
      // team-layer: in Elbo, Tailscale carries guests, so a Connect policy does not apply.
    ).toBe(!GUEST_SHARE_NEEDS_CONNECT);
    expect(
      canShareWithGuest(true, {
        ...enabled,
        managedPolicy: { organization: "Example", lockedSettings: [] },
      }),
    ).toBe(true);
  });
});
