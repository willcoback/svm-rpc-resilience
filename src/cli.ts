#!/usr/bin/env node
import { ResilientRpcClient } from "./resilientRpc.js";

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) {
  args.set(process.argv[i], process.argv[i + 1]);
}

const endpoints = (args.get("--endpoints") ?? "").split(",").map((url) => url.trim()).filter(Boolean);
const samples = Number(args.get("--samples") ?? "3");

if (endpoints.length === 0) {
  console.error("Usage: svm-rpc-doctor --endpoints https://rpc-a,https://rpc-b [--samples 3]");
  process.exit(1);
}

const rpc = new ResilientRpcClient({
  endpoints: endpoints.map((url) => ({ url })),
  retryPolicy: { maxAttempts: endpoints.length }
});

for (let i = 0; i < samples; i += 1) {
  const slot = await rpc.call<number>("getSlot");
  console.log(`sample=${i + 1} slot=${slot}`);
}

console.table(rpc.endpointMetrics().map(({ url, successes, failures, consecutiveFailures, averageLatencyMs }) => ({
  url,
  successes,
  failures,
  consecutiveFailures,
  averageLatencyMs
})));
