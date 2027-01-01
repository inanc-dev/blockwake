"use client";

import { useMemo } from "react";
import { parseAmount, parseRange, type HistoryFilter } from "@/lib/history-filter";
import { formats, translations, type Language } from "@/lib/i18n";
import { useMorph } from "./motion";

const BINS = 28;
const SMALLEST = 0.0001;
const BASELINE = 96;

type Props = {
  amounts: number[];
  filter: HistoryFilter;
  onChange: (filter: Partial<HistoryFilter>) => void;
  language: Language;
};

export function AmountRange({ amounts, filter, onChange, language }: Props) {
  const t = translations[language];
  const { rowAmount, rounded } = formats[language];
  const { invalid } = parseRange(filter, language);

  const { lowest, highest, heights } = useMemo(() => {
    const filled = amounts.filter((eth) => eth >= SMALLEST);
    if (!filled.length) {
      return { lowest: SMALLEST, highest: 1, heights: Array<number>(BINS).fill(100) };
    }
    const min = filled.reduce((a, b) => Math.min(a, b));
    const max = Math.max(
      filled.reduce((a, b) => Math.max(a, b)),
      min * 10,
    );
    const bins = new Array<number>(BINS).fill(0);
    for (const eth of filled) {
      const position = Math.log(eth / min) / Math.log(max / min);
      bins[Math.min(BINS - 1, Math.floor(position * BINS))]++;
    }
    const peak = Math.max(...bins);
    return {
      lowest: min,
      highest: max,
      heights: bins.map((n) => BASELINE - Math.sqrt(n / peak) * 88),
    };
  }, [amounts]);

  // the scale moves together with the line, so the handles glide instead of jumping
  const [logLow, logHigh, ...shape] = useMorph([Math.log(lowest), Math.log(highest), ...heights])!;
  const [low, high] = [Math.exp(logLow), Math.exp(logHigh)];
  const points = shape.map((y, i) => `${(((i + 0.5) / BINS) * 100).toFixed(2)},${y.toFixed(1)}`);
  const line = `0,${Math.max(BASELINE, shape[0])} ${points.join(" ")} 100,${Math.max(BASELINE, shape[BINS - 1])}`;

  const position = (text: string, fallback: number) => {
    const n = parseAmount(text, language);
    if (typeof n !== "number") return fallback;
    if (n <= low) return 0;
    return Math.min(100, (Math.log(n / low) / Math.log(high / low)) * 100);
  };
  const left = position(filter.min, 0);
  const right = Math.max(left, position(filter.max, 100));
  const value = (p: number) => rounded.format(low * (high / low) ** (p / 100));

  return (
    <div className="range">
      <div className="range-chart">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={`0,100 ${line} 100,100`} />
          <polyline points={line} />
        </svg>
        <svg
          className="range-selected"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          style={{ clipPath: `inset(0 ${100 - right}% 0 ${left}%)` }}
        >
          <polygon points={`0,100 ${line} 100,100`} />
          <polyline points={line} />
        </svg>
        <input
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={left}
          aria-label={t.minLabel}
          aria-valuetext={filter.min || t.noLimit}
          style={{ zIndex: left > 50 ? 2 : 1 }}
          onChange={(e) => {
            const p = Math.min(Number(e.target.value), right);
            onChange({ min: p <= 0 ? "" : value(p) });
          }}
        />
        <input
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={right}
          aria-label={t.maxLabel}
          aria-valuetext={filter.max || t.noLimit}
          style={{ zIndex: 1 }}
          onChange={(e) => {
            const p = Math.max(Number(e.target.value), left);
            onChange({ max: p >= 100 ? "" : value(p) });
          }}
        />
      </div>

      <div className="range-inputs">
        {(["min", "max"] as const).map((field) => (
          <label key={field}>
            <span>{field === "min" ? t.minLabel : t.maxLabel}</span>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={rowAmount(field === "min" ? lowest : highest)}
              value={filter[field]}
              aria-invalid={invalid}
              maxLength={16}
              onChange={(e) => onChange({ [field]: e.target.value.replace(/[^\d.,]/g, "") })}
            />
          </label>
        ))}
      </div>
      {invalid && (
        <p className="range-error" role="alert">
          {t.invalidRange}
        </p>
      )}
    </div>
  );
}
