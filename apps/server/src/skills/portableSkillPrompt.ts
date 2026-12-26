import * as NodeOS from "node:os";
import type { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProviderSkill } from "@t3tools/contracts/server";
import * as Effect from "effect/Effect";
import type { ProviderRegistry } from "../provider/ProviderRegistry.ts";
import { discoverPortableDocuments, type PortableDocument } from "./PortableSkills.ts";

const mention =
  /(?:^|\s)\$(?![0-9][0-9_]*(?:[kmbt]|e[0-9]+)?(?=\s|$))((?:team:|personal:)?[a-z0-9][a-z0-9-]*)(?=\s|$)/gi;

export function portableInstructions(
  current: string,
  native: ReadonlyArray<ServerProviderSkill>,
  docs: ReadonlyArray<PortableDocument>,
  prompt = "",
) {
  const names = new Set(
    native
      .filter((s) => !s.origin || s.origin === "provider")
      .map((s) => s.name.trim().toLowerCase()),
  );
  const byName = new Map<string, PortableDocument>();
  for (const doc of docs) {
    const name = doc.skill.name.toLowerCase();
    byName.set(doc.skill.origin + ":" + name, doc);
    if (!names.has(name) && !byName.has(name)) byName.set(name, doc);
  }
  const used = new Set<PortableDocument>();
  let remaining = 32 * 1024;
  let result = prompt;
  for (const match of current.matchAll(mention)) {
    const doc = byName.get(match[1]!.toLowerCase());
    if (!doc || used.has(doc)) continue;
    used.add(doc);
    const block = `\n\n<portable_skill name="${doc.skill.name}" origin="${doc.skill.origin}">\n${doc.body.trim()}\n</portable_skill>`;
    const size = new TextEncoder().encode(block).length;
    if (size > remaining) continue;
    remaining -= size;
    result += block;
  }
  return result;
}

export const expandPortablePrompt = Effect.fn("PortableSkills.expandPrompt")(function* (
  registry: Pick<ProviderRegistry["Service"], "refreshWorkspaceSnapshot">,
  instanceId: ProviderInstanceId,
  cwd: string,
  current: string,
  prompt: string,
) {
  if (!current.match(mention)) return prompt;
  const providers = yield* registry.refreshWorkspaceSnapshot({ instanceId, cwd });
  const provider = providers.find((p) => p.instanceId === instanceId);
  if (!provider) return prompt;
  const native = provider.workspaceSnapshots?.find((s) => s.cwd === cwd)?.skills ?? provider.skills;
  const docs = yield* discoverPortableDocuments({ repoRoot: cwd, homeDir: NodeOS.homedir() });
  return portableInstructions(current, native, docs, prompt);
});
