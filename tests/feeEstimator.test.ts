import { describe, expect, it } from "vitest";
import { PriorityFeeEstimator, ResilientRpcClient } from "../src/index.js";
import { FakeTransport, ok } from "./fakeTransport.js";

describe("PriorityFeeEstimator", () => {
  it("returns the median prioritization fee", async () => {
    const transport = new FakeTransport().enqueue("https://rpc.example", () =>
      ok([
        { slot: 1, prioritizationFee: 100 },
        { slot: 2, prioritizationFee: 400 },
        { slot: 3, prioritizationFee: 200 }
      ])
    );
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://rpc.example" }],
      transport
    });
    const estimator = new PriorityFeeEstimator(rpc);

    await expect(estimator.medianMicroLamports()).resolves.toBe(200);
  });

  it("returns zero when the RPC has no fee samples", async () => {
    const transport = new FakeTransport().enqueue("https://rpc.example", () => ok([]));
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://rpc.example" }],
      transport
    });

    await expect(new PriorityFeeEstimator(rpc).medianMicroLamports()).resolves.toBe(0);
  });
});
