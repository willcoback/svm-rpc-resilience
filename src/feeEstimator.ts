import type { ResilientRpcClient } from "./resilientRpc.js";

export type PrioritizationFeeSample = {
  slot: number;
  prioritizationFee: number;
};

export class PriorityFeeEstimator {
  constructor(private readonly rpc: ResilientRpcClient) {}

  async medianMicroLamports(accountAddresses: string[] = []): Promise<number> {
    const samples = await this.rpc.call<PrioritizationFeeSample[]>("getRecentPrioritizationFees", [accountAddresses]);
    if (samples.length === 0) {
      return 0;
    }

    const fees = samples.map((sample) => sample.prioritizationFee).sort((a, b) => a - b);
    return fees[Math.floor(fees.length / 2)];
  }
}
