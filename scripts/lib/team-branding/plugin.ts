// oxlint-disable effecttsgo/node-builtin-import -- a build plugin, run by Vite and tsdown in Node.
// team-layer: the build step that ships Elbo's name. See brand.ts for the rules.
import * as NodeFS from "node:fs";
import * as NodeModule from "node:module";
import * as NodePath from "node:path";

import {
  brandText,
  type CatalogEntry,
  type HashEntry,
  keepTextsFor,
  rekeyCatalog,
} from "./brand.ts";

const ROOT = NodePath.resolve(import.meta.dirname, "../../..");
const SOURCE = /^(apps|packages)\/[^/]+\/src\/.+\.(ts|tsx|mts|js|mjs)$/;
const CATALOG = /^apps\/[^/]+\/src\/i18n\/translations\/([^/]+)\.json$/;

export function loadHash(): HashEntry {
  // GT's own hash, the one its runtime looks catalogs up with. Resolved through gt-react, which
  // every app that ships a catalog depends on.
  const fromWeb = NodeModule.createRequire(NodePath.join(ROOT, "apps/web/package.json"));
  const fromGt = NodeModule.createRequire(fromWeb.resolve("gt-react"));
  const { hashSource } = fromGt("generaltranslation/id") as {
    hashSource: (input: { source: CatalogEntry; dataFormat: string }) => string;
  };
  return (entry, dataFormat) => hashSource({ source: entry, dataFormat });
}

function repoPath(id: string): string | null {
  const file = id.split("?")[0]!;
  if (!NodePath.isAbsolute(file) || file.includes("/node_modules/")) return null;
  const relative = NodePath.relative(ROOT, file).split(NodePath.sep).join("/");
  return relative.startsWith("..") ? null : relative;
}

function rekeyCatalogFile(path: string, code: string, hash: HashEntry): string | null {
  const locale = CATALOG.exec(path)?.[1];
  if (!locale) return null;
  const english = JSON.parse(
    NodeFS.readFileSync(NodePath.join(ROOT, NodePath.dirname(path), "en.json"), "utf8"),
  ) as Record<string, CatalogEntry>;
  return JSON.stringify(rekeyCatalog(english, JSON.parse(code), hash));
}

/** One plugin for Vite (web) and tsdown (server, desktop). Tests run upstream's text unbranded. */
interface BrandingPlugin {
  readonly name: string;
  readonly enforce?: "pre";
  readonly transform?: {
    readonly order: "pre";
    readonly handler: (code: string, id: string) => { code: string; map: null } | null;
  };
  readonly transformIndexHtml?: (html: string) => string;
}

export function teamBranding(): BrandingPlugin {
  if (process.env.VITEST) return { name: "elbo:branding" };
  let hash: HashEntry | undefined;
  return {
    name: "elbo:branding",
    enforce: "pre",
    // GT's compiler hashes each text in an "order: pre" hook, which runs before every hook without
    // one; hashed before branding, a text with the name in it finds no translation.
    transform: {
      order: "pre",
      handler(code: string, id: string) {
        const path = repoPath(id);
        if (path === null) return null;
        if (CATALOG.test(path)) {
          hash ??= loadHash();
          const rekeyed = rekeyCatalogFile(path, code, hash);
          return rekeyed === null ? null : { code: rekeyed, map: null };
        }
        if (!SOURCE.test(path)) return null;
        const branded = brandText(code, keepTextsFor(path));
        return branded === code ? null : { code: branded, map: null };
      },
    },
    transformIndexHtml(html: string) {
      return brandText(html);
    },
  };
}

/** Adds the plugin to every entry of a tsdown `pack` list. */
export function withTeamBranding<Entry extends { plugins?: unknown }>(
  entries: ReadonlyArray<Entry>,
): Entry[] {
  return entries.map((entry) => ({
    ...entry,
    plugins: [teamBranding(), ...((entry.plugins as unknown[] | undefined) ?? [])],
  }));
}
