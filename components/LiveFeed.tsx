"use client";

import { addTransitionType, startTransition, useDeferredValue, useMemo, useState } from "react";
import {
  activeCount,
  amountMatches,
  DEFAULT_FILTER,
  parseRange,
  type HistoryFilter,
} from "@/lib/history-filter";
import { formats, translations, type Language } from "@/lib/i18n";
import { findLabel } from "@/lib/labels";
import { parseSearch } from "@/lib/search";
import { ratio, sizeClass } from "@/lib/size";
import type { Block } from "@/lib/types";
import { AddressName } from "./AddressName";
import { Age } from "./Age";
import { Amount } from "./Amount";
import { Backdrop } from "./Backdrop";
import { BlockStrip } from "./BlockStrip";
import { CopyButton } from "./CopyButton";
import { Details, RowButton, useDetails } from "./Details";
import { useFeed } from "./FeedProvider";
import { FilterChips, FilterPanel } from "./FilterPanel";
import { AnimatedNumber, useFlowingList } from "./motion";
import { PageTransition } from "./PageTransition";
import { TopBar } from "./TopBar";
import { useFilter } from "./useFilter";

const STRIP_LENGTH = 7;
const PAGE_SIZE = 50;

const addressMatches = (address: string | null, query: string) =>
  address !== null &&
  (address.includes(query) || findLabel(address)?.toLowerCase().includes(query) === true);

