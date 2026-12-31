import { formats, translations, type Language } from "@/lib/i18n";
import { WHALE } from "@/lib/size";
import type { HistoryEntry } from "@/lib/types";
import { useFeed } from "./FeedProvider";

const SIGN = { incoming: "+", outgoing: "−", self: "" };

type Props = {
  eth: number;
  language: Language;
  direction?: HistoryEntry["direction"];
  failed?: boolean;
};

export function Amount({ eth, language, direction, failed = false }: Props) {
  const { ethUsd } = useFeed();
  const { rowAmount, usdShort } = formats[language];
  const sign = direction && !failed ? SIGN[direction] : "";
  return (
    <div className="amount">
      <p
        className="amount-eth"
        data-incoming={direction === "incoming" && eth > 0 && !failed}
        data-failed={failed}
      >
        {eth > 0 ? sign + rowAmount(eth) : "0"} <small>ETH</small>
      </p>
      {eth > 0 && (
        <p className="amount-fiat">
          {eth >= WHALE && !failed && <b>{translations[language].whale}</b>}
          {ethUsd !== null && <span>{usdShort(eth * ethUsd)}</span>}
        </p>
      )}
    </div>
  );
}
