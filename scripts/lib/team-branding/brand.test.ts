// oxlint-disable effecttsgo/node-builtin-import -- a plain test that reads the tracked catalogs.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { brandEntry, brandText, type CatalogEntry, entryFormat, rekeyCatalog } from "./brand.ts";
import { loadHash } from "./plugin.ts";

const ROOT = NodePath.resolve(import.meta.dirname, "../../..");

describe("brandText", () => {
  it("names Elbo with the right article", () => {
    expect(brandText("A T3 Code server is running. Open T3 Connect.")).toBe(
      "An Elbo server is running. Open Elbo Connect.",
    );
    expect(brandText("Run `t3 pair` or `npx t3 up` in your T3 home.")).toBe(
      "Run `elbo pair` or `elbo up` in your data folder.",
    );
  });

  it("leaves kept text as written", () => {
    expect(brandText('name = "T3 Code"; label = "T3 Code"', ['name = "T3 Code"'])).toBe(
      'name = "T3 Code"; label = "Elbo"',
    );
  });
});

describe("rekeyCatalog", () => {
  const loaded = loadHash();
  const hash = (entry: string) => loaded(entry, "MESSAGE_TREE");

  it("moves a branded string to its branded key, with its translation branded", () => {
    const english = { [hash("Open T3 Code")]: "Open T3 Code", [hash("Save")]: "Save" };
    const german = { [hash("Open T3 Code")]: "T3 Code öffnen", [hash("Save")]: "Speichern" };
    const rekeyed = rekeyCatalog(english, german, loaded);
    expect(rekeyed[hash("Open Elbo")]).toBe("Elbo öffnen");
    expect(rekeyed[hash("Save")]).toBe("Speichern");
    expect(Object.keys(rekeyed)).toHaveLength(2);
  });

  // A GT upgrade that changes how keys are hashed would leave translated users on T3 Code's name.
  it.each(["apps/web", "apps/desktop"])("finds the key of every branded entry in %s", (app) => {
    const english = JSON.parse(
      NodeFS.readFileSync(NodePath.join(ROOT, app, "src/i18n/translations/en.json"), "utf8"),
    ) as Record<string, CatalogEntry>;
    const unmatched = Object.entries(english)
      .filter(([, source]) => JSON.stringify(brandEntry(source)) !== JSON.stringify(source))
      .filter(([key, source]) => entryFormat(key, source, loaded) === undefined);
    expect(unmatched).toEqual([]);
  });

  it("brands JSX text but not its tags or variable keys", () => {
    const jsx = [
      "Use T3 Code ",
      { t: "code", i: 1, c: "t3 pair" },
      { i: 2, k: "_gt_value_1", v: "v" },
    ];
    expect(brandEntry(jsx)).toEqual([
      "Use Elbo ",
      { t: "code", i: 1, c: "t3 pair" },
      { i: 2, k: "_gt_value_1", v: "v" },
    ]);
  });
});
