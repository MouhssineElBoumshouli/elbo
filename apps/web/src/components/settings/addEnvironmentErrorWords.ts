import { msg } from "gt-react";

import type { MessageResolver } from "~/i18n/messages";

/** The connection layer names the reason, but its text is written for a log. */
export function addEnvironmentErrorWords(error: unknown, resolve: MessageResolver): string | null {
  if (typeof error !== "object" || error === null || !("reason" in error)) return null;
  switch (error.reason) {
    case "network":
    case "timeout":
    case "transport":
      return resolve(
        msg(
          "Could not reach that computer. Check the address, and that Elbo is running there and open to your network.",
        ),
      );
    case "remote-unavailable":
      return resolve(
        msg("Something answered at that address, but not as expected. Check the address."),
      );
    case "authentication":
      return resolve(
        msg("That code was not accepted. A code works once and expires, so make a new one there."),
      );
    default:
      return null;
  }
}
