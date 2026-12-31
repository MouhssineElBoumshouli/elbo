import { assert, describe, it } from "@effect/vitest";

import {
  freeFolderName,
  inviteAnswer,
  validLogin,
  makeTeamPlan,
  parseRepoInput,
  repoNameFor,
} from "./teamOnboarding.logic.ts";

const shop = { owner: "sara-k", name: "club-shop" };

describe("parseRepoInput", () => {
  it("reads links, SSH addresses and owner/name, and nothing else", () => {
    for (const text of [
      "https://github.com/sara-k/club-shop",
      "https://github.com/sara-k/club-shop.git",
      "github.com/sara-k/club-shop/",
      "git@github.com:sara-k/club-shop.git",
      " sara-k/club-shop ",
    ]) {
      assert.deepStrictEqual(parseRepoInput(text), shop, text);
    }
    for (const text of [
      "https://gitlab.com/sara-k/club-shop",
      "club-shop",
      "a/b/c",
      "owner/..",
      "-owner/project",
      "owner/NUL",
      "owner/project.",
      "C:\\code\\x",
    ]) {
      assert.isNull(parseRepoInput(text), text);
    }
  });
});

it("accepts only a single GitHub username", () => {
  assert.isTrue(validLogin("sara-k"));
  for (const name of ["", "a/b", "a?", "-name", "name#fragment"]) assert.isFalse(validLogin(name));
});

describe("names", () => {
  it("makes a repo name from a folder and finds a free clone folder", () => {
    assert.strictEqual(repoNameFor("Club shop (v2)"), "Club-shop-v2");
    assert.strictEqual(repoNameFor("..."), "elbo-project");
    assert.strictEqual(freeFolderName("club-shop", ["Club-Shop", "club-shop-2"]), "club-shop-3");
    assert.strictEqual(freeFolderName("club-shop", []), "club-shop");
  });
});

describe("makeTeamPlan", () => {
  const facts = {
    isRepo: true,
    hasCommits: true,
    remoteUrl: "https://github.com/sara-k/club-shop.git",
    login: "sara-k",
    folderName: "club-shop",
    insideBiggerRepo: false,
    unsavedFiles: 0,
  };

  it("never uploads the bigger folder a project sits in", () => {
    const inside = { ...facts, insideBiggerRepo: true, folderName: "school" };
    const noRemote = makeTeamPlan({ ...inside, remoteUrl: null });
    assert.match(noRemote._tag === "blocked" ? noRemote.reason : "", /every file in "school"/u);
    assert.strictEqual(makeTeamPlan({ ...inside, hasCommits: false })._tag, "blocked");
    assert.strictEqual(makeTeamPlan(inside)._tag, "ready");
  });

  it("uses the existing remote and only adds the team", () => {
    const plan = makeTeamPlan(facts);
    assert.strictEqual(plan._tag, "ready");
    if (plan._tag !== "ready") return;
    assert.isNull(plan.createRepo);
    assert.strictEqual(plan.steps.length, 2);
  });

  it("creates a private repo for a plain folder, and says so first", () => {
    const plan = makeTeamPlan({ ...facts, isRepo: false, hasCommits: false, remoteUrl: null });
    assert.strictEqual(plan._tag, "ready");
    if (plan._tag !== "ready") return;
    assert.deepStrictEqual(plan.createRepo, shop);
    assert.match(plan.steps[0]!, /^Start Git/u);
    assert.match(plan.steps[1]!, /private GitHub repo sara-k\/club-shop/u);
  });

  it("keeps unsaved changes out and needs GitHub to create a repo", () => {
    const plan = makeTeamPlan({ ...facts, unsavedFiles: 3 });
    assert.match(plan._tag === "ready" ? plan.steps.at(-1)! : "", /3 unsaved changes stay/u);
    assert.strictEqual(makeTeamPlan({ ...facts, remoteUrl: null, login: null })._tag, "blocked");
  });
});

describe("inviteAnswer", () => {
  it("says what happened in words", () => {
    assert.isTrue(inviteAnswer(201, "omar").ok);
    assert.isTrue(inviteAnswer(204, "omar").ok);
    assert.match(inviteAnswer(404, "omr").text, /no GitHub user called omr/u);
    assert.isFalse(inviteAnswer(422, "omar").ok);
  });
});
