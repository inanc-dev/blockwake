import { ASSET_IDS, type AssetId } from "./assets";
import { exchangeOf } from "./labels";
import type { Block, ExchangeFlow, FlowSummary } from "./types";

const HOUR = 60 * 60;
const DAY = 24 * HOUR;

type Flows = Partial<Record<AssetId, ExchangeFlow[]>>;

function collect(into: Map<string, ExchangeFlow>, exchange: string, change: Partial<ExchangeFlow>) {
  let flow = into.get(exchange);
  if (!flow) into.set(exchange, (flow = { exchange, in: 0, out: 0, inCount: 0, outCount: 0 }));
  flow.in += change.in ?? 0;
  flow.out += change.out ?? 0;
  flow.inCount += change.inCount ?? 0;
  flow.outCount += change.outCount ?? 0;
}

export function blockFlows(block: Block): Flows {
  const flows: Flows = {};
  for (const asset of ASSET_IDS) {
    const byExchange = new Map<string, ExchangeFlow>();
    for (const { from, to, amount } of block.transfers[asset] ?? []) {
      const [sender, receiver] = [exchangeOf(from), exchangeOf(to)];
      // moving coins between its own wallets is neither a deposit nor a withdrawal
      if (sender === receiver) continue;
      if (receiver) collect(byExchange, receiver, { in: amount, inCount: 1 });
      if (sender) collect(byExchange, sender, { out: amount, outCount: 1 });
    }
    if (byExchange.size) flows[asset] = [...byExchange.values()];
  }
  return flows;
}

// what went in and out of exchanges in the blocks seen during the last day
export class FlowLedger {
  private blocks = new Map<number, { timestamp: number; flows: Flows }>();

  // a block that replaces another one after a reorg has the same number
  add(block: Block) {
    this.blocks.set(block.number, { timestamp: block.timestamp, flows: blockFlows(block) });
    for (const [number, { timestamp }] of this.blocks) {
      if (timestamp > block.timestamp - DAY) break;
      this.blocks.delete(number);
    }
  }

  private since(asset: AssetId, start: number) {
    const total = new Map<string, ExchangeFlow>();
    let blocks = 0;
    for (const { timestamp, flows } of this.blocks.values()) {
      if (timestamp <= start) continue;
      blocks++;
      for (const flow of flows[asset] ?? []) collect(total, flow.exchange, flow);
    }
    const exchanges = [...total.values()].sort((a, b) => b.in + b.out - (a.in + a.out));
    return { blocks, exchanges };
  }

  summary(asset: AssetId, now: number): FlowSummary {
    return { hour: this.since(asset, now - HOUR), day: this.since(asset, now - DAY) };
  }
}
