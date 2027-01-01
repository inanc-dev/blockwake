"use client";

import {
  addTransitionType,
  startTransition,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";
import { inEth, netGains, SYMBOLS, transfersOf, type Coin } from "@/lib/coins";
import {
  activeCount,
  amountMatches,
  DEFAULT_FILTER,
  parseRange,
  type HistoryFilter,
} from "@/lib/history-filter";
import { formats, translations, type Language } from "@/lib/i18n";
import { findLabel } from "@/lib/labels";
import { FIRST_BLOCK, parseSearch } from "@/lib/search";
import { rowSize } from "@/lib/size";
import { SOLIDS } from "@/lib/solids";
import type { Block } from "@/lib/types";
import { AddressName } from "./AddressName";
import { Age } from "./Age";
import { Amount } from "./Amount";
import { Backdrop } from "./Backdrop";
import { BlockStrip } from "./BlockStrip";
import { useCoin } from "./CoinProvider";
import { CoinSwitch } from "./CoinSwitch";
import { CopyButton } from "./CopyButton";
import { Details, RowButton, useDetails } from "./Details";
import { useFeed } from "./FeedProvider";
import { FilterChips, FilterPanel } from "./FilterPanel";
import { Footer } from "./Footer";
import { AnimatedNumber, useFadeOut, useFlowingList } from "./motion";
import { PageTransition } from "./PageTransition";
import { TopBar } from "./TopBar";
import { useBlockLookup } from "./useBlockLookup";
import { useFilter } from "./useFilter";

const FIRST_ROWS = 15;
const MORE_ROWS = 30;

const addressMatches = (address: string | null, query: string) =>
  address !== null &&
  (address.includes(query) || findLabel(address)?.toLowerCase().includes(query) === true);

export function LiveFeed({ language }: { language: Language }) {
  const t = translations[language];
  const { integer, shortAmount, rowAmount, fee, time, date, usdShort } = formats[language];

  const { blocks, prices } = useFeed();
  const [coin, setCoin] = useCoin();
  const [filter, setFilter] = useFilter(language);
  const [search, setSearch] = useState("");
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [frozen, setFrozen] = useState<Block[] | null>(null);
  const [limit, setLimit] = useState(FIRST_ROWS);
  const details = useDetails();
  const listRef = useRef<HTMLOListElement>(null);
  const listedNumber = useFadeOut(selectedNumber, listRef);
  const listedCoin = useFadeOut(coin, listRef);

  const showBlock = (number: number | null) => {
    setSelectedNumber(number);
    setLimit(FIRST_ROWS);
  };
  const lookup = useBlockLookup((number) => {
    setSearch("");
    showBlock(number);
  });

  const list = frozen ?? blocks;
  const findBlock = (number: number | null) =>
    [...list, lookup.block].find((b) => b?.number === number) ?? null;
  const selected = findBlock(selectedNumber);
  const listed = findBlock(listedNumber);
  const typed = parseSearch(search);
  const notMined = typed.block !== null && blocks.length > 0 && typed.block > blocks[0].number;
  const lookupStatus = notMined ? "missing" : lookup.status;
  const block = selected ?? list[0];
  const queued = frozen ? blocks.filter((b) => b.number > (frozen[0]?.number ?? 0)).length : 0;
  const query = parseSearch(
    useDeferredValue(details.opened || typed.block !== null ? "" : search),
  ).text;

  const shownBlocks = useMemo(() => (listed ? [listed] : list), [listed, list]);
  const amounts = useMemo(
    () => shownBlocks.flatMap((b) => transfersOf(b, listedCoin).map((tx) => tx.amount)),
    [shownBlocks, listedCoin],
  );
  const rows = useMemo(() => {
    const range = parseRange(filter, language);
    const matching = shownBlocks.flatMap((b) =>
      transfersOf(b, listedCoin)
        .filter(
          (tx) =>
            amountMatches(tx.amount, range) &&
            (!query ||
              tx.hash.includes(query) ||
              addressMatches(tx.from, query) ||
              addressMatches(tx.to, query)),
        )
        .sort((x, y) => y.amount - x.amount)
        .map((tx) => ({ tx, block: b })),
    );
    if (!filter.amountOrder) return matching;
    const direction = filter.amountOrder === "desc" ? 1 : -1;
    return matching.sort((x, y) => direction * (y.tx.amount - x.tx.amount));
  }, [shownBlocks, listedCoin, filter, query, language]);

  useFlowingList(
    listRef,
    `${filter.min}|${filter.max}|${filter.amountOrder}|${query}`,
    `${listedCoin}|${listedNumber}`,
  );

  const clearSearch = () => {
    setSearch("");
    setSelectedNumber(null);
    setLimit(FIRST_ROWS);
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
  const openTypedBlock = () => {
    if (typed.block === null || notMined) return;
    if (!list.some((b) => b.number === typed.block)) return void lookup.open(typed.block);
    setSearch("");
    showBlock(typed.block);
  };
  const changeFilter = (f: HistoryFilter) => {
    setFilter(f);
    setLimit(FIRST_ROWS);
  };

  const changeCoin = (next: Coin) => {
    setCoin(next);
    setLimit(FIRST_ROWS);
  };

  const gains = block ? netGains(transfersOf(block, coin)) : [];
  const total = gains.reduce((a, b) => a + b, 0);
  const largest = Math.max(0, ...gains);
  const price = prices[coin];
  const symbol = SYMBOLS[coin];
  const summaryAmount = coin === "eth" ? shortAmount.format : rowAmount;

  return (
    <>
      <PageTransition name="hero" language={language}>
        <section className="hero" aria-label={t.selectedBlock}>
          <Backdrop scene={coin} solid={SOLIDS[coin]} />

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
                  <AnimatedNumber
                    value={total}
                    format={(n) => t.moved(n > 0 ? summaryAmount(n) : "0", symbol)}
                  />
                </p>
                {price !== undefined && (
                  <p className="fiat">
                    <strong>
                      ≈ <AnimatedNumber value={total * price} format={usdShort} />
                    </strong>
                  </p>
                )}
                <p className="block-stats">
                  <span>
                    {t.transactionCount(
                      block.transactionCount,
                      integer.format(block.transactionCount),
                    )}
                  </span>
                  {largest > 0 && <span>{t.largest(summaryAmount(largest), symbol)}</span>}
                  {block.baseFeeGwei > 0 && <span>{t.baseFee(fee.format(block.baseFeeGwei))}</span>}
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
          <CoinSwitch coin={coin} language={language} select={changeCoin} />
        </section>
      </PageTransition>

      <PageTransition name="content" language={language}>
        <div>
          <main>
            <BlockStrip
              blocks={list.slice(1)}
              selected={list.includes(selected!) ? selectedNumber : null}
              select={showBlock}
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
                    lookup.cancel();
                    setLimit(FIRST_ROWS);
                    if (full) details.open(full);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") openTypedBlock();
                  }}
                  placeholder={t.searchPlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                />
                {typed.block !== null &&
                  (typed.block >= FIRST_BLOCK || lookupStatus !== "idle") && (
                    <button
                      type="button"
                      className="block-lookup"
                      data-status={lookupStatus}
                      disabled={lookupStatus !== "idle" && lookupStatus !== "error"}
                      aria-live="polite"
                      onClick={openTypedBlock}
                    >
                      {t.blockLookup[lookupStatus]}
                    </button>
                  )}
              </div>
            </section>

            <section className="ledger" aria-label={t.transactions}>
              <div className="ledger-header">
                <h2 key={`${listedCoin}|${listedNumber}`}>
                  {(listedCoin === "eth" ? t.transactionCount : t.transferCount)(
                    rows.length,
                    integer.format(rows.length),
                  )}
                  {!listed && <small> {t.inLastBlocks(list.length)}</small>}
                </h2>
                {listed && (
                  <button
                    type="button"
                    className="block-chip"
                    title={t.allBlocks}
                    aria-label={`${t.block} ${integer.format(listed.number)}. ${t.allBlocks}`}
                    onClick={() => setSelectedNumber(null)}
                  >
                    {t.block} {integer.format(listed.number)}
                    <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
                      <path d="M1 1L11 11M11 1L1 11" />
                    </svg>
                  </button>
                )}
                <FilterPanel
                  filter={filter}
                  onChange={changeFilter}
                  amounts={amounts}
                  result={rows.length}
                  amountOnly
                  symbol={symbol}
                  language={language}
                />
              </div>

              {activeCount(filter) > 0 && (
                <div className="filter-summary">
                  <FilterChips
                    filter={filter}
                    onChange={changeFilter}
                    symbol={symbol}
                    language={language}
                  />
                </div>
              )}

              {rows.length > 0 ? (
                <ol key={filter.amountOrder} className="rows" ref={listRef}>
                  {rows.slice(0, limit).map(({ tx, block: b }) => (
                    <li
                      key={tx.key}
                      data-key={tx.key}
                      {...rowSize(inEth(tx.amount, listedCoin, prices))}
                    >
                      <Amount value={tx.amount} coin={listedCoin} language={language} />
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
                          {(listed && !list.includes(listed) ? date : time).format(
                            b.timestamp * 1000,
                          )}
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
                    <p>
                      {!listed
                        ? t.noLiveMatches
                        : amounts.length
                          ? t.noMatches
                          : listed.transactionCount
                            ? t.noTransfers(SYMBOLS[listedCoin])
                            : t.emptyBlock}
                    </p>
                    {(!listed || amounts.length > 0) && (
                      <button type="button" onClick={clearFilters}>
                        {t.clearFilters}
                      </button>
                    )}
                  </div>
                )
              )}

              {rows.length > limit && (
                <button
                  type="button"
                  className="load-more"
                  onClick={() => setLimit(limit + MORE_ROWS)}
                >
                  {t.showMore(Math.min(MORE_ROWS, rows.length - limit))}
                </button>
              )}
            </section>
          </main>

          <Footer note={t.footnote} language={language} />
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
