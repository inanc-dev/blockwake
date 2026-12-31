import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import { budgetedFetch } from "./rpc-budget";

const RPC_URL = process.env.RPC_URL ?? "https://ethereum-rpc.publicnode.com";

export const ethClient = createPublicClient({ chain: mainnet, transport: http(RPC_URL) });

// for calls that visitors trigger, which must not use up the quota the live feed needs
export const lookupClient = createPublicClient({
  chain: mainnet,
  transport: http(RPC_URL, { fetchFn: budgetedFetch }),
});
