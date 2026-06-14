import { EndpointHealthStore } from "./metrics.js";
import { HttpRpcTransport } from "./httpTransport.js";
import type {
  EndpointMetrics,
  ObservabilitySink,
  ResilientRpcOptions,
  RetryPolicy,
  RpcFailure,
  RpcRequest,
  RpcTransport
} from "./types.js";

class StopRetryingRpcError extends Error {}

const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 4,
  timeoutMs: 4_000,
  baseDelayMs: 150,
  maxDelayMs: 1_500,
  retryableErrorCodes: [-32005, -32002, 408, 425, 429, 500, 502, 503, 504]
};

export class ResilientRpcClient {
  private requestId = 1;
  private readonly health: EndpointHealthStore;
  private readonly transport: RpcTransport;
  private readonly policy: RetryPolicy;
  private readonly observability?: ObservabilitySink;
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: ResilientRpcOptions) {
    this.now = options.now ?? Date.now;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.health = new EndpointHealthStore(options.endpoints, this.now);
    this.transport = options.transport ?? new HttpRpcTransport();
    this.policy = { ...DEFAULT_RETRY_POLICY, ...options.retryPolicy };
    this.observability = options.observability;
  }

  endpointMetrics(): EndpointMetrics[] {
    return this.health.all();
  }

  async call<T = unknown>(method: string, params: unknown[] = []): Promise<T> {
    let lastError: Error | undefined;
    let previousUrl: string | undefined;

    for (let attempt = 1; attempt <= this.policy.maxAttempts; attempt += 1) {
      const endpoint = this.health.acquire();
      if (previousUrl && previousUrl !== endpoint.url) {
        this.observability?.emit({ type: "rpc_failover", method, from: previousUrl, to: endpoint.url });
      }
      previousUrl = endpoint.url;

      const startedAt = this.now();
      const body: RpcRequest = {
        id: this.requestId++,
        jsonrpc: "2.0",
        method,
        params
      };

      try {
        const response = await this.withTimeout(endpoint.url, body);
        const latencyMs = this.now() - startedAt;

        if ("error" in response) {
          const error = this.toError(response);
          this.health.release(endpoint.url, { ok: false, latencyMs, error: error.message });
          this.emitAttempt(method, endpoint.url, startedAt, latencyMs, false, error.message);
          lastError = error;
          if (!this.isRetryable(response.error.code) || attempt === this.policy.maxAttempts) {
            throw new StopRetryingRpcError(error.message);
          }
        } else {
          this.health.release(endpoint.url, { ok: true, latencyMs });
          this.emitAttempt(method, endpoint.url, startedAt, latencyMs, true);
          return response.result as T;
        }
      } catch (error) {
        const latencyMs = this.now() - startedAt;
        const normalized = error instanceof Error ? error : new Error(String(error));
        if (normalized instanceof StopRetryingRpcError) {
          throw new Error(normalized.message);
        }
        this.health.release(endpoint.url, { ok: false, latencyMs, error: normalized.message });
        this.emitAttempt(method, endpoint.url, startedAt, latencyMs, false, normalized.message);
        lastError = normalized;
        if (attempt === this.policy.maxAttempts) {
          throw normalized;
        }
      }

      await this.sleep(this.backoff(attempt));
    }

    throw lastError ?? new Error(`RPC method ${method} failed`);
  }

  private async withTimeout<T>(endpointUrl: string, body: RpcRequest) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.policy.timeoutMs);
    try {
      return await this.transport.request<T>({ url: endpointUrl }, body, controller.signal);
    } finally {
      clearTimeout(timeout);
    }
  }

  private backoff(attempt: number): number {
    const exponential = this.policy.baseDelayMs * 2 ** (attempt - 1);
    return Math.min(this.policy.maxDelayMs, exponential);
  }

  private isRetryable(code: number): boolean {
    return this.policy.retryableErrorCodes.includes(code);
  }

  private toError(response: RpcFailure): Error {
    return new Error(`RPC ${response.error.code}: ${response.error.message}`);
  }

  private emitAttempt(method: string, endpoint: string, startedAt: number, latencyMs: number, ok: boolean, error?: string): void {
    this.observability?.emit({
      type: "rpc_attempt",
      method,
      attempt: {
        endpoint,
        startedAt,
        latencyMs,
        ok,
        error
      }
    });
  }
}
