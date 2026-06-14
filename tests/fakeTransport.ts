import type { RpcEndpointConfig, RpcRequest, RpcResponse, RpcTransport } from "../src/types.js";

export type FakeRoute = (body: RpcRequest, endpoint: RpcEndpointConfig) => RpcResponse | Promise<RpcResponse>;

export class FakeTransport implements RpcTransport {
  readonly calls: Array<{ endpoint: string; method: string }> = [];
  private readonly routes = new Map<string, FakeRoute[]>();

  enqueue(endpoint: string, route: FakeRoute): this {
    const routes = this.routes.get(endpoint) ?? [];
    routes.push(route);
    this.routes.set(endpoint, routes);
    return this;
  }

  async request<T>(endpoint: RpcEndpointConfig, body: RpcRequest): Promise<RpcResponse<T>> {
    this.calls.push({ endpoint: endpoint.url, method: body.method });
    const routes = this.routes.get(endpoint.url) ?? [];
    const route = routes.shift();
    if (!route) {
      return {
        id: body.id,
        jsonrpc: "2.0",
        error: { code: 500, message: `No fake route for ${endpoint.url}` }
      };
    }
    return (await route(body, endpoint)) as RpcResponse<T>;
  }
}

export function ok<T>(result: T): RpcResponse<T> {
  return { id: 1, jsonrpc: "2.0", result };
}

export function fail(code: number, message: string): RpcResponse {
  return { id: 1, jsonrpc: "2.0", error: { code, message } };
}
