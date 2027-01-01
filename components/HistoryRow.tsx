"use client";

import { inEth, type Coin } from "@/lib/coins";
import { translations, type Language } from "@/lib/i18n";
import { rowSize } from "@/lib/size";
import type { HistoryEntry } from "@/lib/types";
import { AddressName } from "./AddressName";
import { Amount } from "./Amount";
import { CopyButton } from "./CopyButton";
import { RowButton } from "./Details";
import { useFeed } from "./FeedProvider";

type Props = {
  entry: HistoryEntry;
  coin: Coin;
  formatTime: (timestamp: number) => string;
  language: Language;
  open: (hash: string) => void;
};

export function HistoryRow({ entry, coin, formatTime, language, open }: Props) {
  const t = translations[language];
  const { prices } = useFeed();
  const { key, hash, direction, counterparty, amount, failed, timestamp } = entry;
  const incoming = direction !== "outgoing";
  const call = entry.createsContract ? t.newContract : entry.method;
  const action = failed ? `${t.failed}${call ? `: ${call}` : ""}` : call;
  return (
    <li className="row" data-key={key} {...rowSize(failed ? 0 : inEth(amount, coin, prices))}>
      <Amount
        value={amount}
        coin={coin}
        language={language}
        direction={direction}
        failed={failed}
      />
      <div className="party" data-way={direction} data-failed={failed}>
        <span className="way">{t.directions[direction]}</span>
        {counterparty ? (
          <span className="address">
            <AddressName
              address={counterparty}
              side={incoming ? "from" : "to"}
              language={language}
            />
          </span>
        ) : (
          <span />
        )}
        <span className="method">{action}</span>
      </div>
      <p className="row-meta">
        {timestamp === null ? (
          t.pending
        ) : (
          <time dateTime={new Date(timestamp * 1000).toISOString()}>{formatTime(timestamp)}</time>
        )}
      </p>
      <CopyButton value={hash} label={t.copyHash} language={language}>
        {t.hash}
      </CopyButton>
      <RowButton language={language} open={() => open(hash)} />
    </li>
  );
}
