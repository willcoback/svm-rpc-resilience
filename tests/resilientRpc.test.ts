import { describe, expect, it } from "vitest";
import { MemoryObservabilitySink, ResilientRpcClient } from "../src/index.js";
import { FakeTransport, fail, ok } from "./fakeTransport.js";

describe("ResilientRpcClient", () => {
  it("fails over from an unhealthy endpoint and returns the successful response", async () => {
    let time = 1_000;
    const transport = new FakeTransport()
      .enqueue("https://a.example", () => fail(503, "overloaded"))
      .enqueue("https://b.example", () => ok(42));
    const events = new MemoryObservabilitySink();
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://a.example" }, { url: "https://b.example" }],
      transport,
      observability: events,
      now: () => (time += 25),
      sleep: async () => undefined,
      retryPolicy: { maxAttempts: 2 }
    });

    await expect(rpc.call("getSlot")).resolves.toBe(42);
    expect(transport.calls.map((call) => call.endpoint)).toEqual(["https://a.example", "https://b.example"]);
    expect(events.events.some((event) => event.type === "rpc_failover")).toBe(true);
  });

  it("stops retrying on non-retryable RPC errors", async () => {
    const transport = new FakeTransport().enqueue("https://a.example", () => fail(-32602, "invalid params"));
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://a.example" }],
      transport,
      sleep: async () => undefined,
      retryPolicy: { maxAttempts: 4 }
    });

    await expect(rpc.call("getBalance", ["bad"])).rejects.toThrow("invalid params");
    expect(transport.calls).toHaveLength(1);
  });

  it("updates endpoint health metrics after successes and failures", async () => {
    const transport = new FakeTransport()
      .enqueue("https://a.example", () => ok("one"))
      .enqueue("https://a.example", () => fail(429, "rate limited"))
      .enqueue("https://a.example", () => ok("two"));
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://a.example" }],
      transport,
      sleep: async () => undefined,
      retryPolicy: { maxAttempts: 2 }
    });

    await rpc.call("getHealth");
    await rpc.call("getHealth");
    const [metric] = rpc.endpointMetrics();
    expect(metric.successes).toBe(2);
    expect(metric.failures).toBe(1);
    expect(metric.consecutiveFailures).toBe(0);
  });
});
