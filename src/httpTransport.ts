import type { RpcEndpointConfig, RpcRequest, RpcResponse, RpcTransport } from "./types.js";

export class HttpRpcTransport implements RpcTransport {
  async request<T>(endpoint: RpcEndpointConfig, body: RpcRequest, signal?: AbortSignal): Promise<RpcResponse<T>> {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...endpoint.headers
      },
      body: JSON.stringify(body),
      signal
    });

    if (!response.ok) {
      return {
        id: body.id,
        jsonrpc: "2.0",
        error: {
          code: response.status,
          message: `HTTP ${response.status} from ${endpoint.url}`
        }
      };
    }

    return (await response.json()) as RpcResponse<T>;
  }
}
