import { ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import { expect, it } from "vite-plus/test";
import { reserveReset } from "./resetRedemption";

it("serializes spending across windows while keeping other environments independent", () => {
  const input = { instanceId: ProviderInstanceId.make("codex") };
  const release = reserveReset("local", input);
  expect(release).toBeTypeOf("function");
  expect(reserveReset("local", { ...input, creditId: "second" })).toBeNull();
  const other = reserveReset("linked", input);
  expect(other).toBeTypeOf("function");
  other?.();
  release?.();
  const next = reserveReset("local", input);
  expect(next).toBeTypeOf("function");
  next?.();
});
