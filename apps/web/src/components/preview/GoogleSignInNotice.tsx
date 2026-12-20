// team-layer: Google refuses sign-in in any app's built-in browser. Opening the page in the system
// browser alone never helped, since that login stays there; this leads to bringing the login in.
import { useNavigate } from "@tanstack/react-router";
import { T } from "gt-react";

import { Button } from "~/components/ui/button";
import { isWindowsPlatform } from "~/lib/utils";

export function GoogleSignInNotice() {
  const navigate = useNavigate();
  return (
    <div
      data-preview-google-signin-notice=""
      className="flex items-center justify-between gap-3 border-b border-warning/30 bg-warning/10 px-2.5 py-1.5 text-xs text-warning-foreground"
    >
      <span className="min-w-0">
        {isWindowsPlatform(navigator.platform) ? (
          // Windows locks Chrome's and Edge's logins to those browsers; Firefox's can be read.
          <T>
            Google refuses sign-in inside apps. Sign in to Google in Firefox, then bring that login
            in: Add profile, then Import from.
          </T>
        ) : (
          <T>
            Google refuses sign-in inside apps. Sign in to Google in your usual browser, then bring
            that login in: Add profile, then Import from.
          </T>
        )}
      </span>
      <Button
        type="button"
        size="micro"
        variant="outline"
        onClick={() => void navigate({ to: "/settings/integrations", hash: "browser-profiles" })}
        className="shrink-0"
      >
        <T>Bring my login in</T>
      </Button>
    </div>
  );
}
