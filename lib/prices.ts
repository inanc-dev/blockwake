import { formatUnits, parseAbi, type Address } from "viem";
import { COINS, type Coin, type Prices } from "./coins";
import { ethClient } from "./eth";

const COINBASE = "https://api.coinbase.com/v2/prices";
// WBTC falls back to the price of BTC
const CHAINLINK: Partial<Record<Coin, Address>> = {
  eth: "0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419",
  wbtc: "0xF4030086522a5bEEa4988F8cA5B36dbC97BeE88c",
};
const abi = parseAbi([
  "function latestRoundData() view returns (uint80, int256 answer, uint256, uint256 updatedAt, uint80)",
]);
const CACHE_TTL = 10_000;
const MAX_AGE = 3 * 60 * 60;

async function coinbase(coin: Coin) {
  const response = await fetch(`${COINBASE}/${coin.toUpperCase()}-USD/spot`, {
    signal: AbortSignal.timeout(4_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Coinbase ${response.status}`);
  const price = Number(((await response.json()) as { data: { amount: string } }).data.amount);
  if (!(price > 0)) throw new Error("Coinbase returned an invalid price");
  return price;
}

async function chainlink(address: Address) {
  const [, answer, , updatedAt] = await ethClient.readContract({
    address,
    abi,
    functionName: "latestRoundData",
  });
  if (answer <= 0n || Date.now() / 1000 - Number(updatedAt) > MAX_AGE) {
    throw new Error("Chainlink price is stale");
  }
  return Number(formatUnits(answer, 8));
}

async function load(): Promise<Prices> {
  const prices: Prices = {};
  await Promise.all(
    COINS.map(async (coin) => {
      const feed = CHAINLINK[coin];
      try {
        prices[coin] = await coinbase(coin).catch((error) => {
          if (feed) return chainlink(feed);
          throw error;
        });
      } catch (error) {
        console.error(
          `Could not read the ${coin} price:`,
          error instanceof Error ? error.message : error,
        );
      }
    }),
  );
  return prices;
}

let latest: { prices: Promise<Prices>; requestedAt: number } | null = null;

// coins whose price could not be read are left out
export function getPrices(): Promise<Prices> {
  if (!latest || Date.now() - latest.requestedAt >= CACHE_TTL) {
    latest = { prices: load(), requestedAt: Date.now() };
  }
  return latest.prices;
}
