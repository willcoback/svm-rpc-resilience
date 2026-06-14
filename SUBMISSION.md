# Superteam Build SDK Bounty Submission Notes

## Current Decision

Execute the **Build SDK that improves RPC and transaction reliability for Solana dApps** bounty instead of the TIPF or Hobba bounties.

## Why This Target

- Platform: Superteam Earn
- Sponsor: Superteam Ukraine
- Sponsor verification: true in listing metadata
- Token: USDC
- Prize pool: 1,000 USDC
- Prize split: 700 USDC first, 300 USDC second
- Submission count at validation: 5
- Deadline: 2026-06-16T20:59:59.999Z
- User capital required: none

## Why TIPF Was Downgraded

TIPF has a large prize pool and many prize spots, but the sponsor is not verified in listing metadata and the task explicitly values active participation in the TIPF mining game plus guild creation. That may require wallet/dApp interaction. Do not proceed with TIPF unless the user explicitly accepts that external dApp risk.

## Why Hobba Was Downgraded

Hobba has a verified sponsor and strong prize pool, but the listing requires depositing at least 1 SOL and running real positions. Do not proceed unless the user explicitly approves the exact capital, protocol, and wallet actions.

## Project Built

Local path:

`projects/2026-06-14-superteam-rpc-resilience-sdk`

Package:

`@will/svm-rpc-resilience`

Core features:

- Multi-endpoint JSON-RPC health scoring and failover
- Retry policy for retryable Solana/RPC overload errors
- Endpoint metrics: latency, failures, consecutive failures, in-flight requests
- Transaction send-and-confirm manager with retry events
- Priority fee estimator using `getRecentPrioritizationFees`
- Wallet adapter bridge for `sendTransaction` or `signTransaction`
- Structured observability sinks
- Diagnostics CLI: `svm-rpc-doctor`
- Deterministic fake transport tests for failure simulation

## Verification

Commands run successfully:

```bash
npm run typecheck
npm run build
npm test
```

Test result:

- 6 test files passed
- 15 tests passed
- Coverage: 96.22% lines/statements, 94.11% functions, 85.71% branches

Production dependency audit:

```bash
npm audit --omit=dev --json
```

Result: 0 production vulnerabilities.

## Suggested Superteam Submission Text

I built a TypeScript reliability layer for Solana dApps that sits at the JSON-RPC and wallet-adapter boundary.

Repository contents include:

- `ResilientRpcClient` for weighted endpoint selection, health scoring, retryable error handling, and automatic failover.
- `TransactionManager` for transaction send-and-confirm retries with blockhash refresh hints and confirmation diagnostics.
- `PriorityFeeEstimator` based on `getRecentPrioritizationFees`.
- `createWalletBridge` for wallet-adapter style integrations using either `sendTransaction` or `signTransaction`.
- `svm-rpc-doctor`, a diagnostics CLI that samples RPC health and prints latency/failure metrics.
- Deterministic simulation tests for rate limits, dropped transactions, RPC overload, chain errors, and wallet behavior.

Validation:

- `npm run typecheck` passes.
- `npm run build` passes.
- `npm test` passes: 15 tests, 96.22% coverage.
- Production dependency audit has 0 vulnerabilities.

Design tradeoff:

The SDK avoids a hard runtime dependency on a specific Solana client version. It is designed to remain compatible with modular web3.js v2/v3 style applications by operating at the JSON-RPC, transaction serialization, and wallet-adapter boundary. This makes it easy for an app to keep its existing transaction construction while adding resilient transport, transaction retry policy, and observability.

## User Approval Needed Before External Actions

1. Create or complete the Superteam Earn profile.
2. Create a public GitHub repository or approve another public code-hosting target.
3. Push/upload the local SDK project.
4. Submit the repository link and submission text through Superteam Earn.

Do not perform these external actions without explicit user confirmation.
