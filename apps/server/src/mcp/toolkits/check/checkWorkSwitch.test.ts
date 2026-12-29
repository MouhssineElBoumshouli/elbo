import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import { expect, it } from "@effect/vitest";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as McpSchema from "effect/ai/McpSchema";
import * as Tool from "effect/ai/Tool";
import * as Toolkit from "effect/ai/Toolkit";
import * as HttpBody from "effect/http/HttpBody";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpRouter from "effect/http/HttpRouter";

import * as ServerEnvironment from "../../../environment/ServerEnvironment.ts";
import { descriptorOf } from "../../../peer/PeerLinks.testkit.ts";
import * as ServerSettings from "../../../serverSettings.ts";
import * as McpHttpServer from "../../McpHttpServer.ts";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import * as McpSessionRegistry from "../../McpSessionRegistry.ts";
import * as McpToolAccess from "../../McpToolAccess.ts";

const descriptor = descriptorOf(EnvironmentId.make("environment-check-switch"), "Check switch");
const layerSessionRegistry = McpSessionRegistry.layer.pipe(
  Layer.provide(
    Layer.succeed(ServerEnvironment.ServerEnvironment, {
      getEnvironmentId: Effect.succeed(descriptor.environmentId),
      getDescriptor: Effect.succeed(descriptor),
    }),
  ),
  Layer.provide(NodeCrypto.layer),
);

const LookToolkit = Toolkit.make(
  Tool.make("look", { description: "Looks.", success: Schema.Struct({}) }).annotate(
    McpSchema.EnabledWhen,
    McpInvocationContext.hiddenWhileCheckWorkOff,
  ),
);
const layerLook = McpHttpServer.toolkitRegistration(
  LookToolkit,
  McpToolAccess.toLayer(LookToolkit, { look: McpToolAccess.reads(() => Effect.succeed({})) }),
);

const readTools = Schema.decodeUnknownEffect(
  Schema.Struct({
    result: Schema.Struct({ tools: Schema.Array(Schema.Struct({ name: Schema.String })) }),
  }),
);

it.effect("the checking tools leave the list as soon as the person turns the setting off", () =>
  Effect.scoped(
    Effect.gen(function* () {
      const registryContext = yield* Layer.build(layerSessionRegistry);
      const issued = yield* Context.get(
        registryContext,
        McpSessionRegistry.McpSessionRegistry,
      ).issue({
        threadId: ThreadId.make("thread-check-switch"),
        providerInstanceId: ProviderInstanceId.make("claudeAgent"),
        capabilities: new Set(["orchestration"]),
      });
      const settingsContext = yield* Layer.build(ServerSettings.layerTest());
      const settings = Context.get(settingsContext, ServerSettings.ServerSettingsService);
      yield* HttpRouter.serve(
        McpHttpServer.layerMcpTransport(layerLook).pipe(
          Layer.provide(Layer.succeedContext(settingsContext)),
          Layer.provide(Layer.succeedContext(registryContext)),
        ),
        { disableListenLog: true, disableLogger: true },
      ).pipe(Layer.build);

      const httpClient = yield* HttpClient.HttpClient;
      const headers = {
        accept: "application/json, text/event-stream",
        authorization: issued.config.authorizationHeader,
      };
      const initialize = yield* httpClient.post("/mcp", {
        headers,
        body: HttpBody.text(
          `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"probe","version":"1.0.0"}}}`,
          "application/json",
        ),
      });
      const listed = httpClient
        .post("/mcp", {
          headers: {
            ...headers,
            "mcp-session-id": initialize.headers["mcp-session-id"]!,
            "mcp-protocol-version": "2025-06-18",
          },
          body: HttpBody.text(`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`, "application/json"),
        })
        .pipe(
          Effect.flatMap((response) => response.json),
          Effect.flatMap(readTools),
          Effect.map(({ result }) => result.tools.map(({ name }) => name)),
        );

      expect(yield* listed).toEqual(["look"]);
      yield* settings.updateSettings({ agentsCheckTheirWork: false });
      expect(yield* listed).toEqual([]);
    }),
  ).pipe(Effect.provide(NodeHttpServer.layerTest)),
);
