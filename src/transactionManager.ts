import type { ResilientRpcClient } from "./resilientRpc.js";
import type { ObservabilitySink, SignatureStatus, TransactionSendOptions } from "./types.js";

export type SendAndConfirmInput = {
  serializedTransaction: string;
  options?: TransactionSendOptions;
  confirmationTimeoutMs?: number;
  pollIntervalMs?: number;
};

export class TransactionManager {
  constructor(
    private readonly rpc: ResilientRpcClient,
    private readonly observability?: ObservabilitySink,
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  ) {}

  async sendAndConfirm(input: SendAndConfirmInput): Promise<string> {
    const maxRetries = input.options?.maxRetries ?? 3;
    let signature = "";

    for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
      try {
        signature = await this.rpc.call<string>("sendTransaction", [
          input.serializedTransaction,
          {
            encoding: "base64",
            skipPreflight: input.options?.skipPreflight ?? false,
            preflightCommitment: input.options?.preflightCommitment ?? "confirmed",
            maxRetries: 0
          }
        ]);
        await this.confirm(signature, input.confirmationTimeoutMs, input.pollIntervalMs);
        return signature;
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.observability?.emit({ type: "transaction_retry", signature, reason, attempt });
        if (attempt === maxRetries) {
          throw error;
        }
        await this.refreshBlockhashHint();
      }
    }

    throw new Error("Transaction retry loop exhausted");
  }

  private async confirm(signature: string, timeoutMs = 30_000, pollIntervalMs = 1_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const statuses = await this.rpc.call<{ value: Array<SignatureStatus | null> }>("getSignatureStatuses", [[signature]]);
      const status = statuses.value[0];

      if (status?.err) {
        throw new Error(`Transaction ${signature} failed: ${JSON.stringify(status.err)}`);
      }

      if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") {
        this.observability?.emit({ type: "transaction_confirmed", signature, slot: status.slot });
        return;
      }

      await this.sleep(pollIntervalMs);
    }

    throw new Error(`Timed out waiting for confirmation: ${signature}`);
  }

  private async refreshBlockhashHint(): Promise<void> {
    await this.rpc.call("getLatestBlockhash", [{ commitment: "confirmed" }]).catch(() => undefined);
  }
}
