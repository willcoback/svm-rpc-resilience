import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpRpcTransport } from "../src/httpTransport.js";

describe("HttpRpcTransport", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns JSON-RPC payloads from successful HTTP responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ id: 1, jsonrpc: "2.0", result: "ok" })
      }))
    );
    const transport = new HttpRpcTransport();

    await expect(
      transport.request({ url: "https://rpc.example", headers: { authorization: "Bearer test" } }, { id: 1, jsonrpc: "2.0", method: "getHealth" })
    ).resolves.toEqual({ id: 1, jsonrpc: "2.0", result: "ok" });
  });

  it("converts non-2xx HTTP responses into JSON-RPC errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 503
      }))
    );
    const transport = new HttpRpcTransport();

    await expect(
      transport.request({ url: "https://rpc.example" }, { id: 7, jsonrpc: "2.0", method: "getSlot" })
    ).resolves.toMatchObject({ id: 7, error: { code: 503 } });
  });
});
