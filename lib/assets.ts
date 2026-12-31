type Asset = {
  symbol: string;
  name: string;
  decimals: number;
  // null for ETH, which is not a token
  contract: string | null;
  // Coinbase lists the price under this symbol
  market: string;
  chart: boolean;
};

// tokens on Ethereum that can be followed, contracts in lowercase
export const ASSETS = {
  eth: {
    symbol: "ETH",
    name: "Ether",
    decimals: 18,
    contract: null,
    market: "ETH",
    chart: true,
  },
  usdt: {
    symbol: "USDT",
    name: "Tether",
    decimals: 6,
    contract: "0xdac17f958d2ee523a2206206994597c13d831ec7",
    market: "USDT",
    chart: true,
  },
  usdc: {
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    contract: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
    market: "USDC",
    chart: false,
  },
  wbtc: {
    symbol: "WBTC",
    name: "Wrapped Bitcoin",
    decimals: 8,
    contract: "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599",
    market: "BTC",
    chart: true,
  },
  dai: {
    symbol: "DAI",
    name: "Dai",
    decimals: 18,
    contract: "0x6b175474e89094c44da98b954eedeac495271d0f",
    market: "DAI",
    chart: false,
  },
  link: {
    symbol: "LINK",
    name: "Chainlink",
    decimals: 18,
    contract: "0x514910771af9ca656af840dff83e8264ecf986ca",
    market: "LINK",
    chart: true,
  },
  uni: {
    symbol: "UNI",
    name: "Uniswap",
    decimals: 18,
    contract: "0x1f9840a85d5af5bf1d1762f925bdaddc4201f984",
    market: "UNI",
    chart: true,
  },
  aave: {
    symbol: "AAVE",
    name: "Aave",
    decimals: 18,
    contract: "0x7fc66500c84a76ad7e9c93437bfc5ac33e2ddae9",
    market: "AAVE",
    chart: true,
  },
  ondo: {
    symbol: "ONDO",
    name: "Ondo",
    decimals: 18,
    contract: "0xfaba6f8e4a5e8ab82f62fe7c39859fa577269be3",
    market: "ONDO",
    chart: true,
  },
  shib: {
    symbol: "SHIB",
    name: "Shiba Inu",
    decimals: 18,
    contract: "0x95ad61b0a150d79219dcf64e1e6cc01f0b64c4ce",
    market: "SHIB",
    chart: true,
  },
  pepe: {
    symbol: "PEPE",
    name: "Pepe",
    decimals: 18,
    contract: "0x6982508145454ce325ddbe47a25d4ec3d2311933",
    market: "PEPE",
    chart: true,
  },
} satisfies Record<string, Asset>;

export type AssetId = keyof typeof ASSETS;
export type Prices = Partial<Record<AssetId, number>>;

export const ASSET_IDS = Object.keys(ASSETS) as AssetId[];

export const isAsset = (value: string | null): value is AssetId =>
  value !== null && Object.hasOwn(ASSETS, value);

const byContract = new Map<string, AssetId>(
  ASSET_IDS.flatMap((id) => {
    const { contract } = ASSETS[id];
    return contract ? [[contract, id]] : [];
  }),
);

export const assetOfContract = (address: string) => byContract.get(address.toLowerCase());

// lets sizes of different coins be compared, null while a price is unknown
export function inEth(amount: number, asset: AssetId, prices: Prices) {
  if (asset === "eth") return amount;
  const price = prices[asset];
  return price && prices.eth ? (amount * price) / prices.eth : null;
}
