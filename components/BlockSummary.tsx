"use client";

import { netGains, returnedToStart, SYMBOLS, transfersOf } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import type { Block } from "@/lib/types";
import { Age } from "./Age";
import { useCoin } from "./CoinProvider";
import { useFeed } from "./FeedProvider";
import { Hint } from "./Hint";
import { AnimatedNumber } from "./motion";

type Props = { block: Block; chosen: boolean; language: Language };

export function BlockSummary({ block, chosen, language }: Props) {
  const t = translations[language];
  const { integer, total, fee, usdShort } = formats[language];
  const { prices } = useFeed();
  const [coin] = useCoin();
  const gains = netGains(transfersOf(block, coin));
  const moved = gains.reduce((a, b) => a + b, 0);
  const largest = Math.max(0, ...gains);
  const symbol = SYMBOLS[coin];
  const movedText = <AnimatedNumber value={moved} format={(n) => t.moved(total(n), symbol)} />;

  return (
    <div className="summary">
      <p className="block-caption">{chosen ? t.yourBlock : t.latestBlock}</p>
      <p className="block-number">
        <span className="block-prefix">{t.block}</span> {integer.format(block.number)}
      </p>
      {/* counting from one coin to the next would show an amount that never existed */}
      <div key={coin} className="block-moved">
        <p className="moved">
          {returnedToStart(block, coin) ? (
            <Hint text={t.returnedHint}>{movedText}</Hint>
          ) : (
            movedText
          )}
        </p>
        <p className="fiat">
          ≈ <AnimatedNumber value={moved * (prices[coin] ?? 0)} format={usdShort} />
        </p>
      </div>
      <p className="block-stats">
        <span>
          {t.transactionCount(block.transactionCount, integer.format(block.transactionCount))}
        </span>
        {largest > 0 && <span>{t.largest(total(largest), symbol)}</span>}
        {block.baseFeeGwei > 0 && (
          <Hint text={t.baseFeeHint}>{t.baseFee(fee.format(block.baseFeeGwei))}</Hint>
        )}
        <span>
          <Age timestamp={block.timestamp} language={language} />
        </span>
      </p>
    </div>
  );
}
