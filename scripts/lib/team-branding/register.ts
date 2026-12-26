// oxlint-disable effecttsgo/node-builtin-import -- a Node load hook for the dev server.
// team-layer: the dev server runs the server from source, outside any build; this brands it the
// same way at load time (`node --import`), so dev shows the text a release ships.
import * as NodeModule from "node:module";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

import { brandText, keepTextsFor } from "./brand.ts";

const ROOT = NodePath.resolve(import.meta.dirname, "../../..");
const SOURCE = /^(apps|packages)\/[^/]+\/src\/.+\.(ts|tsx|mts|js|mjs)$/;

NodeModule.registerHooks({
  load(url, context, nextLoad) {
    const loaded = nextLoad(url, context);
    if (!url.startsWith("file:") || url.includes("/node_modules/") || loaded.source == null) {
      return loaded;
    }
    const path = NodePath.relative(ROOT, NodeURL.fileURLToPath(url)).split(NodePath.sep).join("/");
    if (!SOURCE.test(path)) return loaded;
    const source =
      typeof loaded.source === "string" ? loaded.source : new TextDecoder().decode(loaded.source);
    return { ...loaded, source: brandText(source, keepTextsFor(path)) };
  },
});
