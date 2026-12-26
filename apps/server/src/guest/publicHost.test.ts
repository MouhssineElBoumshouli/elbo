import { assert, it } from "@effect/vitest";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";
import * as HttpServer from "effect/http/HttpServer";
import * as NetAddress from "effect/net/NetAddress";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as SqlClient from "effect/sql/SqlClient";

import { CloudManagedEndpointRuntime } from "../cloud/ManagedEndpointRuntime.ts";
import * as SqlitePersistence from "../persistence/Sqlite.ts";
import { GuestPublicHost, layer } from "./publicHost.ts";

const encoder = new TextEncoder();
const READY_STATUS = JSON.stringify({
  BackendState: "Running",
  Self: { DNSName: "laptop.tail1234.ts.net.", CapMap: { https: null, funnel: null } },
});

const storeInvite = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const payload = JSON.stringify({
    guestShare: {
      id: "g1",
      host: "laptop.tail1234.ts.net:8443",
      expiresAt: "2099-01-01T00:00:00Z",
    },
  });
  yield* sql`
    INSERT INTO orchestration_v2_projection_threads
      (thread_id, project_id, title, default_provider, runtime_mode, interaction_mode,
       created_at, updated_at, payload_json)
    VALUES ('t1', 'p1', 'Chat', 'codex', 'full-access', 'default', '', '', ${payload})
  `;
});

// A fake `tailscale`: never the real CLI, so no test can publish anything.
function testLayer(input: {
  readonly status: string;
  readonly connectHostname?: string;
  readonly failsAt?: number;
  /** An invite from before a restart, still open. */
  readonly openInvite?: boolean;
}) {
  const calls: Array<ReadonlyArray<string>> = [];
  const spawner = ChildProcessSpawner.make((command) => {
    const { args } = command as unknown as { readonly args: ReadonlyArray<string> };
    calls.push(args);
    const failed = funnelCalls(calls).length === input.failsAt && args[0] === "funnel";
    const code = ChildProcessSpawner.ExitCode(failed ? 1 : 0);
    const stdout = args[0] === "status" ? input.status : "";
    return Effect.succeed(
      ChildProcessSpawner.makeHandle({
        pid: ChildProcessSpawner.ProcessId(1),
        exitCode: Effect.succeed(code),
        exitStatus: Effect.succeed({ _tag: "Exited", code }),
        isRunning: Effect.succeed(false),
        kill: () => Effect.void,
        unref: Effect.succeed(Effect.void),
        stdin: Sink.drain,
        stdout: Stream.make(encoder.encode(stdout)),
        stderr: Stream.empty,
        all: Stream.empty,
        getInputFd: () => Sink.drain,
        getOutputFd: () => Stream.empty,
      }),
    );
  });
  const dependencies = Layer.mergeAll(
    Layer.succeed(ChildProcessSpawner.ChildProcessSpawner, spawner),
    Layer.succeed(HostProcess.Platform, "linux"),
    Layer.mock(HttpServer.HttpServer)({
      address: NetAddress.inetAddressFromIpStringUnsafe("127.0.0.1", 3773),
    }),
    Layer.mock(CloudManagedEndpointRuntime)({
      inspectConnector: Effect.succeed(
        input.connectHostname === undefined
          ? null
          : {
              pid: 1,
              readyConnections: 1,
              hostname: input.connectHostname,
              origin: null,
              protocol: "http2",
              connectedOrConfiguredAt: Effect.succeed(0),
            },
      ),
    }),
    (input.openInvite === true ? Layer.effectDiscard(storeInvite) : Layer.empty).pipe(
      Layer.provideMerge(SqlitePersistence.layerMemory),
    ),
  );
  return { calls, layer: layer.pipe(Layer.provide(dependencies)) };
}

const funnelCalls = (calls: ReadonlyArray<ReadonlyArray<string>>) =>
  calls.filter((args) => args[0] === "funnel");

it.effect("keeps T3 Connect first and never runs tailscale while it has a hostname", () => {
  const { calls, layer } = testLayer({ status: READY_STATUS, connectHostname: "env.t3.test" });
  return Effect.gen(function* () {
    const publicHost = yield* GuestPublicHost;
    assert.equal(yield* publicHost.ensure, "env.t3.test");
    assert.isTrue(yield* publicHost.serves("env.t3.test"));
    assert.deepEqual(calls, []);
  }).pipe(Effect.provide(layer));
});

