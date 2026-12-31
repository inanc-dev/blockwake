"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { priceChange, resample } from "@/lib/chart";
import { formats, translations, type Language } from "@/lib/i18n";
import { Dialog } from "./Dialog";
import { AnimatedNumber } from "./motion";
import { PriceChart } from "./PriceChart";
import { usePriceHistory } from "./usePriceHistory";

const SPARK_POINTS = 28;

export function EthPrice({ price, language }: { price: number; language: Language }) {
  const t = translations[language];
  const { usdShort, percent } = formats[language];
  const [open, setOpen] = useState(false);
  const { loaded } = usePriceHistory("day");
  const change = loaded && priceChange(loaded.history.points, price);

  return (
    <>
      <button
        type="button"
        className="eth-price"
        title={t.priceChart}
        onClick={() => setOpen(true)}
      >
        <span className="eth-label">ETH</span>
        <strong>
          <AnimatedNumber value={price} format={usdShort} />
        </strong>
        <Sparkline prices={loaded && [...resample(loaded.history.points, SPARK_POINTS), price]} />
        <b data-up={change !== null && change >= 0}>{change !== null && percent.format(change)}</b>
      </button>
      {open &&
        createPortal(
          <Dialog title={t.ethPrice} language={language} wide onClosed={() => setOpen(false)}>
            <PriceChart price={price} language={language} />
          </Dialog>,
          document.body,
        )}
    </>
  );
}

function Sparkline({ prices }: { prices: number[] | null }) {
  if (!prices) return <span className="sparkline" />;
  const [min, max] = [Math.min(...prices), Math.max(...prices)];
  const y = (price: number) => (max > min ? 90 - ((price - min) / (max - min)) * 80 : 50);
  const line = prices.map((p, i) => `${(i / (prices.length - 1)) * 100},${y(p)}`).join(" ");
  return (
    <span className="sparkline" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <polygon points={`0,100 ${line} 100,100`} />
        <polyline points={line} />
      </svg>
      <i style={{ top: `${y(prices.at(-1)!)}%` }} />
    </span>
  );
}
