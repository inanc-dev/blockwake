"use client";

import { COINS, SYMBOLS, type Balances } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import { useCoin } from "./CoinProvider";

type Props = { balances: Balances | null; language: Language };

export function OtherBalances({ balances, language }: Props) {
  const [coin, setCoin] = useCoin();
  const { rowAmount } = formats[language];
  return (
    <ul className="other-balances" aria-label={translations[language].otherBalances}>
      {balances &&
        COINS.filter((other) => other !== coin).map((other) => (
          <li key={other}>
            <button type="button" data-empty={balances[other] === 0} onClick={() => setCoin(other)}>
              {balances[other] > 0 ? rowAmount(balances[other]) : "0"}{" "}
              <small>{SYMBOLS[other]}</small>
            </button>
          </li>
        ))}
    </ul>
  );
}
