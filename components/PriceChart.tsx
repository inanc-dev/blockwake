"use client";

import { useMemo, useState } from "react";
import {
  nearestPoint,
  priceChange,
  priceTicks,
  resample,
  sumVolumes,
  withLivePrice,
} from "@/lib/chart";
import { formats, translations, type Language } from "@/lib/i18n";
import type { ChartCoin, PriceRange } from "@/lib/types";
import { AnimatedNumber, useMorph } from "./motion";
import { usePriceHistory } from "./usePriceHistory";

const RANGES: PriceRange[] = ["day", "week", "month", "year"];
const LINE_POINTS = 160;
const BARS = 56;
const TOP = 12;
const BOTTOM = 74;
const TIME_LABELS = [0, 0.25, 0.5, 0.75, 1];

type Props = { coin: ChartCoin; price: number; language: Language };

export function PriceChart({ coin, price, language }: Props) {
  const t = translations[language];
  const { usd, usdShort, percent, date, day, tick, integer } = formats[language];
  const [range, setRange] = useState<PriceRange>("day");
  const [pointer, setPointer] = useState<number | null>(null);
  const { loaded, failed, retry } = usePriceHistory(coin, range);

  // reading the clock on every render would restart the animation forever
  const history = useMemo(
    () => loaded && withLivePrice(loaded.history, price, Date.now() / 1000),
    [loaded, price],
  );
  const points = history?.points ?? [];
  const prices = points.map((p) => p[1]);
  const [min, max] = [Math.min(...prices), Math.max(...prices)];
  const [start, end] = [points[0]?.[0] ?? 0, points.at(-1)?.[0] ?? 1];

  const x = (time: number) => ((time - start) / (end - start)) * 100;
  const y = (value: number) =>
    max > min ? BOTTOM - ((value - min) / (max - min)) * (BOTTOM - TOP) : (TOP + BOTTOM) / 2;

  const bars = history && sumVolumes(history, BARS);
  const busiest = bars ? Math.max(...bars, Number.EPSILON) : 1;
  const line = useMorph(history && resample(points, LINE_POINTS).map(y));
  const heights = useMorph(bars && bars.map((eth) => (eth / busiest) * 100));

  const change = history ? priceChange(points) : 0;
  const startY = history ? y(points[0][1]) : 0;
  const picked = history && pointer !== null ? nearestPoint(points, pointer) : null;
  const outline = line?.map((v, i) => `${(i / (LINE_POINTS - 1)) * 100},${v}`).join(" ");

  const follow = (e: React.PointerEvent) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    setPointer(start + ((e.clientX - left) / width) * (end - start));
  };
  const peak = (value: number, label: string, side: "high" | "low") => {
    const [time] = points[prices.indexOf(value)];
    return (
      <span
        className="price-peak"
        data-side={side}
        style={
          {
            left: `${x(time)}%`,
            top: `${y(value)}%`,
            "--shift": `${-x(time)}%`,
          } as React.CSSProperties
        }
      >
        {label} {usdShort(value)}
      </span>
    );
  };

  return (
    <div className="price-chart">
      <div className="price-head">
        <div>
          <p className="price-now">
            <AnimatedNumber value={price} format={usd.format} />
          </p>
          <p className="price-change">
            {history && (
              <>
                <b data-up={change >= 0}>
                  {change >= 0 ? "▲" : "▼"} {percent.format(Math.abs(change)).replace("+", "")}
                </b>{" "}
                {usd.format(Math.abs(price - points[0][1]))}{" "}
              </>
            )}
            <span>{t.priceRanges[loaded?.range ?? range].long}</span>
          </p>
        </div>
        <div
          className="price-ranges"
          role="group"
          aria-label={t.priceRange}
          style={{ "--picked": RANGES.indexOf(range) } as React.CSSProperties}
        >
          {RANGES.map((option) => (
            <button
              key={option}
              type="button"
              title={t.priceRanges[option].long}
              aria-pressed={option === range}
              onClick={() => setRange(option)}
            >
              {t.priceRanges[option].short}
            </button>
          ))}
        </div>
      </div>

      {failed && loaded?.range !== range ? (
        <div className="empty price-plot" role="alert">
          <p>{t.priceError}</p>
          <button type="button" onClick={retry}>
            {t.tryAgain}
          </button>
        </div>
      ) : (
        <div
          className="price-plot"
          data-loading={loaded?.range !== range}
          onPointerDown={follow}
          onPointerMove={follow}
          onPointerLeave={() => setPointer(null)}
        >
          {history && outline && (
            <>
              {priceTicks(min, max).map((value) => (
                <span key={value} className="price-tick" style={{ top: `${y(value)}%` }}>
                  <small>{usdShort(value)}</small>
                </span>
              ))}

              <div className="price-bars" aria-hidden="true">
                {heights?.map((height, i) => (
                  <i key={i} style={{ height: `${height}%` }} />
                ))}
              </div>

              {(["above", "below"] as const).map((side) => (
                <svg
                  key={side}
                  data-side={side}
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  style={{
                    clipPath:
                      side === "above"
                        ? `inset(-5% 0 ${100 - startY}% 0)`
                        : `inset(${startY}% 0 0 0)`,
                  }}
                >
                  <linearGradient id={`price-${side}`} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopOpacity="0.5" />
                    <stop offset="1" stopOpacity="0" />
                  </linearGradient>
                  <polygon points={`0,80 ${outline} 100,80`} fill={`url(#price-${side})`} />
                  <polyline points={outline} />
                </svg>
              ))}

              <span className="price-start" style={{ top: `${startY}%` }} />
              {picked === null && (
                <>
                  {peak(max, t.highest, "high")}
                  {peak(min, t.lowest, "low")}
                </>
              )}
              <i className="price-live" style={{ top: `${y(price)}%` }} />

              {picked && (
                <>
                  <i className="price-rule" style={{ left: `${x(picked[0])}%` }} />
                  <i
                    className="price-dot"
                    style={{ left: `${x(picked[0])}%`, top: `${y(picked[1])}%` }}
                  />
                  <p
                    className="price-tip"
                    style={{ left: `${x(picked[0])}%`, translate: `${-x(picked[0])}% 0` }}
                  >
                    <b>{usd.format(picked[1])}</b>
                    <span data-up={picked[1] >= points[0][1]}>
                      {percent.format(priceChange(points, picked[1]))}
                    </span>
                    <small>
                      {(loaded!.range === "year" ? day : date).format(picked[0] * 1000)}
                    </small>
                  </p>
                </>
              )}
            </>
          )}
        </div>
      )}

      <p className="price-times" aria-hidden="true">
        {TIME_LABELS.map((part) => (
          <span key={part}>
            {history && tick[loaded!.range].format((start + (end - start) * part) * 1000)}
          </span>
        ))}
      </p>

      {history && (
        <dl className="price-stats">
          <div>
            <dt>{t.lowest}</dt>
            <dd>{usd.format(min)}</dd>
          </div>
          <div className="price-span" aria-hidden="true">
            <i
              style={{
                left: `${((price - min) / (max - min || 1)) * 100}%`,
              }}
            />
          </div>
          <div>
            <dt>{t.highest}</dt>
            <dd>{usd.format(max)}</dd>
          </div>
          <div className="price-volume">
            <dt>{t.volume}</dt>
            <dd>
              {integer.format(Math.round(bars!.reduce((a, b) => a + b, 0)))}{" "}
              {coin === "wbtc" ? "BTC" : "ETH"}
            </dd>
          </div>
        </dl>
      )}
      <p className="price-source">
        {t.priceSource} {coin === "wbtc" && t.bitcoinChart}
      </p>
    </div>
  );
}
