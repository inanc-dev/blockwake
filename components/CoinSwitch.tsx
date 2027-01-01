import type { CSSProperties } from "react";
import { COINS, SYMBOLS, type Coin } from "@/lib/coins";
import { translations, type Language } from "@/lib/i18n";

type Props = { coin: Coin; language: Language; select: (coin: Coin) => void };

export function CoinSwitch({ coin, language, select }: Props) {
  return (
    <div
      className="coins"
      role="group"
      aria-label={translations[language].coin}
      style={{ "--index": COINS.indexOf(coin) } as CSSProperties}
    >
      {COINS.map((c) => (
        <button key={c} type="button" aria-pressed={c === coin} onClick={() => select(c)}>
          {SYMBOLS[c]}
        </button>
      ))}
    </div>
  );
}
