"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { priceChange, resample } from "@/lib/chart";
import { SYMBOLS } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import type { ChartCoin } from "@/lib/types";
import { Dialog } from "./Dialog";
import { useFeed } from "./FeedProvider";
import { AnimatedNumber, useMorph, useReplaced } from "./motion";
import { PriceChart } from "./PriceChart";
import { useDialogStack } from "./useDialogStack";
import { usePriceHistory } from "./usePriceHistory";

const SPARK_POINTS = 28;

export function PriceButton({ coin, language }: { coin: ChartCoin; language: Language }) {
  const t = translations[language];
  const { usdShort, percent } = formats[language];
  const { prices } = useFeed();
  const dialog = useDialogStack("price");
  const { ref, shown: shownCoin, replaced } = useReplaced<ChartCoin, HTMLSpanElement>(coin);
  // after a page change the price is already known and must not fade in again
  const [late] = useState(prices[coin] === undefined);
  const { loaded } = usePriceHistory(coin, "day");

  // the line keeps showing the previous coin until the new history has arrived
  const points = loaded?.history.points;
  const linePrice = loaded && prices[loaded.coin];
  const ready = points && linePrice;
  const price = prices[shownCoin];
  if (price === undefined) return null;

  return (
    <>
      <button
        type="button"
        className="price-button"
        data-fresh={late || replaced}
        title={t.priceChart}
        onClick={() => dialog.open("price")}
      >
        <span key={shownCoin} ref={ref} className="price-text">
          <span className="price-label">{SYMBOLS[shownCoin]}</span>
          <strong>
            <AnimatedNumber value={price} format={usdShort} />
          </strong>
        </span>
        <Sparkline prices={ready ? [...resample(points, SPARK_POINTS), linePrice] : null} />
        {ready ? <Change value={priceChange(points, linePrice)} format={percent.format} /> : <b />}
      </button>
      {dialog.shown &&
        createPortal(
          <Dialog
            title={t.priceOf(SYMBOLS[shownCoin])}
            language={language}
            wide
            open={dialog.isOpen}
            onClose={dialog.close}
            onClosed={dialog.onClosed}
          >
            <PriceChart coin={shownCoin} price={price} language={language} />
          </Dialog>,
          document.body,
        )}
    </>
  );
}

function Change({ value, format }: { value: number; format: (n: number) => string }) {
  return (
    <b data-up={value >= 0}>
      <AnimatedNumber value={value} format={format} />
    </b>
  );
}

function heights(prices: number[]) {
  const [min, max] = [Math.min(...prices), Math.max(...prices)];
  return prices.map((price) => (max > min ? 90 - ((price - min) / (max - min)) * 80 : 50));
}

function Sparkline({ prices }: { prices: number[] | null }) {
  const shape = useMorph(prices && heights(prices));
  if (!shape) return <span className="sparkline" />;
  const line = shape.map((y, i) => `${(i / (shape.length - 1)) * 100},${y}`).join(" ");
  return (
    <span className="sparkline" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <polygon points={`0,100 ${line} 100,100`} />
        <polyline points={line} />
      </svg>
      <i style={{ top: `${shape.at(-1)}%` }} />
    </span>
  );
}
