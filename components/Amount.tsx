import { inEth, isDollar, SYMBOLS, type Coin } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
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
  const sign = direction && !failed ? SIGN[direction] : "";
  const price = prices[coin];
  return (
    <div className="amount">
      <p
        className="amount-eth"
        data-incoming={direction === "incoming" && value > 0 && !failed}
        data-failed={failed}
      >
        {value > 0 ? sign + rowAmount(value) : "0"} <small>{SYMBOLS[coin]}</small>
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
