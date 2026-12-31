import { ASSETS, inEth, type AssetId } from "@/lib/assets";
import { formats, translations, type Language } from "@/lib/i18n";
import { WHALE } from "@/lib/size";
import type { HistoryEntry } from "@/lib/types";
import { useFeed } from "./FeedProvider";

const SIGN = { incoming: "+", outgoing: "−", self: "" };

type Props = {
  amount: number;
  asset?: AssetId;
  language: Language;
  direction?: HistoryEntry["direction"];
  failed?: boolean;
};

export function Amount({ amount, asset = "eth", language, direction, failed = false }: Props) {
  const { prices } = useFeed();
  const price = prices[asset];
  const { rowAmount, usdShort } = formats[language];
  const sign = direction && !failed ? SIGN[direction] : "";
  return (
    <div className="amount">
      <p
        className="amount-eth"
        data-incoming={direction === "incoming" && amount > 0 && !failed}
        data-failed={failed}
      >
        {amount > 0 ? sign + rowAmount(amount) : "0"} <small>{ASSETS[asset].symbol}</small>
      </p>
      {amount > 0 && (
        <p className="amount-fiat">
          {(inEth(amount, asset, prices) ?? 0) >= WHALE && !failed && <b>{translations[language].whale}</b>}
          {price !== undefined && <span>{usdShort(amount * price)}</span>}
        </p>
      )}
    </div>
  );
}
