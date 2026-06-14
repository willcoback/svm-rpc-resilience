export type RpcEndpointConfig = {
  url: string;
  weight?: number;
  label?: string;
  headers?: Record<string, string>;
};

export type RpcRequest = {
  id: string | number;
  jsonrpc: "2.0";
  method: string;
  params?: unknown[];
};

export type RpcSuccess<T = unknown> = {
  id: string | number;
  jsonrpc: "2.0";
  result: T;
};

export type RpcFailure = {
  id: string | number | null;
  jsonrpc: "2.0";
  error: {
    code: number;
    message: string;
    data?: unknown;
  };
};

export type RpcResponse<T = unknown> = RpcSuccess<T> | RpcFailure;

export type RpcTransport = {
  request<T>(endpoint: RpcEndpointConfig, body: RpcRequest, signal?: AbortSignal): Promise<RpcResponse<T>>;
};

export type RetryPolicy = {
  maxAttempts: number;
  timeoutMs: number;
  baseDelayMs: number;
  maxDelayMs: number;
  retryableErrorCodes: number[];
};

export type EndpointMetrics = {
  url: string;
  label: string;
  weight: number;
  inFlight: number;
  successes: number;
  failures: number;
  consecutiveFailures: number;
  averageLatencyMs: number;
  lastError?: string;
  lastUsedAt?: number;
  disabledUntil?: number;
};

export type EndpointAttempt = {
  endpoint: string;
  startedAt: number;
  latencyMs: number;
  ok: boolean;
  error?: string;
};

export type ReliabilityEvent =
  | { type: "rpc_attempt"; method: string; attempt: EndpointAttempt }
  | { type: "rpc_failover"; method: string; from: string; to: string }
  | { type: "transaction_retry"; signature?: string; reason: string; attempt: number }
  | { type: "transaction_confirmed"; signature: string; slot?: number };

export type ObservabilitySink = {
  emit(event: ReliabilityEvent): void;
};

export type ResilientRpcOptions = {
  endpoints: RpcEndpointConfig[];
  transport?: RpcTransport;
  retryPolicy?: Partial<RetryPolicy>;
  observability?: ObservabilitySink;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};

export type TransactionSendOptions = {
  maxRetries?: number;
  skipPreflight?: boolean;
  preflightCommitment?: "processed" | "confirmed" | "finalized";
};

export type SignatureStatus = {
  confirmationStatus?: "processed" | "confirmed" | "finalized";
  confirmations?: number | null;
  err?: unknown;
  slot?: number;
};

export type WalletAdapterLike = {
  publicKey?: unknown;
  signTransaction?(transaction: unknown): Promise<unknown>;
  signAllTransactions?(transactions: unknown[]): Promise<unknown[]>;
  sendTransaction?(transaction: unknown, connection: unknown, options?: unknown): Promise<string>;
};
