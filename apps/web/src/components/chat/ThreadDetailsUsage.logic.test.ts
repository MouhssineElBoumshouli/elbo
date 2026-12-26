import { ProviderThreadId, ProviderTurnId } from "@t3tools/contracts/baseSchemas";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type {
  ServerProviderUsageLimits,
  UsageLimitSourceSnapshot,
} from "@t3tools/contracts/providerUsageLimits";
import type { TurnTokenUsage } from "@t3tools/contracts/providerRuntime";
import type { ServerProvider } from "@t3tools/contracts/server";
import { UsageLimitSourceId } from "@t3tools/contracts/usageLimitSourceId";
import { describe, expect, it } from "vite-plus/test";

import {
  isActiveSpendRow,
  poolSources,
  resolveThreadDetailsLimits,
  summarizeThreadSpend,
} from "./ThreadDetailsUsage.logic";

const now = Date.parse("2026-10-30T12:00:00.000Z");
const checkedAt = "2026-10-30T11:59:00.000Z";
const claude = ProviderDriverKind.make("claudeAgent");
const codex = ProviderDriverKind.make("codex");
const instanceId = ProviderInstanceId.make("claudeAgent");

function limitsAt(usedPercent: number): ServerProviderUsageLimits {
  return {
    checkedAt,
    windows: [
      {
        id: "five_hour",
        kind: "session",
        label: "Session",
        usedPercent,
        windowDurationMins: 300,
        resetsAt: "2026-10-30T13:17:00.000Z",
      },
    ],
  };
}

const unsupported: ServerProviderUsageLimits = {
  checkedAt,
  windows: [],
  unavailable: { reason: "unsupported" },
};

function claudeInstance(usageLimits: ServerProviderUsageLimits): ServerProvider {
  return {
    instanceId,
    driver: claude,
    enabled: true,
    installed: true,
    version: null,
    status: "ready",
    auth: {
      status: "authenticated",
      type: "customEndpoint",
      label: "Custom API endpoint",
      endpoint: "http://127.0.0.1:8317",
    },
    checkedAt,
    models: [],
    slashCommands: [],
    skills: [],
    usageLimits,
  };
}

interface HubAccountInput {
  readonly id: string;
  readonly driver?: ProviderDriverKind;
  readonly models?: readonly string[];
  readonly limits: ServerProviderUsageLimits;
}

function hub(
  label: string,
  accounts: readonly HubAccountInput[],
  origin = "http://127.0.0.1:8317",
): UsageLimitSourceSnapshot {
  return {
    id: UsageLimitSourceId.make(label),
    kind: "cliproxy",
    label,
    origin,
    checkedAt,
    accounts: accounts.map((account) => ({
      id: account.id,
      driver: account.driver ?? claude,
      ...(account.models ? { models: account.models } : {}),
      usageLimits: account.limits,
    })),
  };
}

function shown(
  own: ServerProviderUsageLimits,
  sources: readonly UsageLimitSourceSnapshot[],
  model: string | null,
) {
  const resolved = resolveThreadDetailsLimits(
    instanceId,
    model,
    [claudeInstance(own)],
    sources,
    now,
  );
  if (resolved?.kind !== "pool") return resolved;
  return {
    kind: resolved.kind,
    rows: resolved.windows.map((window) => ({
      label: window.label,
      left: window.remainingPercent,
      accounts: window.members.length,
      from: poolSources(window),
    })),
  };
}

describe("resolveThreadDetailsLimits", () => {
  it("pools only the accounts the hub routes the model to, even of another driver", () => {
    const sources = [
      hub("Hub", [
        { id: "a.json", models: ["claude-opus-5-5"], limits: limitsAt(10) },
        { id: "c.json", driver: codex, models: ["gpt-5.6-sol"], limits: limitsAt(30) },
      ]),
    ];
    expect(shown(unsupported, sources, "gpt-5.6-sol[1m]")).toEqual({
      kind: "pool",
      rows: [{ label: "Session", left: 70, accounts: 1, from: { hubs: ["Hub"], signedIn: false } }],
    });
  });
});

const codexThread = ProviderThreadId.make("provider-thread:codex");
const claudeThread = ProviderThreadId.make("provider-thread:claude");
const spendThreads = [
  { id: codexThread, providerInstanceId: ProviderInstanceId.make("codex") },
  { id: claudeThread, providerInstanceId: instanceId },
];

function usage(
  inputTokens: number,
  outputTokens: number,
  extra: Partial<TurnTokenUsage> = {},
): TurnTokenUsage {
  return {
    usageScope: "main_agent",
    usageStatus: "complete",
    hasSubagents: false,
    inputTokens,
    outputTokens,
    ...extra,
  } as TurnTokenUsage;
}

function spendTurn(
  id: string,
  providerThreadId: ProviderThreadId,
  turnTokenUsage: TurnTokenUsage | undefined,
  model?: string,
) {
  return {
    id: ProviderTurnId.make(id),
    providerThreadId,
    ...(model === undefined ? {} : { model }),
    ...(turnTokenUsage === undefined ? {} : { turnTokenUsage }),
  };
}

