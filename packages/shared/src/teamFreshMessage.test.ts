import { assert, it } from "vite-plus/test";

import { freshStartMessage, noteOfFreshStart } from "./teamFreshMessage.ts";

it("gives back the note it carries, even one with a line of dashes", () => {
  const note = "Goal: a shop page.\n\n---\nStill to do:\n- Add a cart";
  const message = freshStartMessage(`${note}\n`, "thread-1");
  assert.equal(noteOfFreshStart(message), note);
  assert.include(message, "thread-1");
});

it("finds no note in other messages", () => {
  assert.isNull(noteOfFreshStart("Add a cart."));
});
