"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { ASSETS, type AssetId } from "@/lib/assets";
import { priceChange, resample } from "@/lib/chart";
import { formats, translations, type Language } from "@/lib/i18n";
import { Dialog } from "./Dialog";
import { AnimatedNumber } from "./motion";
import { PriceChart } from "./PriceChart";
import { usePriceHistory } from "./usePriceHistory";

const SPARK_POINTS = 28;

type Props = { asset: AssetId; price: number; language: Language };

export function CoinPrice(props: Props) {
  const { symbol, chart } = ASSETS[props.asset];
  if (chart) return <PriceButton {...props} />;
  return (
    <p className="coin-price">
      <span className="coin-label">{symbol}</span>
      <strong>
        <AnimatedNumber value={props.price} format={formats[props.language].priceShort} />
      </strong>
    </p>
  );
}

function PriceButton({ asset, price, language }: Props) {
  const t = translations[language];
  const { priceShort, percent } = formats[language];
  const { symbol } = ASSETS[asset];
  const [open, setOpen] = useState(false);
  const { loaded } = usePriceHistory(asset, "day");
  const change = loaded && priceChange(loaded.history.points, price);

  return (
    <>
      <button
        type="button"
        className="coin-price"
        title={t.priceChart}
        onClick={() => setOpen(true)}
      >
        <span className="coin-label">{symbol}</span>
        <strong>
          <AnimatedNumber value={price} format={priceShort} />
        </strong>
        <Sparkline prices={loaded && [...resample(loaded.history.points, SPARK_POINTS), price]} />
        <b data-up={change !== null && change >= 0}>{change !== null && percent.format(change)}</b>
      </button>
      {open &&
        createPortal(
          <Dialog
            title={t.coinPrice(symbol)}
            language={language}
            wide
            onClosed={() => setOpen(false)}
          >
            <PriceChart asset={asset} price={price} language={language} />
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
