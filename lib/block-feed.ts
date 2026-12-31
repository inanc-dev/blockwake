import { formatEther, formatGwei, numberToHex, type Hex } from "viem";
import { ethClient } from "./eth";
import { getEthPrice } from "./eth-price";
import type { Block, FeedMessage } from "./types";

const POLL_INTERVAL = 4_000;
const INITIAL_BLOCKS = 10;
const BUFFER_SIZE = 20;
const MAX_REORG_DEPTH = 5;
const RECEIPT_ATTEMPTS = 3;

type Listener = (message: FeedMessage) => void;

class BlockFeed {
  private client = ethClient;
  private blocks: Block[] = [];
  private listeners = new Set<Listener>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private failures = 0;
  private ethUsd: number | null = null;

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    if (this.blocks.length) listener({ type: "blocks", blocks: this.blocks });
    if (this.ethUsd !== null) listener({ type: "price", ethUsd: this.ethUsd });
    if (this.failures >= 3) listener({ type: "source", healthy: false });
    if (!this.running && !this.timer) void this.poll();

    return () => {
      this.listeners.delete(listener);
      if (!this.listeners.size && this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
    };
  }

  private broadcast(message: FeedMessage) {
    for (const listener of this.listeners) listener(message);
  }

  private async poll() {
    this.timer = null;
    this.running = true;
    try {
      await Promise.all([this.fetchNewBlocks(), this.refreshPrice()]);
      if (this.failures >= 3) this.broadcast({ type: "source", healthy: true });
      this.failures = 0;
    } catch (error) {
      this.failures++;
      console.error("Could not read block:", error instanceof Error ? error.message : error);
      if (this.failures === 3) this.broadcast({ type: "source", healthy: false });
    } finally {
      this.running = false;
    }
    if (this.listeners.size) {
      this.timer = setTimeout(() => void this.poll(), POLL_INTERVAL);
    }
  }

  private async refreshPrice() {
    const price = await getEthPrice();
    if (price === null || price === this.ethUsd) return;
    this.ethUsd = price;
    this.broadcast({ type: "price", ethUsd: price });
  }

  private async fetchNewBlocks() {
    const head = Number(await this.client.getBlockNumber({ cacheTime: 0 }));
    const last = this.blocks.at(-1)?.number;
    if (last !== undefined && head - last > INITIAL_BLOCKS) this.blocks = [];

    const first = this.blocks.length ? this.blocks.at(-1)!.number + 1 : head - INITIAL_BLOCKS + 1;
    for (let number = first; number <= head; number++) {
      const block = await this.fetchBlock(number);
      const changed = [block, ...(await this.repairChain(block))];
      const numbers = new Set(changed.map((b) => b.number));
      this.blocks = [...this.blocks.filter((b) => !numbers.has(b.number)), ...changed]
        .sort((a, b) => a.number - b.number)
        .slice(-BUFFER_SIZE);
      this.broadcast({ type: "blocks", blocks: changed });
    }
  }

  // walk back over a reorg
  private async repairChain(block: Block) {
    const repaired: Block[] = [];
    let child = block;
    for (let i = 0; i < MAX_REORG_DEPTH; i++) {
      const known = this.blocks.find((b) => b.number === child.number - 1);
      if (!known || known.hash === child.parentHash) break;
      child = await this.fetchBlock(known.number);
      repaired.push(child);
    }
    return repaired;
  }

  // receipts can lag slightly behind the block
  private async failedHashes(number: number) {
    for (let i = 0; i < RECEIPT_ATTEMPTS; i++) {
      const receipts = await this.client
        .request<{
          Method: "eth_getBlockReceipts";
          Parameters: [Hex];
          ReturnType: { transactionHash: Hex; status: Hex }[] | null;
        }>({ method: "eth_getBlockReceipts", params: [numberToHex(number)] })
        .catch(() => null);
      if (receipts?.length) {
        return new Set(receipts.filter((r) => r.status === "0x0").map((r) => r.transactionHash));
      }
      await new Promise((r) => setTimeout(r, 700));
    }
    console.error("Could not read receipts for block", number);
    return new Set<Hex>();
  }

  private async fetchBlock(number: number): Promise<Block> {
    const [b, failed] = await Promise.all([
      this.client.getBlock({ blockNumber: BigInt(number), includeTransactions: true }),
      this.failedHashes(number),
    ]);
    return {
      number,
      hash: b.hash,
      parentHash: b.parentHash,
      timestamp: Number(b.timestamp),
      transactionCount: b.transactions.length,
      baseFeeGwei: Number(formatGwei(b.baseFeePerGas ?? 0n)),
      transactions: b.transactions
        .filter((tx) => tx.value > 0n && !failed.has(tx.hash))
        .map((tx) => ({
          hash: tx.hash,
          from: tx.from,
          to: tx.to,
          eth: Number(formatEther(tx.value)),
          index: tx.transactionIndex ?? 0,
        })),
    };
  }
}

// keep a single poller across hot reloads
const store = globalThis as typeof globalThis & { __blockFeed?: BlockFeed };
export const blockFeed = (store.__blockFeed ??= new BlockFeed());
