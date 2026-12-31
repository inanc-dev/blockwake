import { formatEther, type Address } from "viem";
import { createCache } from "./cache";
import { lookupClient } from "./eth";

const cached = createCache<number>(5_000);

export const getBalance = (address: Address): Promise<number | null> =>
  cached(address, async () =>
    Number(formatEther(await lookupClient.getBalance({ address }))),
  ).catch(() => null);
