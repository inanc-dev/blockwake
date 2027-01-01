import { formatUnits, hexToNumber, type Hex } from "viem";
import { TOKENS, type Token } from "./coins";
import type { TokenTransfer } from "./types";

const COIN_BY_CONTRACT = new Map<string, Token>(
  Object.entries(TOKENS).map(([coin, { contract }]) => [contract, coin as Token]),
);

// keccak256 of Transfer(address,address,uint256)
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

export type Log = {
  address: Hex;
  topics: readonly Hex[];
  data: Hex;
  logIndex: Hex | number | null;
  transactionHash: Hex | null;
};

const addressIn = (topic: Hex) => `0x${topic.slice(-40).toLowerCase()}`;

export function readTokenTransfers(logs: readonly Log[]): TokenTransfer[] {
  return logs.flatMap(({ address, topics, data, logIndex, transactionHash }) => {
    const coin = COIN_BY_CONTRACT.get(address.toLowerCase());
    if (!coin || topics[0] !== TRANSFER || topics.length !== 3 || data === "0x") return [];
    const value = BigInt(data);
    if (value === 0n) return [];
    return {
      coin,
      hash: transactionHash ?? "",
      from: addressIn(topics[1]),
      to: addressIn(topics[2]),
      amount: Number(formatUnits(value, TOKENS[coin].decimals)),
      index: typeof logIndex === "string" ? hexToNumber(logIndex) : (logIndex ?? 0),
    };
  });
}
