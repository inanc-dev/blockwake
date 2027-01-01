import { inEth, isDollar, SYMBOLS, type Coin } from "@/lib/coins";
import { formats, isTiny, translations, type Language } from "@/lib/i18n";
import { WHALE } from "@/lib/size";
import type { HistoryEntry } from "@/lib/types";
import { useFeed } from "./FeedProvider";

const SIGN = { incoming: "+", outgoing: "−", self: "" };

type Props = {
  value: number;
  coin?: Coin;
  language: Language;
  direction?: HistoryEntry["direction"];
  failed?: boolean;
};

export function Amount({ value, coin = "eth", language, direction, failed = false }: Props) {
  const { prices } = useFeed();
  const { rowAmount, usdShort } = formats[language];
  const sign = direction && !failed && !isTiny(value) ? SIGN[direction] : "";
  const price = prices[coin];
  const text = value > 0 ? sign + rowAmount(value) : "0";
  return (
    <div className="amount" style={{ "--length": text.length } as React.CSSProperties}>
      <p
        className="amount-eth"
        data-incoming={direction === "incoming" && value > 0 && !failed}
        data-failed={failed}
        data-empty={value === 0}
      >
        {text} <small>{SYMBOLS[coin]}</small>
      </p>
      {value > 0 && (
        <p className="amount-fiat">
          {inEth(value, coin, prices) >= WHALE && !failed && <b>{translations[language].whale}</b>}
          {price !== undefined && !isDollar(coin) && <span>{usdShort(value * price)}</span>}
        </p>
      )}
    </div>
  );
}
