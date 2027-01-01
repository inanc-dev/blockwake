import { fetchBlock } from "./block";
import { ethClient } from "./eth";
import { COINS, type Prices } from "./coins";
import { getPrices } from "./prices";
import type { Block, FeedMessage } from "./types";

const POLL_INTERVAL = 4_000;
const INITIAL_BLOCKS = 10;
const BUFFER_SIZE = 20;
const MAX_REORG_DEPTH = 5;

type Listener = (message: FeedMessage) => void;

class BlockFeed {
  private client = ethClient;
  private blocks: Block[] = [];
  private listeners = new Set<Listener>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private failures = 0;
  private prices: Prices = {};

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    if (Object.keys(this.prices).length) listener({ type: "prices", prices: this.prices });
    if (this.blocks.length) listener({ type: "blocks", blocks: this.blocks });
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
      await Promise.all([this.fetchNewBlocks(), this.refreshPrices()]);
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

  private async refreshPrices() {
    const prices = { ...this.prices, ...(await getPrices()) };
    if (COINS.every((coin) => prices[coin] === this.prices[coin])) return;
    this.prices = prices;
    this.broadcast({ type: "prices", prices });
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

  private async fetchBlock(number: number) {
    const { block, receiptsMissing } = await fetchBlock(number);
    // without receipts a failed transfer would look successful, so retry on the next poll
    if (receiptsMissing) throw new Error(`no receipts for block ${number}`);
    return block;
  }
}

// keep a single poller across hot reloads
const store = globalThis as typeof globalThis & { __blockFeed?: BlockFeed };
export const blockFeed = (store.__blockFeed ??= new BlockFeed());
