"use client";

import { inEth, type Coin } from "@/lib/coins";
import { translations, type Language } from "@/lib/i18n";
import { rowSize } from "@/lib/size";
import { Amount } from "./Amount";
import { CopyButton } from "./CopyButton";
import { RowButton } from "./Details";
import { useFeed } from "./FeedProvider";
import { Flow } from "./Flow";

type Props = {
  id: string;
  hash: string;
  from: string | null;
  to: string | null;
  amount: number;
  coin: Coin;
  direction?: "incoming" | "outgoing";
  language: Language;
  open: (value: string) => void;
  children?: React.ReactNode;
};

export function TransferRow(props: Props) {
  const { id, hash, from, to, amount, coin, direction, language, open, children } = props;
  const t = translations[language];
  const { prices } = useFeed();
  return (
    <li className="row" data-key={id} {...rowSize(inEth(amount, coin, prices))}>
      <Amount value={amount} coin={coin} direction={direction} language={language} />
      <Flow from={from} to={to} language={language} open={open} />
      {children && <p className="row-meta">{children}</p>}
      <CopyButton value={hash} label={t.copyHash} language={language}>
        {t.hash}
      </CopyButton>
      <RowButton language={language} open={() => open(hash)} />
    </li>
  );
}
