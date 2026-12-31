"use client";

import { useMemo, useState } from "react";
import { ASSETS, type AssetId } from "@/lib/assets";
import {
  nearestPoint,
  priceChange,
  priceTicks,
  resample,
  sumVolumes,
  withLivePrice,
} from "@/lib/chart";
import { formats, translations, type Language } from "@/lib/i18n";
import type { Candle, PriceRange } from "@/lib/types";
import { Choice } from "./Choice";
import { AnimatedNumber, useMorph } from "./motion";
import { PriceCandles } from "./PriceCandles";
import { usePriceHistory } from "./usePriceHistory";

const RANGES: PriceRange[] = ["day", "week", "month", "year"];
const STYLES = ["line", "candles"] as const;
const STYLE_KEY = "blockwake-chart-style";
const LINE_POINTS = 160;
const BARS = 56;
const TOP = 12;
const BOTTOM = 78;
const TIME_LABELS = [0, 0.25, 0.5, 0.75, 1];

type Props = { asset: AssetId; price: number; language: Language };

export function PriceChart({ asset, price, language }: Props) {
  const t = translations[language];
  const { price: formatPrice, priceShort, percent, date, day, span: spanTime, weekSpan, tick, integer } =
    formats[language];
  const [range, setRange] = useState<PriceRange>("day");
  const [style, setStyle] = useState<(typeof STYLES)[number]>(() =>
    localStorage.getItem(STYLE_KEY) === "candles" ? "candles" : "line",
  );
  const [pointer, setPointer] = useState<number | null>(null);
  const { loaded, failed, retry } = usePriceHistory(asset, range);
  const { symbol, market } = ASSETS[asset];

  // a new time on every render would change the lines, which renders again and never ends
  const history = useMemo(
    () => loaded && withLivePrice(loaded.history, price, Date.now() / 1000),
    [loaded, price],
  );
  const points = history?.points ?? [];
  const prices = points.map((p) => p[1]);
  const candles = style === "candles" && history ? history.candles : null;
  const min = Math.min(...(candles ? candles.map((c) => c[3]) : prices));
  const max = Math.max(...(candles ? candles.map((c) => c[2]) : prices));
  const [start, end] = [points[0]?.[0] ?? 0, points.at(-1)?.[0] ?? 1];

  const x = (time: number) => ((time - start) / (end - start)) * 100;
  const y = (value: number) =>
    max > min ? BOTTOM - ((value - min) / (max - min)) * (BOTTOM - TOP) : (TOP + BOTTOM) / 2;

  // the first and last candle only cover the part of their time inside the range
  const span = ([time]: Candle): [number, number] => [
    Math.max(start, time),
    Math.min(end, time + history!.candleStep),
  ];
  const middle = (candle: Candle) => span(candle).reduce((a, b) => a + b) / 2;

  const bars = history && sumVolumes(history, BARS);
  const busiest = bars ? Math.max(...bars, Number.EPSILON) : 1;
  const line = useMorph(history && resample(points, LINE_POINTS).map(y));
  const heights = useMorph(bars && bars.map((eth) => (eth / busiest) * 100));

  const change = history ? priceChange(points) : 0;
  const startY = history ? y(points[0][1]) : 0;
  const picked = history && !candles && pointer !== null ? nearestPoint(points, pointer) : null;
  const pickedCandle =
    candles && pointer !== null ? (candles.findLast((c) => c[0] <= pointer) ?? candles[0]) : null;
  const outline = line?.map((v, i) => `${(i / (LINE_POINTS - 1)) * 100},${v}`).join(" ");

  const candleTime = (candle: Candle) => {
    const [from, to] = span(candle);
    return loaded!.range === "year"
      ? weekSpan.formatRange(from * 1000, to * 1000 - 1)
      : spanTime.formatRange(from * 1000, to * 1000);
  };
  const pickStyle = (next: typeof style) => {
    setStyle(next);
    localStorage.setItem(STYLE_KEY, next);
  };
  const follow = (e: React.PointerEvent) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    setPointer(start + ((e.clientX - left) / width) * (end - start));
  };
  const peak = (value: number, label: string, side: "high" | "low") => {
    const time = candles
      ? middle(candles.find((c) => c[side === "high" ? 2 : 3] === value)!)
      : points[prices.indexOf(value)][0];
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
        {label} {priceShort(value)}
      </span>
    );
  };

  return (
    <div className="price-chart">
      <div className="price-head">
        <div>
          <p className="price-now">
            <AnimatedNumber value={price} format={formatPrice} />
          </p>
          <p className="price-change">
            {history && (
              <>
                <b data-up={change >= 0}>
                  {change >= 0 ? "▲" : "▼"} {percent.format(Math.abs(change)).replace("+", "")}
                </b>{" "}
                {formatPrice(Math.abs(price - points[0][1]))}{" "}
              </>
            )}
            <span>{t.priceRanges[loaded?.range ?? range].long}</span>
          </p>
        </div>
        <div className="price-choices">
          <Choice
            label={t.chartStyle}
            options={STYLES.map((value) => ({ value, text: t.chartStyles[value] }))}
            picked={style}
            onPick={pickStyle}
          />
          <Choice
            label={t.priceRange}
            options={RANGES.map((value) => ({
              value,
              text: t.priceRanges[value].short,
              title: t.priceRanges[value].long,
            }))}
            picked={range}
            onPick={setRange}
          />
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
                  <small>{priceShort(value)}</small>
                </span>
              ))}

              {candles ? (
                <PriceCandles candles={candles} span={span} x={x} y={y} />
              ) : (
                <>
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
                      <polygon points={`0,82 ${outline} 100,82`} fill={`url(#price-${side})`} />
                      <polyline points={outline} />
                    </svg>
                  ))}
                </>
              )}

              <span className="price-start" style={{ top: `${startY}%` }} />
              {!picked && !pickedCandle && (
                <>
                  {peak(max, t.highest, "high")}
                  {peak(min, t.lowest, "low")}
                </>
              )}
              <i
                className="price-live"
                data-beside={candles !== null}
                style={{ top: `${y(price)}%` }}
              />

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
                    <b>{formatPrice(picked[1])}</b>
                    <span data-up={picked[1] >= points[0][1]}>
                      {percent.format(priceChange(points, picked[1]))}
                    </span>
                    <small>
                      {(loaded!.range === "year" ? day : date).format(picked[0] * 1000)}
                    </small>
                  </p>
                </>
              )}

              {pickedCandle && (
                <>
                  <i className="price-rule" style={{ left: `${x(middle(pickedCandle))}%` }} />
                  <div
                    className="price-tip"
                    data-beside={x(middle(pickedCandle)) < 60 ? "right" : "left"}
                    style={{ "--at": `${x(middle(pickedCandle))}%` } as React.CSSProperties}
                  >
                    <dl>
                      {(
                        [
                          [t.openingPrice, pickedCandle[1]],
                          [t.highest, pickedCandle[2]],
                          [t.lowest, pickedCandle[3]],
                          [t.closingPrice, pickedCandle[4]],
                        ] as const
                      ).map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{formatPrice(value)}</dd>
                        </div>
                      ))}
                    </dl>
                    <span data-up={pickedCandle[4] >= pickedCandle[1]}>
                      {percent.format(pickedCandle[4] / pickedCandle[1] - 1)}
                    </span>
                    <small>{candleTime(pickedCandle)}</small>
                  </div>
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
            <dd>{formatPrice(min)}</dd>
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
            <dd>{formatPrice(max)}</dd>
          </div>
          <div className="price-volume">
            <dt>{t.volume}</dt>
            <dd>{integer.format(Math.round(bars!.reduce((a, b) => a + b, 0)))} {market}</dd>
          </div>
        </dl>
      )}
      <p className="price-source">
        {t.priceSource} {asset === "eth" && t.priceFallback}{" "}
        {market !== symbol && t.priceProxy(symbol, market)} {t.priceStart} {candles && t.priceRanges[loaded!.range].candle}
      </p>
    </div>
  );
}
