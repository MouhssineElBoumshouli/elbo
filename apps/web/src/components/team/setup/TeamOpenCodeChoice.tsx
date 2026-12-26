// team-layer: under "Free or other models (OpenCode)" once it runs: use a free model, or save a
// DeepSeek or Kimi key and use one of its models. No terminal; keys go to the server's secret store.
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ServerProvider } from "@t3tools/contracts/server";
import {
  TEAM_OPENCODE_KEYED,
  type TeamOpenCodeKeyed,
  hasTeamKey,
  teamFreeModels,
  teamModelsOf,
  withTeamKey,
} from "@t3tools/shared/teamOpenCodeChoice";
import { useAtomValue } from "@effect/atom-react";
import { useState } from "react";

import {
  useEnvironmentSettings,
  usePersistEnvironmentProviderInstanceMutation,
} from "../../../hooks/useSettings";
import { serverEnvironment } from "../../../state/server";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../../ui/select";

function ModelPicker(props: {
  readonly label: string;
  readonly models: ServerProvider["models"];
  readonly current: string | null;
  readonly busy: boolean;
  readonly onUse: (slug: string) => void;
}) {
  const fallback = props.models[0]?.slug ?? null;
  const [picked, setPicked] = useState<string | null>(null);
  const value =
    picked ?? (props.models.some((m) => m.slug === props.current) ? props.current : fallback);
  if (value === null) return null;
  const using = value === props.current;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="w-60">
        <Select
          value={value}
          items={Object.fromEntries(props.models.map((model) => [model.slug, model.name]))}
          onValueChange={(next) => setPicked(typeof next === "string" ? next : null)}
        >
          <SelectTrigger size="sm" aria-label={props.label}>
            <SelectValue />
          </SelectTrigger>
          <SelectPopup>
            {props.models.map((model) => (
              <SelectItem key={model.slug} value={model.slug}>
                {model.name}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
      </div>
      {using ? (
        <span className="text-xs text-success-foreground">New chats use this</span>
      ) : (
        <Button
          size="xs"
          variant="outline"
          disabled={props.busy}
          onClick={() => props.onUse(value)}
        >
          Use this model
        </Button>
      )}
    </div>
  );
}

export function TeamOpenCodeChoice(props: {
  readonly environmentId: EnvironmentId;
  readonly provider: ServerProvider;
  /** Welcome lines it up under the agent rows; Check my setup puts it inside the row. */
  readonly inset?: boolean;
}) {
  const { environmentId, provider } = props;
  const serverConfig = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const current = useEnvironmentSettings(environmentId, (settings) =>
    settings.defaultModelSelection?.instanceId === provider.instanceId
      ? settings.defaultModelSelection.model
      : null,
  );
  const persist = usePersistEnvironmentProviderInstanceMutation(environmentId);
  const [keys, setKeys] = useState<Readonly<Record<string, string>>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (provider.driver !== "opencode" || provider.status !== "ready") return null;

  const instance = serverConfig?.settings.providerInstances[provider.instanceId] ?? {
    driver: provider.driver,
  };
  const free = teamFreeModels(provider.models);

  const save = async (next: typeof instance, model: string | null) => {
    setBusy(true);
    setProblem(null);
    const result = await persist(
      { operation: "upsert", instanceId: provider.instanceId, instance: next },
      model === null ? {} : { defaultModelSelection: { instanceId: provider.instanceId, model } },
    );
    setBusy(false);
    if (result._tag === "Success") return true;
    setProblem("Could not save. Try again.");
    return false;
  };

  const saveKey = async (keyed: TeamOpenCodeKeyed, key: string) => {
    const saved = await save(withTeamKey(instance, keyed, key), null);
    if (saved) setKeys((all) => ({ ...all, [keyed.id]: "" }));
  };

  return (
    <div
      className={
        props.inset ? "mb-3 ms-8 flex flex-col gap-3 text-sm" : "flex flex-col gap-3 text-sm"
      }
      data-team-opencode-choice
    >
      {free.length > 0 ? (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">
            Free models, for a limited time. They may use your code to improve the model.
          </span>
          <ModelPicker
            label="Free model"
            models={free}
            current={current}
            busy={busy}
            onUse={(slug) => void save(instance, slug)}
          />
        </div>
      ) : null}
      {TEAM_OPENCODE_KEYED.map((keyed) => {
        const saved = hasTeamKey(instance, keyed);
        const models = teamModelsOf(provider.models, keyed.id);
        return (
          <div key={keyed.id} className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">
              {keyed.label}, with your own key from {keyed.keyPage}. Costs a little per use.
            </span>
            {saved ? (
              <div className="flex flex-wrap items-center gap-2">
                {models.length > 0 ? (
                  <ModelPicker
                    label={`${keyed.label} model`}
                    models={models}
                    current={current}
                    busy={busy}
                    onUse={(slug) => void save(instance, slug)}
                  />
                ) : (
                  <span className="text-xs">Key saved. Its models appear in a moment.</span>
                )}
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void saveKey(keyed, "")}
                >
                  Remove key
                </Button>
              </div>
            ) : (
              <form
                className="flex flex-wrap items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void saveKey(keyed, keys[keyed.id] ?? "");
                }}
              >
                <Input
                  className="w-60"
                  type="password"
                  autoComplete="off"
                  aria-label={`${keyed.label} key`}
                  placeholder={`Paste your ${keyed.label} key`}
                  value={keys[keyed.id] ?? ""}
                  onChange={(event) =>
                    setKeys((all) => ({ ...all, [keyed.id]: event.target.value }))
                  }
                />
                <Button
                  size="xs"
                  type="submit"
                  variant="outline"
                  disabled={busy || (keys[keyed.id] ?? "").trim() === ""}
                >
                  Save key
                </Button>
              </form>
            )}
          </div>
        );
      })}
      <span className="text-xs text-muted-foreground">
        Ollama: start Ollama on this computer and its models show up in the model list.
      </span>
      {problem ? <span className="text-xs text-destructive">{problem}</span> : null}
    </div>
  );
}
