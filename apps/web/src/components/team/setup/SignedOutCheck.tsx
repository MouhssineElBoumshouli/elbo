import { useEffect } from "react";

import { fetchSessionState } from "~/environments/primary/auth";

/**
 * A revoked device only sees its connection drop, so it would wait for ever.
 * Reloading lets the sign-in gate send it to the pairing page.
 */
async function reloadIfSignedOut(): Promise<void> {
  const session = await fetchSessionState().catch(() => null);
  if (session !== null && !session.authenticated) window.location.reload();
}

/** Asks once, when the "reconnecting" notice appears. */
export function SignedOutCheck() {
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Asks the server for the sign-in state once this notice appears; the revoke happens on another device, so no handler here knows of it.
  useEffect(() => {
    void reloadIfSignedOut();
  }, []);
  return null;
}
