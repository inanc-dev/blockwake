"use client";

import { inEth, movedIn, SYMBOLS, type Coin } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import { fillStyle } from "@/lib/size";
import type { TransferGroup } from "@/lib/transfer-groups";
import { Age } from "./Age";
import { useFeed } from "./FeedProvider";

type Props = {
  group: TransferGroup;
  coin: Coin;
  language: Language;
  select: (number: number) => void;
};

export function BlockHeading({ group: { block, count }, coin, language, select }: Props) {
  const t = translations[language];
  const { integer, total } = formats[language];
  const { prices } = useFeed();
  const moved = movedIn(block, coin);
  const countText = (coin === "eth" ? t.transactionCount : t.transferCount)(
    count,
    integer.format(count),
  );
  return (
    <li className="group" data-key={`block-${block.number}`}>
      <button type="button" title={t.showBlockTransactions} onClick={() => select(block.number)}>
        <span className="node" style={fillStyle(inEth(moved, coin, prices))} aria-hidden="true" />
        <b>{integer.format(block.number)}</b>
        <span className="age">
          <Age timestamp={block.timestamp} language={language} />
        </span>
        <span className="group-total">
          {total(moved)} {SYMBOLS[coin]}
        </span>
        <span className="group-count">{countText}</span>
        <svg viewBox="0 0 8 12" width="7" height="11" aria-hidden="true">
          <path d="M1.5 1L6.5 6L1.5 11" />
        </svg>
      </button>
    </li>
  );
}
