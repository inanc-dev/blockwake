import { ASSET_IDS, ASSETS, type Prices } from "./assets";
import { createCache } from "./cache";
import { getEthPrice } from "./eth-price";

const RATES = "https://api.coinbase.com/v2/exchange-rates?currency=USD";

const cached = createCache<Prices>(10_000);

// one request has the rates of all coins, as the amount of the coin that one dollar buys
async function loadRates(): Promise<Prices> {
  const response = await fetch(RATES, { signal: AbortSignal.timeout(4_000), cache: "no-store" });
  if (!response.ok) throw new Error(`Coinbase ${response.status}`);
  const { data } = (await response.json()) as { data: { rates: Record<string, string> } };
  return Object.fromEntries(
    ASSET_IDS.flatMap((id) => {
      const price = Number((1 / Number(data.rates[ASSETS[id].market])).toPrecision(8));
      return price > 0 && Number.isFinite(price) ? [[id, price]] : [];
    }),
  );
}

export async function getPrices(): Promise<Prices> {
  const [eth, rates] = await Promise.all([
    getEthPrice(),
    cached("rates", loadRates).catch((error) => {
      console.error(
        "Could not read token prices:",
        error instanceof Error ? error.message : error,
      );
      return {} as Prices;
    }),
  ]);
  return eth === null ? rates : { ...rates, eth };
}
