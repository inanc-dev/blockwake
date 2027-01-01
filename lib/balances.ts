import { erc20Abi, formatUnits, multicall3Abi, type Address } from "viem";
import { mainnet } from "viem/chains";
import { createCache } from "./cache";
import { COINS, TOKENS, type Balances } from "./coins";
import { lookupClient } from "./eth";

const cached = createCache<Balances>(5_000);

// all balances come from a single RPC call
async function load(address: Address): Promise<Balances> {
  const results = await lookupClient.multicall({
    allowFailure: false,
    contracts: COINS.map((coin) =>
      coin === "eth"
        ? {
            address: mainnet.contracts.multicall3.address,
            abi: multicall3Abi,
            functionName: "getEthBalance",
            args: [address],
          }
        : {
            address: TOKENS[coin].contract,
            abi: erc20Abi,
            functionName: "balanceOf",
            args: [address],
          },
    ),
  });
  return Object.fromEntries(
    COINS.map((coin, i) => [
      coin,
      Number(formatUnits(results[i] as bigint, coin === "eth" ? 18 : TOKENS[coin].decimals)),
    ]),
  ) as Balances;
}

export const getBalances = (address: Address): Promise<Balances | null> =>
  cached(address, () => load(address)).catch(() => null);
