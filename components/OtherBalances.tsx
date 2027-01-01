import { COINS, SYMBOLS, type Balances } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import { useCoin } from "./CoinProvider";

type Props = { balances: Balances; language: Language };

export function OtherBalances({ balances, language }: Props) {
  const [coin, setCoin] = useCoin();
  const { rowAmount } = formats[language];
  const others = COINS.filter((c) => c !== coin && balances[c] > 0);
  if (!others.length) return null;
  return (
    <ul className="other-balances" aria-label={translations[language].otherBalances}>
      {others.map((c) => (
        <li key={c}>
          <button type="button" onClick={() => setCoin(c)}>
            {rowAmount(balances[c])} <small>{SYMBOLS[c]}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}
