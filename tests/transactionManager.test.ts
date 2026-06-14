import { describe, expect, it } from "vitest";
import { MemoryObservabilitySink, ResilientRpcClient, TransactionManager } from "../src/index.js";
import { FakeTransport, fail, ok } from "./fakeTransport.js";

describe("TransactionManager", () => {
  it("resends after a dropped transaction and confirms the second signature", async () => {
    const transport = new FakeTransport()
      .enqueue("https://rpc.example", () => ok("sig-one"))
      .enqueue("https://rpc.example", () => ok({ value: [null] }))
      .enqueue("https://rpc.example", () => ok({ blockhash: "fresh" }))
      .enqueue("https://rpc.example", () => ok("sig-two"))
      .enqueue("https://rpc.example", () => ok({ value: [{ confirmationStatus: "confirmed", slot: 99 }] }));
    const events = new MemoryObservabilitySink();
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://rpc.example" }],
      transport,
      sleep: async () => undefined,
      retryPolicy: { maxAttempts: 1 }
    });
    const manager = new TransactionManager(rpc, events, (ms) => new Promise((resolve) => setTimeout(resolve, ms)));

    await expect(
      manager.sendAndConfirm({
        serializedTransaction: "base64tx",
        confirmationTimeoutMs: 1,
        pollIntervalMs: 2,
        options: { maxRetries: 2 }
      })
    ).resolves.toBe("sig-two");
    expect(events.events.some((event) => event.type === "transaction_retry")).toBe(true);
    expect(events.events.some((event) => event.type === "transaction_confirmed")).toBe(true);
  });

  it("throws when the chain reports a transaction error", async () => {
    const transport = new FakeTransport()
      .enqueue("https://rpc.example", () => ok("sig-bad"))
      .enqueue("https://rpc.example", () => ok({ value: [{ err: { InstructionError: [0, "Custom"] } }] }));
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://rpc.example" }],
      transport,
      sleep: async () => undefined,
      retryPolicy: { maxAttempts: 1 }
    });
    const manager = new TransactionManager(rpc, undefined, async () => undefined);

    await expect(
      manager.sendAndConfirm({
        serializedTransaction: "base64tx",
        confirmationTimeoutMs: 10,
        pollIntervalMs: 0,
        options: { maxRetries: 1 }
      })
    ).rejects.toThrow("InstructionError");
  });
});
