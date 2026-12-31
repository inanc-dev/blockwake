import { formatUnits, parseAbi } from "viem";
import { ethClient } from "./eth";

const COINBASE = "https://api.coinbase.com/v2/prices/ETH-USD/spot";
const CHAINLINK = "0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419";
const abi = parseAbi([
  "function latestRoundData() view returns (uint80, int256 answer, uint256, uint256 updatedAt, uint80)",
]);
const CACHE_TTL = 10_000;
const MAX_AGE = 3 * 60 * 60;

async function coinbase() {
  const response = await fetch(COINBASE, { signal: AbortSignal.timeout(4_000), cache: "no-store" });
  if (!response.ok) throw new Error(`Coinbase ${response.status}`);
  const price = Number(((await response.json()) as { data: { amount: string } }).data.amount);
  if (!(price > 0)) throw new Error("Coinbase returned an invalid price");
  return price;
}

async function chainlink() {
  const [, answer, , updatedAt] = await ethClient.readContract({
    address: CHAINLINK,
    abi,
    functionName: "latestRoundData",
  });
  if (answer <= 0n || Date.now() / 1000 - Number(updatedAt) > MAX_AGE) {
    throw new Error("Chainlink price is stale");
  }
  return Number(formatUnits(answer, 8));
}

let latest: { price: Promise<number | null>; requestedAt: number } | null = null;

export function getEthPrice(): Promise<number | null> {
  if (!latest || Date.now() - latest.requestedAt >= CACHE_TTL) {
    const price = coinbase()
      .catch(chainlink)
      .catch((error) => {
        console.error(
          "Could not read the ETH price:",
          error instanceof Error ? error.message : error,
        );
        return null;
      });
    latest = { price, requestedAt: Date.now() };
  }
  return latest.price;
}
