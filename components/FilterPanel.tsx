"use client";

import {
  activeCount,
  AMOUNT_ORDERS,
  DATE_ORDERS,
  DEFAULT_FILTER,
  DIRECTIONS,
  parseRange,
  rangeText,
  type HistoryFilter,
} from "@/lib/history-filter";
import { formats, translations, type Language } from "@/lib/i18n";
import { AmountRange } from "./AmountRange";
import { PopoverPanel } from "./PopoverPanel";

type Props = {
  filter: HistoryFilter;
  draft: HistoryFilter;
  onChange: (f: HistoryFilter) => void;
  amounts: number[];
  result: number | null;
  onOpen?: () => void;
  amountOnly?: boolean;
  symbol?: string;
  language: Language;
};

const ARROWS = { all: "", incoming: "↓", outgoing: "↑", desc: "↓", asc: "↑" };

export function FilterPanel({
  filter,
  draft,
  onChange,
  amounts,
  result,
  onOpen,
  amountOnly = false,
  symbol = "ETH",
  language,
}: Props) {
  const t = translations[language];
  const active = activeCount(filter);
  const { invalid } = parseRange(draft, language);
  const patch = (f: Partial<HistoryFilter>) => onChange({ ...draft, ...f });

  return (
    <PopoverPanel
      id="history-filter"
      name={t.filter}
      icon={<path d="M1 4H19M4 10H16M7 16H13" />}
      extra={active > 0 && <span className="badge">{active}</span>}
      onOpen={onOpen}
    >
      {(close) => (
        <>
          {!amountOnly && (
            <section>
              <h3>{t.directionHeading}</h3>
              <DirectionChoice
                selected={filter.direction}
                select={(direction) => patch({ direction })}
                language={language}
              />
            </section>
          )}

          <section>
            <h3>
              {t.amount} <small>{symbol}</small>
            </h3>
            <AmountRange amounts={amounts} filter={draft} onChange={patch} language={language} />
          </section>

          <section>
            <h3>{t.sortBy}</h3>
            {!amountOnly && (
              <div className="sort-row">
                <span>{t.byDate}</span>
                <div className="segmented">
                  {DATE_ORDERS.map((x) => (
                    <Option key={x} selected={filter.date === x} select={() => patch({ date: x })}>
                      {t.sortOptions[x]}
                    </Option>
                  ))}
                </div>
              </div>
            )}
            <div className="sort-row">
              <span>{t.byAmount}</span>
              <div className="segmented">
                {AMOUNT_ORDERS.map((x) => (
                  <Option
                    key={x}
                    selected={filter.amountOrder === x}
                    arrow={ARROWS[x]}
                    select={() => patch({ amountOrder: filter.amountOrder === x ? null : x })}
                  >
                    {t.sortOptions[x]}
                  </Option>
                ))}
              </div>
            </div>
          </section>

          <div className="panel-footer">
            <button
              type="button"
              disabled={!active && !invalid}
              onClick={() => onChange(DEFAULT_FILTER)}
            >
              {t.reset}
            </button>
            <button type="button" disabled={invalid} onClick={close}>
              {result === null
                ? t.scanning
                : t.showResults(
                    result,
                    formats[language].integer.format(result),
                    amountOnly || symbol !== "ETH",
                  )}
            </button>
          </div>
        </>
      )}
    </PopoverPanel>
  );
}

export function DirectionChoice({
  selected,
  select,
  language,
}: {
  selected: HistoryFilter["direction"];
  select: (direction: HistoryFilter["direction"]) => void;
  language: Language;
}) {
  const t = translations[language];
  return (
    <div className="segmented">
      {DIRECTIONS.map((d) => (
        <Option key={d} selected={selected === d} arrow={ARROWS[d]} select={() => select(d)}>
          {d === "all" ? t.all : t.directions[d]}
        </Option>
      ))}
    </div>
  );
}

function Option({
  selected,
  arrow,
  select,
  children,
}: {
  selected: boolean;
  arrow?: string;
  select: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" aria-pressed={selected} onClick={select}>
      {children}
      {arrow && <span aria-hidden="true">{arrow}</span>}
    </button>
  );
}

export function FilterChips({
  filter,
  draft,
  onChange,
  symbol = "ETH",
  language,
}: Pick<Props, "filter" | "draft" | "onChange" | "symbol" | "language">) {
  const t = translations[language];
  const { min, max } = filter;
  const chips: [string, Partial<HistoryFilter>][] = [];
  if (filter.direction !== "all") {
    chips.push([t.directions[filter.direction], { direction: "all" }]);
  }
  if (min || max) {
    chips.push([`${rangeText(min, max)} ${symbol}`, { min: "", max: "" }]);
  }
  if (filter.date !== "newest") chips.push([t.sortOptions.oldest, { date: "newest" }]);
  if (filter.amountOrder) {
    chips.push([t.sortOptions[filter.amountOrder], { amountOrder: null }]);
  }

  return (
    <ul className="chips">
      {chips.map(([caption, remove]) => (
        <li key={Object.keys(remove)[0]}>
          <button
            type="button"
            aria-label={`${t.remove}: ${caption}`}
            onClick={() => onChange({ ...draft, ...remove })}
          >
            {caption}
            <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
              <path d="M1 1L11 11M11 1L1 11" />
            </svg>
          </button>
        </li>
      ))}
    </ul>
  );
}