export function LiveFeed({ language }: { language: Language }) {
  const t = translations[language];
  const { integer, shortAmount, fee, time, usd, usdShort } = formats[language];

  const { blocks, ethUsd } = useFeed();
  const [filter, setFilter] = useFilter(language);
  const [search, setSearch] = useState("");
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [frozen, setFrozen] = useState<Block[] | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const details = useDetails();

  const list = frozen ?? blocks;
  const selected = list.find((b) => b.number === selectedNumber) ?? null;
  const block = selected ?? list[0];
  const queued = frozen ? blocks.filter((b) => b.number > (frozen[0]?.number ?? 0)).length : 0;
  const query = parseSearch(useDeferredValue(details.opened ? "" : search)).text;

  const shownBlocks = useMemo(() => (selected ? [selected] : list), [selected, list]);
  const amounts = useMemo(
    () => shownBlocks.flatMap((b) => b.transactions.map((tx) => tx.eth)),
    [shownBlocks],
  );
  const rows = useMemo(() => {
    const range = parseRange(filter, language);
    const matching = shownBlocks.flatMap((b) =>
      b.transactions
        .filter(
          (tx) =>
            amountMatches(tx.eth, range) &&
            (!query ||
              tx.hash.includes(query) ||
              addressMatches(tx.from, query) ||
              addressMatches(tx.to, query)),
        )
        .sort((x, y) => y.eth - x.eth)
        .map((tx) => ({ tx, block: b })),
    );
    if (!filter.amountOrder) return matching;
    const direction = filter.amountOrder === "desc" ? 1 : -1;
    return matching.sort((x, y) => direction * (y.tx.eth - x.tx.eth));
  }, [shownBlocks, filter, query, language]);

  const listRef = useFlowingList(
    `${filter.min}|${filter.max}|${filter.amountOrder}|${query}|${selectedNumber}`,
  );

  const clearSearch = () => {
    setSearch("");
    setSelectedNumber(null);
    setLimit(PAGE_SIZE);
  };
  const onDialogClosed = () => {
    const { address: fullAddress, hash } = parseSearch(search);
    if (fullAddress || hash) setSearch("");
  };
  const backToLive = () => {
    startTransition(() => {
      addTransitionType("back");
      clearSearch();
      setFrozen(null);
    });
    scrollTo({ top: 0, behavior: "smooth" });
  };
  const clearFilters = () => {
    clearSearch();
    setFilter(DEFAULT_FILTER);
  };
  const changeFilter = (f: HistoryFilter) => {
    setFilter(f);
    setLimit(PAGE_SIZE);
  };

  const total = block?.transactions.reduce((n, tx) => n + tx.eth, 0) ?? 0;
  const largest = block?.transactions.reduce((n, tx) => Math.max(n, tx.eth), 0) ?? 0;

  return (
    <>
      <PageTransition name="hero" language={language}>
        <section className="hero" aria-label={t.selectedBlock}>
          <Backdrop name="crystal" />

          <h1 className="sr-only">{t.title}</h1>
          <TopBar language={language} paused={frozen !== null} backToLive={backToLive} />

          <PageTransition name="summary" language={language}>
            {block ? (
              <div className="summary">
                <p className="block-caption">{selected ? t.yourBlock : t.latestBlock}</p>
                <p className="block-number">
                  <span className="block-prefix">{t.block}</span> {integer.format(block.number)}
                </p>
                <p className="moved">
                  <AnimatedNumber value={total} format={(n) => t.moved(shortAmount.format(n))} />
                </p>
                {ethUsd !== null && (
                  <p className="fiat">
                    <strong>
                      ≈ <AnimatedNumber value={total * ethUsd} format={usdShort} />
                    </strong>
                    <span>
                      1 ETH = <AnimatedNumber value={ethUsd} format={usd.format} />
                    </span>
                  </p>
                )}
                <p className="block-stats">
                  <span>
                    {t.transactionCount(
                      block.transactionCount,
                      integer.format(block.transactionCount),
                    )}
                  </span>
                  <span>{t.largest(shortAmount.format(largest))}</span>
                  <span>{t.baseFee(fee.format(block.baseFeeGwei))}</span>
                  <span>
                    <Age timestamp={block.timestamp} language={language} />
                  </span>
                </p>
                <button type="button" onClick={() => setFrozen(frozen ? null : blocks)}>
                  {frozen ? t.resume(queued) : t.pause}
                </button>
              </div>
            ) : (
              <p className="summary loading">{t.waiting}</p>
            )}
          </PageTransition>
        </section>
      </PageTransition>

      <PageTransition name="content" language={language}>
        <div>
          <main>
            <BlockStrip
              blocks={list.slice(1, STRIP_LENGTH + 1)}
              selected={selectedNumber}
              select={(number) => {
                setSelectedNumber(number);
                setLimit(PAGE_SIZE);
              }}
              language={language}
            />

            <section className="search" aria-label={t.filters}>
              <div className="field">
                <label htmlFor="search" className="sr-only">
                  {t.addressOrHash}
                </label>
                <input
                  id="search"
                  type="search"
                  value={search}
                  onChange={(e) => {
                    const { address: fullAddress, hash } = parseSearch(e.target.value);
                    const full = fullAddress ?? hash;
                    setSearch(e.target.value);
                    setLimit(PAGE_SIZE);
                    if (full) details.open(full);
                  }}
                  placeholder={t.searchPlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
            </section>

            <section className="ledger" aria-label={t.transactions}>
              <div className="ledger-header">
                <h2>
                  {t.transactionCount(rows.length, integer.format(rows.length))}{" "}
                  <small>
                    {selected
                      ? t.inBlock(integer.format(selected.number))
                      : t.inLastBlocks(list.length)}
                  </small>
                </h2>
                {selected && (
                  <button type="button" onClick={() => setSelectedNumber(null)}>
                    {t.allBlocks}
                  </button>
                )}
                <FilterPanel
                  filter={filter}
                  onChange={changeFilter}
                  amounts={amounts}
                  result={rows.length}
                  amountOnly
                  language={language}
                />
              </div>

              {activeCount(filter) > 0 && (
                <div className="filter-summary">
                  <FilterChips filter={filter} onChange={changeFilter} language={language} />
                </div>
              )}

              {rows.length > 0 ? (
                <ol key={filter.amountOrder} className="rows" ref={listRef}>
                  {rows.slice(0, limit).map(({ tx, block: b }) => (
                    <li
                      key={tx.hash}
                      data-key={tx.hash}
                      data-size={sizeClass(tx.eth)}
                      style={{ "--ratio": ratio(tx.eth) } as React.CSSProperties}
                    >
                      <Amount eth={tx.eth} language={language} />
                      <div className="parties">
                        <AddressButton
                          value={tx.from}
                          name={t.direction.from}
                          hint={t.openThisAddress}
                          select={details.open}
                        />
                        <span className="arrow" aria-hidden="true">
                          →
                        </span>
                        {tx.to ? (
                          <AddressButton
                            value={tx.to}
                            name={t.direction.to}
                            hint={t.openThisAddress}
                            select={details.open}
                          />
                        ) : (
                          <span className="new-contract">{t.newContract}</span>
                        )}
                      </div>
                      <p className="row-meta">
                        <span>{integer.format(b.number)}</span>
                        <time dateTime={new Date(b.timestamp * 1000).toISOString()}>
                          {time.format(b.timestamp * 1000)}
                        </time>
                      </p>
                      <CopyButton value={tx.hash} label={t.copyHash} language={language}>
                        {t.hash}
                      </CopyButton>
                      <RowButton language={language} open={() => details.open(tx.hash)} />
                    </li>
                  ))}
                </ol>
              ) : (
                list.length > 0 && (
                  <div className="empty">
                    <p>{t.noLiveMatches}</p>
                    <button type="button" onClick={clearFilters}>
                      {t.clearFilters}
                    </button>
                  </div>
                )
              )}

              {rows.length > limit && (
                <button
                  type="button"
                  className="load-more"
                  onClick={() => setLimit(limit + PAGE_SIZE)}
                >
                  {t.showMore(Math.min(PAGE_SIZE, rows.length - limit))}
                </button>
              )}
            </section>
          </main>

          <footer>{t.footnote}</footer>
        </div>
      </PageTransition>

      <Details details={details} language={language} onClosed={onDialogClosed} />
    </>
  );
}

function AddressButton({
  value,
  name,
  hint,
  select,
}: {
  value: string;
  name: string;
  hint: string;
  select: (address: string) => void;
}) {
  return (
    <button
      type="button"
      className="address"
      title={`${name}: ${value}\n${hint}`}
      aria-label={`${name} ${value}. ${hint}`}
      onClick={() => select(value)}
    >
      <AddressName address={value} />
    </button>
  );
}
