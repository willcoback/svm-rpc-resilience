import type { ResilientRpcClient } from "./resilientRpc.js";
import type { TransactionSendOptions, WalletAdapterLike } from "./types.js";

export type WalletBridge = {
  signAndSend(transaction: unknown, options?: TransactionSendOptions): Promise<string>;
};

export function createWalletBridge(wallet: WalletAdapterLike, rpc: ResilientRpcClient): WalletBridge {
  return {
    async signAndSend(transaction: unknown, options?: TransactionSendOptions): Promise<string> {
      if (wallet.sendTransaction) {
        return wallet.sendTransaction(transaction, rpc, options);
      }

      if (!wallet.signTransaction) {
        throw new Error("Wallet does not expose signTransaction or sendTransaction");
      }

      const signed = await wallet.signTransaction(transaction);
      const serialized = serializeTransactionLike(signed);
      return rpc.call<string>("sendTransaction", [
        serialized,
        {
          encoding: "base64",
          skipPreflight: options?.skipPreflight ?? false,
          preflightCommitment: options?.preflightCommitment ?? "confirmed"
        }
      ]);
    }
  };
}

function serializeTransactionLike(transaction: unknown): string {
  const candidate = transaction as { serialize?: () => Uint8Array | Buffer; toBytes?: () => Uint8Array };
  const bytes = candidate.serialize?.() ?? candidate.toBytes?.();
  if (!bytes) {
    throw new Error("Signed transaction is not serializable");
  }
  return Buffer.from(bytes).toString("base64");
}
