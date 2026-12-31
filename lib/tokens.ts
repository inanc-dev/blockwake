import { formatUnits } from "viem";
import { assetOfContract, ASSETS, type AssetId } from "./assets";

// Transfer(address,address,uint256)
export const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

type Log = { address: string; topics: readonly string[]; data: string };
type TokenTransfer = { asset: AssetId; from: string; to: string; amount: number };

const addressIn = (topic: string) => `0x${topic.slice(-40)}`.toLowerCase();

// empty transfers are left out, scammers use them to plant lookalike addresses
export function readTransfer({ address, topics, data }: Log): TokenTransfer | null {
  const asset = assetOfContract(address);
  if (!asset || topics[0] !== TRANSFER_TOPIC || topics.length !== 3) return null;
  const value = BigInt(data);
  if (value === 0n) return null;
  return {
    asset,
    from: addressIn(topics[1]),
    to: addressIn(topics[2]),
    amount: Number(formatUnits(value, ASSETS[asset].decimals)),
  };
}
