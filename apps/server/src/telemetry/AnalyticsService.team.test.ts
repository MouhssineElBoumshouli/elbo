import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as TestClock from "effect/testing/TestClock";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { TEAM_IDENTITY } from "@t3tools/shared/teamIdentity";

import * as ServerConfig from "../config.ts";
import * as ManagedPolicy from "../policy/ManagedPolicy.ts";
import { ElboPosthogKey } from "../team/setup/problemReportSender.ts";
import * as AnalyticsService from "./AnalyticsService.ts";

// team-layer: Elbo's build must never send usage data, whatever the environment says.
const countSends = (
  analyticsLayer: typeof AnalyticsService.layer,
  env: Record<string, unknown>,
  elbo: { readonly key: string; readonly choice?: string } = { key: "" },
) =>
  Effect.gen(function* () {
    const sent: Array<string> = [];
    const bodies: Array<unknown> = [];
    const client = HttpClient.make((request) => {
      sent.push(request.url);
      if (request.body._tag === "Uint8Array") {
        bodies.push(JSON.parse(new TextDecoder().decode(request.body.body)));
      }
      return Effect.succeed(
        HttpClientResponse.fromWeb(request, new Response(null, { status: 200 })),
      );
    });
    const runtimeLayer = analyticsLayer.pipe(
      Layer.provideMerge(
        ServerConfig.ServerConfig.layerTest(process.cwd(), { prefix: "elbo-telemetry-off-" }),
      ),
      Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown(env))),
      Layer.provide(
        Layer.mergeAll(
          Layer.succeed(HostProcess.Environment, {}),
          Layer.succeed(HostProcess.Platform, "win32"),
          Layer.succeed(HostProcess.Architecture, "x64"),
          Layer.succeed(HttpClient.HttpClient, client),
          ManagedPolicy.layerTest(),
          Layer.succeed(ElboPosthogKey, elbo.key),
        ),
      ),
    );
    yield* Effect.gen(function* () {
      if (elbo.choice !== undefined) {
        const config = yield* ServerConfig.ServerConfig;
        const fs = yield* FileSystem.FileSystem;
        yield* fs.writeFileString(
          config.settingsPath,
          JSON.stringify({ elboProblemReports: elbo.choice }),
        );
      }
      const analytics = yield* AnalyticsService.AnalyticsService;
      yield* analytics.record("server.boot.heartbeat", { threadCount: 1 });
      yield* analytics.record("elbo.setup_step_failed", {
        step: "install",
        ai: "codex",
        errorKind: "notInstalled",
        stack: "spawn C:\\Users\\sara\\club-shop\\codex.exe ENOENT",
        projectName: "club-shop",
      });
      yield* analytics.recordOwners([{ source: "device", ownerId: "a".repeat(64) }], "client");
      yield* analytics.flush;
      yield* TestClock.adjust("1 minute");
    }).pipe(Effect.provide(runtimeLayer));
    return { sent, bodies };
  });

it.layer(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer))("Elbo usage data", (it) => {
  it.effect("is off in the identity file", () =>
    Effect.sync(() => assert.isFalse(TEAM_IDENTITY.usageData)),
  );

  it.effect("sends nothing even when the environment turns telemetry on", () =>
    Effect.gen(function* () {
      const { sent } = yield* countSends(AnalyticsService.layer, {
        T3CODE_TELEMETRY_ENABLED: true,
        T3CODE_POSTHOG_KEY: "phc_test_key",
        T3CODE_POSTHOG_HOST: "http://localhost",
      });
      assert.deepStrictEqual(sent, []);
    }),
  );

  it.effect("has no built-in key or host, so even the upstream service sends nothing", () =>
    Effect.gen(function* () {
      const { sent } = yield* countSends(AnalyticsService.layerUpstream, {});
      assert.deepStrictEqual(sent, []);
    }),
  );

  it.effect("sends problem reports with no build key never, even after a yes", () =>
    Effect.gen(function* () {
      const { sent } = yield* countSends(AnalyticsService.layerElbo, {}, { key: "", choice: "on" });
      assert.deepStrictEqual(sent, []);
    }),
  );

  it.effect("sends nothing with a key before the person answers, or after a no", () =>
    Effect.gen(function* () {
      for (const choice of ["unset", "off"]) {
        const { sent } = yield* countSends(
          AnalyticsService.layerElbo,
          {},
          {
            key: "phc_test",
            choice,
          },
        );
        assert.deepStrictEqual(sent, [], choice);
      }
    }),
  );

  it.effect("after a yes, sends only problem events to Elbo's EU project, scrubbed", () =>
    Effect.gen(function* () {
      const { sent, bodies } = yield* countSends(
        AnalyticsService.layerElbo,
        {},
        {
          key: "phc_test",
          choice: "on",
        },
      );
      assert.deepStrictEqual(sent, ["https://eu.i.posthog.com/batch/"]);
      const batch = (bodies[0] as { batch: ReadonlyArray<{ event: string; properties: object }> })
        .batch;
      assert.deepStrictEqual(
        batch.map((event) => event.event),
        ["elbo.setup_step_failed"],
      );
      assert.include(batch[0]?.properties, { step: "install", stack: "spawn <path> ENOENT" });
      assert.notInclude(JSON.stringify(bodies), "sara");
      assert.notInclude(JSON.stringify(bodies), "club-shop");
    }),
  );
});