it.effect("publishes only the guest paths on 8443, then answers from its cache", () => {
  const { calls, layer } = testLayer({ status: READY_STATUS });
  return Effect.gen(function* () {
    const publicHost = yield* GuestPublicHost;
    assert.equal(yield* publicHost.ensure, "laptop.tail1234.ts.net:8443");
    const published = funnelCalls(calls);
    assert.equal(published.length, 6);
    assert.deepEqual(published[0], [
      "funnel",
      "--bg",
      "--https=8443",
      "--set-path=/guest",
      "http://127.0.0.1:3773/guest",
    ]);
    assert.isTrue(published.every((args) => args.includes("--https=8443")));

    const before = calls.length;
    assert.isTrue(yield* publicHost.serves("laptop.tail1234.ts.net:8443"));
    assert.isFalse(yield* publicHost.serves("other.tail1234.ts.net:8443"));
    // A second invite on the same port publishes nothing again.
    yield* publicHost.ensure;
    assert.equal(funnelCalls(calls.slice(before)).length, 0);
  }).pipe(Effect.provide(layer));
});

it.effect("refuses with the first missing requirement and publishes nothing", () => {
  const { calls, layer } = testLayer({
    status: JSON.stringify({
      BackendState: "Running",
      Self: { DNSName: "laptop.tail1234.ts.net.", CapMap: { https: null } },
    }),
  });
  return Effect.gen(function* () {
    const error = yield* Effect.flip((yield* GuestPublicHost).ensure);
    assert.equal(error.reason, "tailscale_funnel_off");
    assert.deepEqual(funnelCalls(calls), []);
  }).pipe(Effect.provide(layer));
});

it.effect("turns the paths off once no open invite uses Funnel", () => {
  const { calls, layer } = testLayer({ status: READY_STATUS });
  return Effect.gen(function* () {
    const publicHost = yield* GuestPublicHost;
    yield* publicHost.ensure;
    const before = calls.length;
    // No share was stored: once the grace for storing it passes, the check turns Funnel off.
    yield* TestClock.adjust("90 seconds");
    const turnedOff = funnelCalls(calls.slice(before));
    assert.equal(turnedOff.length, 6);
    assert.deepEqual(turnedOff[0], ["funnel", "--https=8443", "--set-path=/guest", "off"]);
    assert.isFalse(yield* publicHost.serves("laptop.tail1234.ts.net:8443"));
  }).pipe(Effect.provide(layer));
});

it.effect("a half-finished start is taken down, and the next invite starts it again", () => {
  const { calls, layer } = testLayer({ status: READY_STATUS, failsAt: 2 });
  return Effect.gen(function* () {
    const publicHost = yield* GuestPublicHost;
    yield* Effect.flip(publicHost.ensure);
    assert.equal(calls.filter((args) => args.at(-1) === "off").length, 6);
    const before = calls.length;
    assert.equal(yield* publicHost.ensure, "laptop.tail1234.ts.net:8443");
    assert.equal(funnelCalls(calls.slice(before)).length, 6);
  }).pipe(Effect.provide(layer));
});

it.effect("an open invite works again after a restart whose first try failed", () => {
  const { calls, layer } = testLayer({ status: READY_STATUS, failsAt: 2, openInvite: true });
  return Effect.gen(function* () {
    const publicHost = yield* GuestPublicHost;
    yield* TestClock.adjust("1 second");
    assert.isAbove(funnelCalls(calls).length, 0);
    const before = calls.length;
    yield* TestClock.adjust("30 seconds");
    assert.isTrue(calls.slice(before).some((args) => args.includes("--set-path=/guest")));
    assert.isTrue(yield* publicHost.serves("laptop.tail1234.ts.net:8443"));
  }).pipe(Effect.provide(layer));
});

it.effect("quitting takes the paths down at once when no invite is open", () => {
  const { calls, layer } = testLayer({ status: READY_STATUS });
  return Effect.gen(function* () {
    yield* Effect.flatMap(GuestPublicHost, (publicHost) => publicHost.ensure).pipe(
      Effect.provide(layer),
    );
    assert.equal(calls.filter((args) => args.at(-1) === "off").length, 6);
  });
});
