import type { EndpointMetrics, RpcEndpointConfig } from "./types.js";

const DEFAULT_WEIGHT = 1;
const DEFAULT_LATENCY_MS = 250;
const BACKOFF_MS = [1_000, 5_000, 15_000, 60_000];

export class EndpointHealthStore {
  private readonly metrics = new Map<string, EndpointMetrics>();
  private readonly now: () => number;

  constructor(endpoints: RpcEndpointConfig[], now: () => number = Date.now) {
    if (endpoints.length === 0) {
      throw new Error("At least one RPC endpoint is required");
    }
    this.now = now;
    for (const endpoint of endpoints) {
      this.metrics.set(endpoint.url, {
        url: endpoint.url,
        label: endpoint.label ?? endpoint.url,
        weight: endpoint.weight ?? DEFAULT_WEIGHT,
        inFlight: 0,
        successes: 0,
        failures: 0,
        consecutiveFailures: 0,
        averageLatencyMs: DEFAULT_LATENCY_MS
      });
    }
  }

  all(): EndpointMetrics[] {
    return [...this.metrics.values()].map((metric) => ({ ...metric }));
  }

  acquire(): EndpointMetrics {
    const now = this.now();
    const candidates = [...this.metrics.values()].filter((metric) => !metric.disabledUntil || metric.disabledUntil <= now);
    const pool = candidates.length > 0 ? candidates : [...this.metrics.values()];
    const selected = pool.sort((a, b) => this.score(b) - this.score(a))[0];
    selected.inFlight += 1;
    selected.lastUsedAt = now;
    return { ...selected };
  }

  release(url: string, result: { ok: boolean; latencyMs: number; error?: string }): void {
    const metric = this.require(url);
    metric.inFlight = Math.max(0, metric.inFlight - 1);
    metric.averageLatencyMs = this.ewma(metric.averageLatencyMs, result.latencyMs);

    if (result.ok) {
      metric.successes += 1;
      metric.consecutiveFailures = 0;
      metric.disabledUntil = undefined;
      metric.lastError = undefined;
      return;
    }

    metric.failures += 1;
    metric.consecutiveFailures += 1;
    metric.lastError = result.error;
    const backoff = BACKOFF_MS[Math.min(metric.consecutiveFailures - 1, BACKOFF_MS.length - 1)];
    metric.disabledUntil = this.now() + backoff;
  }

  private score(metric: EndpointMetrics): number {
    const reliability = (metric.successes + 1) / (metric.successes + metric.failures + 2);
    const latencyPenalty = 1 / Math.max(1, metric.averageLatencyMs);
    const loadPenalty = 1 / (metric.inFlight + 1);
    const failurePenalty = 1 / (metric.consecutiveFailures + 1);
    return metric.weight * reliability * latencyPenalty * loadPenalty * failurePenalty;
  }

  private ewma(previous: number, next: number): number {
    return Math.round(previous * 0.7 + next * 0.3);
  }

  private require(url: string): EndpointMetrics {
    const metric = this.metrics.get(url);
    if (!metric) {
      throw new Error(`Unknown RPC endpoint: ${url}`);
    }
    return metric;
  }
}
