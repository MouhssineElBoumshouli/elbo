import type { TailscaleStatus } from "@t3tools/tailscale";
import { describe, expect, it } from "vite-plus/test";

import {
  funnelAction,
  funnelOffArgs,
  funnelOnArgs,
  funnelPlan,
  GUEST_FUNNEL_PATHS,
  isFunnelHost,
  openFunnelShares,
  tailscaleFailureOf,
} from "./publicHostPlan.ts";

const status = (overrides: Partial<TailscaleStatus> = {}): TailscaleStatus => ({
  running: true,
  magicDnsName: "laptop.tail1234.ts.net",
  tailnetIpv4Addresses: ["100.100.1.2"],
  httpsServeEnabled: true,
  funnelEnabled: true,
  ...overrides,
});

describe("funnel arguments", () => {
  it("publishes one path on 8443 and repeats it in the target, since Funnel strips the mount", () => {
    expect(funnelOnArgs("/api/guest", { host: "127.0.0.1", port: 3773 })).toEqual([
      "funnel",
      "--bg",
      "--https=8443",
      "--set-path=/api/guest",
      "http://127.0.0.1:3773/api/guest",
    ]);
  });

  it("turns off only the named path on 8443", () => {
    expect(funnelOffArgs("/guest")).toEqual(["funnel", "--https=8443", "--set-path=/guest", "off"]);
  });

  it("publishes the guest page, its routes and its static files, never the app root", () => {
    expect(GUEST_FUNNEL_PATHS).toContain("/guest");
    expect(GUEST_FUNNEL_PATHS).toContain("/api/guest");
    expect(GUEST_FUNNEL_PATHS).toContain("/assets");
    expect(GUEST_FUNNEL_PATHS).not.toContain("/");
    expect(
      GUEST_FUNNEL_PATHS.some((path) => path.startsWith("/api/") && path !== "/api/guest"),
    ).toBe(false);
  });
});

describe("funnelPlan", () => {
  it("names the Funnel host with its port", () => {
    expect(funnelPlan({ _tag: "status", status: status() })).toEqual({
      ok: true,
      host: "laptop.tail1234.ts.net:8443",
    });
  });

  it("checks each requirement in order", () => {
    expect(funnelPlan({ _tag: "failed", failure: "tailscale_missing" })).toEqual({
      ok: false,
      failure: "tailscale_missing",
    });
    const failureOf = (overrides: Partial<TailscaleStatus>) => {
      const plan = funnelPlan({ _tag: "status", status: status(overrides) });
      return plan.ok ? null : plan.failure;
    };
    expect(failureOf({ running: false, httpsServeEnabled: false })).toBe("tailscale_stopped");
    expect(failureOf({ magicDnsName: null })).toBe("tailscale_stopped");
    expect(failureOf({ httpsServeEnabled: false, funnelEnabled: false })).toBe(
      "tailscale_https_off",
    );
    expect(failureOf({ funnelEnabled: false })).toBe("tailscale_funnel_off");
  });

  it("tries when the CLI reports no capabilities or no backend state", () => {
    expect(
      funnelPlan({
        _tag: "status",
        status: status({ running: null, httpsServeEnabled: null, funnelEnabled: null }),
      }).ok,
    ).toBe(true);
  });
});

describe("tailscaleFailureOf", () => {
  it("reads a missing CLI, a stopped daemon and anything else", () => {
    expect(tailscaleFailureOf({ _tag: "TailscaleCommandSpawnError" })).toBe("tailscale_missing");
    expect(
      tailscaleFailureOf({ _tag: "TailscaleCommandExitError", stderrDiagnostic: "not-running" }),
    ).toBe("tailscale_stopped");
    expect(
      tailscaleFailureOf({ _tag: "TailscaleCommandExitError", stderrDiagnostic: "not-logged-in" }),
    ).toBe("tailscale_stopped");
    expect(tailscaleFailureOf({ _tag: "TailscaleCommandTimeoutError" })).toBe("tailscale_failed");
    expect(tailscaleFailureOf({ _tag: "TailscaleStatusParseError" })).toBe("tailscale_failed");
  });
});

describe("when Funnel is on", () => {
  const now = Date.parse("2026-12-21T12:00:00.000Z");
  const share = {
    host: "laptop.tail1234.ts.net:8443",
    expiresAt: "2026-12-22T12:00:00.000Z",
    archived: false,
  };

  it("tells Funnel hosts from Connect hostnames", () => {
    expect(isFunnelHost("laptop.tail1234.ts.net:8443")).toBe(true);
    expect(isFunnelHost("env.t3.dev")).toBe(false);
  });

  it("counts only unexpired, unarchived shares on Funnel", () => {
    expect(
      openFunnelShares(
        [
          share,
          { ...share, expiresAt: "2026-12-21T11:59:59.000Z" },
          { ...share, archived: true },
          { ...share, host: "env.t3.dev" },
          { ...share, host: null },
        ],
        now,
      ),
    ).toBe(1);
  });

  it("stays on while a share can use it, and turns on again after a restart", () => {
    expect(funnelAction({ openShares: 1, published: false })).toBe("on");
    expect(funnelAction({ openShares: 1, published: true })).toBe("none");
    expect(funnelAction({ openShares: 0, published: true })).toBe("off");
    expect(funnelAction({ openShares: 0, published: false })).toBe("none");
  });
});