describe("summarizeThreadSpend", () => {
  it("sums per-turn usage by agent and model, largest first", () => {
    const spend = summarizeThreadSpend(
      [
        spendTurn("t1", codexThread, usage(1_000, 200, { cachedInputTokens: 600 }), "gpt-5.5"),
        spendTurn("t2", claudeThread, usage(20_000, 4_000, { reasoningTokens: 1_500 }), "opus"),
        spendTurn("t3", codexThread, usage(3_000, 800, { cachedInputTokens: 2_000 }), "gpt-5.5"),
      ],
      spendThreads,
    );
    expect(spend).toEqual({
      rows: [
        {
          key: JSON.stringify(["claudeAgent", "opus"]),
          providerInstanceId: instanceId,
          model: "opus",
          turns: 1,
          inputTokens: 20_000,
          cachedInputTokens: 0,
          outputTokens: 4_000,
          reasoningTokens: 1_500,
          totalTokens: 24_000,
          partial: false,
        },
        {
          key: JSON.stringify(["codex", "gpt-5.5"]),
          providerInstanceId: ProviderInstanceId.make("codex"),
          model: "gpt-5.5",
          turns: 2,
          inputTokens: 4_000,
          cachedInputTokens: 2_600,
          outputTokens: 1_000,
          reasoningTokens: 0,
          totalTokens: 5_000,
          partial: false,
        },
      ],
      totalTokens: 29_000,
      unmeasuredTurns: 0,
      partial: false,
    });
  });

  it("never adds cached or reasoning tokens on top of input and output", () => {
    const spend = summarizeThreadSpend(
      [
        spendTurn(
          "t1",
          codexThread,
          usage(10_000, 2_000, { cachedInputTokens: 9_000, reasoningTokens: 1_800 }),
          "gpt-5.5",
        ),
      ],
      spendThreads,
    );
    expect(spend.totalTokens).toBe(12_000);
  });

  it("splits one agent's turns by model across a model switch", () => {
    const spend = summarizeThreadSpend(
      [
        spendTurn("t1", codexThread, usage(100, 10), "gpt-5.5"),
        spendTurn("t2", codexThread, usage(300, 30), "gpt-5.6"),
      ],
      spendThreads,
    );
    expect(spend.rows.map((row) => [row.model, row.totalTokens])).toEqual([
      ["gpt-5.6", 330],
      ["gpt-5.5", 110],
    ]);
  });

  it("groups turns with no model under unknown, falling back to a single reported model", () => {
    const spend = summarizeThreadSpend(
      [
        spendTurn("t1", codexThread, usage(100, 10)),
        spendTurn("t2", codexThread, usage(200, 20, { models: ["gpt-5.5"] })),
        spendTurn("t3", codexThread, usage(400, 40, { models: ["gpt-5.5", "gpt-5.5-mini"] })),
      ],
      spendThreads,
    );
    expect(spend.rows.map((row) => [row.model, row.turns, row.totalTokens])).toEqual([
      [null, 2, 550],
      ["gpt-5.5", 1, 220],
    ]);
  });

  it("counts turns without usage once and preserves turns whose provider metadata is missing", () => {
    const missing = spendTurn("t1", codexThread, undefined, "gpt-5.5");
    const unavailable = spendTurn(
      "t2",
      codexThread,
      { usageScope: "main_agent", usageStatus: "unavailable", hasSubagents: false },
      "gpt-5.5",
    );
    const orphan = spendTurn("t3", ProviderThreadId.make("gone"), usage(5, 5), "gpt-5.5");
    const spend = summarizeThreadSpend([missing, unavailable, orphan], spendThreads);
    expect(spend.unmeasuredTurns).toBe(2);
    expect(spend.totalTokens).toBe(10);
    expect(spend.partial).toBe(true);
    expect(spend.rows).toEqual([
      {
        key: JSON.stringify(["unknown", "gpt-5.5"]),
        providerInstanceId: null,
        model: "gpt-5.5",
        turns: 1,
        inputTokens: 5,
        cachedInputTokens: 0,
        outputTokens: 5,
        reasoningTokens: 0,
        totalTokens: 10,
        partial: false,
      },
    ]);
  });

  it("marks partial counts as a floor and ignores local commands and repeated turns", () => {
    const measured = spendTurn("t1", codexThread, usage(100, 10), "gpt-5.5");
    const complete = summarizeThreadSpend([measured], spendThreads);
    expect(complete.partial).toBe(false);
    const spend = summarizeThreadSpend(
      [
        measured,
        measured,
        spendTurn(
          "t2",
          codexThread,
          {
            usageScope: "main_agent",
            usageStatus: "partial",
            hasSubagents: false,
            inputTokens: 50,
          },
          "gpt-5.5",
        ),
        spendTurn("t3", codexThread, usage(9_999, 9_999, { localCommand: true }), "gpt-5.5"),
      ],
      spendThreads,
    );
    expect(spend.rows).toHaveLength(1);
    expect(spend.rows[0]).toMatchObject({ turns: 2, totalTokens: 160, partial: true });
    expect(spend.unmeasuredTurns).toBe(0);
    expect(spend.partial).toBe(true);
  });

  it("matches the active row by agent and model", () => {
    const [row] = summarizeThreadSpend(
      [spendTurn("t1", codexThread, usage(1, 1), "gpt-5.5")],
      spendThreads,
    ).rows;
    expect(isActiveSpendRow(row!, ProviderInstanceId.make("codex"), "gpt-5.5")).toBe(true);
    expect(isActiveSpendRow(row!, ProviderInstanceId.make("codex"), "gpt-5.6")).toBe(false);
    expect(isActiveSpendRow(row!, instanceId, "gpt-5.5")).toBe(false);
  });
});
