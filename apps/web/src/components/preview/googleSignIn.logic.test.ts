import { expect, it } from "vite-plus/test";

import { isGoogleSignInPage } from "./googleSignIn.logic";

it("knows the pages where Google refuses, and leaves the ones past them alone", () => {
  expect(
    [
      "https://accounts.google.com/v3/signin/identifier?flowName=GlifWebSignIn",
      "https://accounts.google.com/v3/signin/rejected?rrk=46",
      "https://accounts.google.com/ServiceLogin?continue=x",
    ].map(isGoogleSignInPage),
  ).toEqual([true, true, true]);
  expect(
    [
      "https://accounts.google.com/v3/signin/accountchooser",
      "https://accounts.google.com/signin/oauth/consent",
      "https://example.com/signin",
      "not a url",
    ].map(isGoogleSignInPage),
  ).toEqual([false, false, false, false]);
});
