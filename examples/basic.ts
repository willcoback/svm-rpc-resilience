import { ConsoleObservabilitySink, PriorityFeeEstimator, ResilientRpcClient } from "../src/index.js";

const rpc = new ResilientRpcClient({
  endpoints: [
    { url: "https://api.mainnet-beta.solana.com", label: "Solana public RPC" },
    { url: "https://rpc.ankr.com/solana", label: "Ankr" }
  ],
  observability: new ConsoleObservabilitySink()
});

const slot = await rpc.call<number>("getSlot");
const priorityFee = await new PriorityFeeEstimator(rpc).medianMicroLamports();

console.log({ slot, priorityFee, endpoints: rpc.endpointMetrics() });
