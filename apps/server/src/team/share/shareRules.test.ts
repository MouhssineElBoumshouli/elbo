import { assert, describe, it } from "@effect/vitest";

import { readPush, secretFiles } from "./shareRules.ts";

describe("secretFiles", () => {
  it("stops on files that hold passwords or keys, in any folder", () => {
    assert.deepEqual(
      secretFiles([".env", "app/.env.local", "keys/server.PEM", "id_rsa", "credentials.json"]),
      [".env", "app/.env.local", "keys/server.PEM", "id_rsa", "credentials.json"],
    );
  });

  it("lets templates and ordinary files through", () => {
    assert.deepEqual(
      secretFiles([".env.example", "src/environment.ts", "docs/keyboard.md", "monkey.ts"]),
      [],
    );
  });
});

describe("readPush", () => {
  const refused = (stderr: string) => readPush({ exitCode: 1, stderr })._tag;

  it("tells someone sharing first from a project that refuses direct changes", () => {
    assert.equal(readPush({ exitCode: 0, stderr: "" })._tag, "Pushed");
    assert.equal(
      refused(" ! [rejected]        abc -> main (fetch first)\nerror: failed to push some refs"),
      "Moved",
    );
    assert.equal(
      refused(
        "remote: error: GH006: Protected branch update failed for refs/heads/main.\n ! [remote rejected] abc -> main (protected branch hook declined)",
      ),
      "NotAllowed",
    );
    assert.equal(
      refused(
        "remote: Permission to sara/app.git denied to yassin.\nfatal: unable to access: The requested URL returned error: 403",
      ),
      "NotAllowed",
    );
  });

  it("keeps Git's last line for anything else", () => {
    assert.deepEqual(readPush({ exitCode: 128, stderr: "warning: x\nfatal: no route to host\n" }), {
      _tag: "Failed",
      detail: "fatal: no route to host",
    });
  });
});
