import exchanges from "./exchanges.json";

const LABELS: Record<string, string | undefined> = exchanges;

export const findLabel = (address?: string | null) =>
  address ? LABELS[address.toLowerCase()] : undefined;

// "Binance 14" and "Binance Hot Wallet" both belong to Binance
export const exchangeOf = (address?: string | null) => findLabel(address)?.split(" ")[0];

export const shorten = (address: string) => `${address.slice(0, 8)}…${address.slice(-6)}`;

export const addressName = (address: string) => findLabel(address) ?? shorten(address);
