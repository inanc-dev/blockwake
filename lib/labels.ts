import exchanges from "./exchanges.json";

const LABELS: Record<string, string | undefined> = exchanges;

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export const findLabel = (address?: string | null) =>
  address ? LABELS[address.toLowerCase()] : undefined;

export const shorten = (address: string) => `${address.slice(0, 8)}…${address.slice(-6)}`;

export const addressName = (address: string) => findLabel(address) ?? shorten(address);
