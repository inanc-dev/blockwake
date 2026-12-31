import { ASSET_IDS, type Prices } from "./assets";
import { fetchBlock } from "./block";
import { ethClient } from "./eth";
import { FlowLedger } from "./flows";
import { getPrices } from "./prices";
import type { Block, FeedMessage } from "./types";

const POLL_INTERVAL = 4_000;
const INITIAL_BLOCKS = 10;
const BUFFER_SIZE = 20;
const MAX_REORG_DEPTH = 5;

type Listener = (message: FeedMessage) => void;

class BlockFeed {
  readonly flows = new FlowLedger();
  private client = ethClient;
  private blocks: Block[] = [];
  private listeners = new Set<Listener>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private failures = 0;
  private prices: Prices = {};
  private alwaysOn = false;

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    if (this.blocks.length) listener({ type: "blocks", blocks: this.blocks });
    if (Object.keys(this.prices).length) listener({ type: "prices", usd: this.prices });
    if (this.failures >= 3) listener({ type: "source", healthy: false });
    this.wake();

    return () => {
      this.listeners.delete(listener);
      if (!this.needed && this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
    };
  }

  // polls even while nobody is connected
  start() {
    this.alwaysOn = true;
    this.wake();
  }

  private get needed() {
    return this.alwaysOn || this.listeners.size > 0;
  }

  private wake() {
    if (!this.running && !this.timer) void this.poll();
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
    if (this.needed) {
      this.timer = setTimeout(() => void this.poll(), POLL_INTERVAL);
    }
  }

  private async refreshPrices() {
    // a price that could not be read keeps its last value
    const prices = { ...this.prices, ...(await getPrices()) };
    if (ASSET_IDS.every((id) => prices[id] === this.prices[id])) return;
    this.prices = prices;
    this.broadcast({ type: "prices", usd: prices });
  }

  private async fetchNewBlocks() {
    const head = Number(await this.client.getBlockNumber({ cacheTime: 0 }));
    const last = this.blocks.at(-1)?.number;
    if (last !== undefined && head - last > INITIAL_BLOCKS) this.blocks = [];

    const first = this.blocks.length ? this.blocks.at(-1)!.number + 1 : head - INITIAL_BLOCKS + 1;
    for (let number = first; number <= head; number++) {
      const block = await this.fetchBlock(number);
      const changed = [block, ...(await this.repairChain(block))];
      for (const b of changed) this.flows.add(b);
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
