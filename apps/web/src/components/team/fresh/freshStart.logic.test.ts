import { assert, describe, it } from "vite-plus/test";

import { freshStartWords, offersFreshStart } from "./freshStart.logic";

const size = (usedTokens: number, maxTokens: number | null = 1_000_000) => ({
  usedTokens,
  maxTokens,
  updatedAt: "2026-12-24T10:00:00.000Z",
});

describe("when a fresh start is offered", () => {
  it("waits until the chat is long", () => {
    assert.isFalse(offersFreshStart(size(119_000), undefined));
    assert.isTrue(offersFreshStart(size(120_000), undefined));
    assert.isTrue(offersFreshStart(size(120_000, null), undefined));
  });

  it("is not offered to an AI that holds little, where a new session is already half full", () => {
    assert.isFalse(offersFreshStart(size(125_000, 128_000), undefined));
    assert.isTrue(offersFreshStart(size(125_000, 200_000), undefined));
  });

  it("asks again after Not now only when the chat grew a lot, or shrank and grew back", () => {
    assert.isFalse(offersFreshStart(size(170_000), 130_000));
    assert.isTrue(offersFreshStart(size(190_000), 130_000));
    assert.isTrue(offersFreshStart(size(125_000), 300_000));
  });
});

it("says so when the person comes back after a break", () => {
  const at = (iso: string) => freshStartWords(size(150_000), Date.parse(iso)).title;
  assert.equal(at("2026-12-24T10:10:00.000Z"), "This chat is getting long");
  assert.equal(at("2026-12-24T11:30:00.000Z"), "Welcome back. This chat is long");
});
