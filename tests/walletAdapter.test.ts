import { describe, expect, it } from "vitest";
import { createWalletBridge, ResilientRpcClient } from "../src/index.js";
import { FakeTransport, ok } from "./fakeTransport.js";

describe("createWalletBridge", () => {
  it("uses wallet sendTransaction when available", async () => {
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://rpc.example" }],
      transport: new FakeTransport()
    });
    const bridge = createWalletBridge(
      {
        sendTransaction: async () => "wallet-signature"
      },
      rpc
    );

    await expect(bridge.signAndSend({})).resolves.toBe("wallet-signature");
  });

  it("falls back to signTransaction and RPC sendTransaction", async () => {
    const transport = new FakeTransport().enqueue("https://rpc.example", () => ok("rpc-signature"));
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://rpc.example" }],
      transport
    });
    const bridge = createWalletBridge(
      {
        signTransaction: async () => ({
          serialize: () => new Uint8Array([1, 2, 3])
        })
      },
      rpc
    );

    await expect(bridge.signAndSend({})).resolves.toBe("rpc-signature");
  });

  it("rejects wallets that cannot sign or send", async () => {
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://rpc.example" }],
      transport: new FakeTransport()
    });
    const bridge = createWalletBridge({}, rpc);

    await expect(bridge.signAndSend({})).rejects.toThrow("Wallet does not expose");
  });

  it("rejects signed transactions that cannot be serialized", async () => {
    const rpc = new ResilientRpcClient({
      endpoints: [{ url: "https://rpc.example" }],
      transport: new FakeTransport()
    });
    const bridge = createWalletBridge({ signTransaction: async () => ({}) }, rpc);

    await expect(bridge.signAndSend({})).rejects.toThrow("not serializable");
  });
});
