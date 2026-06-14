# SVM RPC Resilience SDK

A small TypeScript SDK for Solana applications that need RPC failover, transaction retry safety, fee estimation, wallet-adapter compatibility, diagnostics, and observable endpoint health.

This was built for the Superteam Ukraine bounty: **Build SDK that improves RPC and transaction reliability for Solana dApps**.

## What It Does

- Routes JSON-RPC calls across multiple endpoints with health scoring.
- Automatically fails over when an RPC returns retryable errors such as `429`, `503`, or common Solana overload codes.
- Tracks latency, success rate, failure streaks, and in-flight load per endpoint.
- Sends transactions with confirmation polling, retry events, and blockhash refresh hints.
- Estimates median priority fees from `getRecentPrioritizationFees`.
- Bridges wallet-adapter style objects through `sendTransaction` or `signTransaction`.
- Emits structured reliability events that can be shipped to OpenTelemetry, Datadog, logs, or a custom sink.
- Ships a diagnostics CLI: `svm-rpc-doctor`.

## Install

```bash
npm install
npm run build
npm test
```

## Quickstart

```ts
import { ConsoleObservabilitySink, ResilientRpcClient } from "@will/svm-rpc-resilience";

const rpc = new ResilientRpcClient({
  endpoints: [
    { url: "https://api.mainnet-beta.solana.com", label: "public-rpc" },
    { url: "https://your-private-rpc.example", label: "private-rpc", weight: 2 }
  ],
  observability: new ConsoleObservabilitySink()
});

const slot = await rpc.call<number>("getSlot");
console.log(slot);
console.table(rpc.endpointMetrics());
```

## Transaction Send And Confirm

```ts
import { ResilientRpcClient, TransactionManager } from "@will/svm-rpc-resilience";

const rpc = new ResilientRpcClient({
  endpoints: [{ url: "https://api.mainnet-beta.solana.com" }]
});

const signature = await new TransactionManager(rpc).sendAndConfirm({
  serializedTransaction: "BASE64_SIGNED_TRANSACTION",
  options: {
    maxRetries: 3,
    preflightCommitment: "confirmed"
  }
});

console.log(signature);
```

## Wallet Adapter Bridge

```ts
import { createWalletBridge, ResilientRpcClient } from "@will/svm-rpc-resilience";

const rpc = new ResilientRpcClient({
  endpoints: [{ url: "https://api.mainnet-beta.solana.com" }]
});

const bridge = createWalletBridge(walletAdapter, rpc);
const signature = await bridge.signAndSend(transaction);
```

The bridge accepts wallets that expose either `sendTransaction` or `signTransaction`. This keeps the SDK compatible with modular Solana clients while avoiding a hard runtime dependency on a specific wallet package.

## Diagnostics CLI

```bash
npx svm-rpc-doctor --endpoints https://api.mainnet-beta.solana.com,https://rpc.ankr.com/solana --samples 3
```

The CLI samples `getSlot`, then prints endpoint success/failure and latency metrics.

## Bounty Criteria Mapping

**Correctness:** Unit tests cover endpoint failover, non-retryable errors, transaction retries, priority fee estimation, and wallet bridge behavior.

**Resilience Quality:** The health store combines weighted endpoint preference, latency EWMA, success ratio, in-flight requests, and failure backoff. Failed endpoints are cooled down and traffic shifts to healthier peers.

**Developer Experience:** The public API is intentionally small: `ResilientRpcClient`, `TransactionManager`, `PriorityFeeEstimator`, and `createWalletBridge`.

**Test Coverage and Simulations:** Tests use a deterministic fake transport to simulate rate limits, dropped transactions, RPC overload, chain errors, and successful confirmations.

## Notes

The package declares `@solana/web3.js` v2/v3 as an optional peer dependency because the SDK operates at the JSON-RPC and wallet-adapter boundary. That keeps the reliability layer usable with modular Solana client setups while staying compatible with applications that already own transaction construction.
