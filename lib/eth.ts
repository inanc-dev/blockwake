import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";

export const ethClient = createPublicClient({
  chain: mainnet,
  transport: http(process.env.RPC_URL ?? "https://ethereum-rpc.publicnode.com"),
});
