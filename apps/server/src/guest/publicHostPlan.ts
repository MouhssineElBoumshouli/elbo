// team-layer: Elbo's public address for guest invites (team/PROJECTS_PLAN.md slice 5), pure.
// With T3 Connect off, Tailscale Funnel publishes the few paths the guest page needs.
import { GUEST_ROUTE_PREFIX, type GuestShareCreateError } from "@t3tools/contracts/guestShare";
import type { TailscaleStatus } from "@t3tools/tailscale";

/**
 * Not 443: the owner may already serve all of Elbo there privately with `tailscale serve`, and
 * Funnel on that port would publish it to the internet. Funnel allows only 443, 8443 and 10000.
 */
const GUEST_FUNNEL_PORT = 8443;

/**
 * Everything the guest page loads, and nothing else. The server answers `/guest` with the web
 * build's index.html; it loads its bundles, styles and fonts from `/assets` (the public build),
 * the icons and manifest from the root, and talks only to the guest routes.
 */
export const GUEST_FUNNEL_PATHS = [
  "/guest",
  GUEST_ROUTE_PREFIX,
  "/assets",
  "/favicon.ico",
  "/apple-touch-icon.png",
  "/manifest.webmanifest",
] as const;

export interface LocalTarget {
  /** As it goes in a URL, so IPv6 is bracketed. */
  readonly host: string;
  readonly port: number;
}

type FunnelArgs = readonly ["funnel", ...string[]];

/**
 * Funnel strips the mount from the request path and appends the rest to the target's path
 * (tailscale ipn/ipnlocal/serve.go: `http.StripPrefix` then `ProxyRequest.SetURL`), so the target
 * repeats the mount to reach the server at the same path.
 */
export const funnelOnArgs = (path: string, target: LocalTarget): FunnelArgs => [
  "funnel",
  "--bg",
  `--https=${GUEST_FUNNEL_PORT}`,
  `--set-path=${path}`,
  `http://${target.host}:${target.port}${path}`,
];

/** Names the path: without one the CLI removes every handler on the port. */
export const funnelOffArgs = (path: string): FunnelArgs => [
  "funnel",
  `--https=${GUEST_FUNNEL_PORT}`,
  `--set-path=${path}`,
  "off",
];

const funnelHost = (magicDnsName: string) => `${magicDnsName}:${GUEST_FUNNEL_PORT}`;

/** Connect hostnames carry no port, so a share on this port went through Funnel. */
export const isFunnelHost = (host: string) => host.endsWith(`:${GUEST_FUNNEL_PORT}`);

export type TailscaleFailure = Extract<GuestShareCreateError["reason"], `tailscale_${string}`>;

/** What asking `tailscale status --json` gave. */
export type TailscaleProbe =
  | { readonly _tag: "status"; readonly status: TailscaleStatus }
  | { readonly _tag: "failed"; readonly failure: TailscaleFailure };

/** A failed `tailscale` command, as far as the plan needs it. */
export interface TailscaleCommandFailure {
  readonly _tag: string;
  readonly stderrDiagnostic?: string | undefined;
}

/** A spawn failure means no `tailscale` on PATH; the CLI's own answers name a stopped daemon. */
export function tailscaleFailureOf(error: TailscaleCommandFailure): TailscaleFailure {
  if (error._tag === "TailscaleCommandSpawnError") return "tailscale_missing";
  if (error.stderrDiagnostic === "not-running" || error.stderrDiagnostic === "not-logged-in") {
    return "tailscale_stopped";
  }
  return "tailscale_failed";
}

export type FunnelPlan =
  | { readonly ok: true; readonly host: string }
  | { readonly ok: false; readonly failure: TailscaleFailure };

/**
 * Each requirement in order, so the owner fixes one thing at a time. A capability the CLI does not
 * report (`null`, older CLI) is tried rather than refused.
 */
export function funnelPlan(probe: TailscaleProbe): FunnelPlan {
  if (probe._tag === "failed") return { ok: false, failure: probe.failure };
  const { status } = probe;
  if (status.running === false || status.magicDnsName === null) {
    return { ok: false, failure: "tailscale_stopped" };
  }
  if (status.httpsServeEnabled === false) return { ok: false, failure: "tailscale_https_off" };
  if (status.funnelEnabled === false) return { ok: false, failure: "tailscale_funnel_off" };
  return { ok: true, host: funnelHost(status.magicDnsName) };
}

/** A thread's current share as the projection stores it. */
export interface StoredShare {
  readonly host: string | null;
  readonly expiresAt: string | null;
  readonly archived: boolean;
}

/** Shares a guest could still open through Funnel. */
export const openFunnelShares = (shares: ReadonlyArray<StoredShare>, nowMs: number) =>
  shares.filter(
    (share) =>
      !share.archived &&
      share.host !== null &&
      isFunnelHost(share.host) &&
      share.expiresAt !== null &&
      Date.parse(share.expiresAt) > nowMs,
  ).length;

/**
 * Funnel stays on while a share can use it. `published` is what this server last did, so a
 * restart with shares open turns it on again for the server's new port.
 */
export function funnelAction(input: {
  readonly openShares: number;
  readonly published: boolean;
}): "on" | "off" | "none" {
  if (input.openShares > 0 && !input.published) return "on";
  if (input.openShares === 0 && input.published) return "off";
  return "none";
}
