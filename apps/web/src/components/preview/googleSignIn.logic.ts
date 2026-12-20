/**
 * Google refuses new sign-ins inside any app's built-in browser ("This browser or app may not be
 * secure", checked on 2026-12-20). An account brought in from another browser is past these pages,
 * so the account chooser and consent screens are left alone.
 */
export function isGoogleSignInPage(rawUrl: string): boolean {
  try {
    const { hostname, pathname } = new URL(rawUrl);
    return (
      hostname === "accounts.google.com" &&
      /\/(?:identifier|rejected|ServiceLogin|signin)\/?$/u.test(pathname)
    );
  } catch {
    return false;
  }
}
