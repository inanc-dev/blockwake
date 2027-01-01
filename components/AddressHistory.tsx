"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  activeCount,
  applyFilter,
  directionMatches,
  needsScan,
  type HistoryFilter,
} from "@/lib/history-filter";
import { inEth, SYMBOLS, type Coin } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import { addressPath } from "@/lib/paths";
import { rowSize } from "@/lib/size";
import { stone } from "@/lib/solids";
import { AddressName } from "./AddressName";
import { AddressTitle } from "./AddressTitle";
import { Age } from "./Age";
import { AlertSettings } from "./AlertSettings";
import { Amount } from "./Amount";
import { Backdrop } from "./Backdrop";
import { useCoin } from "./CoinProvider";
import { CoinSwitch } from "./CoinSwitch";
import { CopyButton } from "./CopyButton";
import { Details, RowButton, useDetails } from "./Details";
import { useFeed } from "./FeedProvider";
import { FilterChips, FilterPanel } from "./FilterPanel";
import { Footer } from "./Footer";
import { AnimatedNumber, useFlowingList } from "./motion";
import { OtherBalances } from "./OtherBalances";
import { PageTransition } from "./PageTransition";
import { TopBar } from "./TopBar";
import { useFilter } from "./useFilter";
import { useHistory } from "./useHistory";
import { useWatchlist } from "./WatchlistProvider";
import { animateWatch, WatchTransition } from "./WatchTransition";

const PAGE_SIZE = 50;

type Props = { address: string; requestedCoin: Coin | null; language: Language };

export function AddressHistory({ address, requestedCoin, language }: Props) {
  const t = translations[language];
  const { amount, date, usd, integer } = formats[language];
  const { prices } = useFeed();
  const [coin, setCoin] = useCoin();
  const { watchlist, ready, watch, unwatch } = useWatchlist();
  const watched = watchlist.find((w) => w.address === address);
  const details = useDetails();
  const gem = useMemo(() => stone(address), [address]);

  // opens with the coin of the alert, or else the one it was saved with
  const openingCoin = requestedCoin ?? watched?.coin;
  useLayoutEffect(() => {
    if (ready && openingCoin) setCoin(openingCoin);
  }, [ready]);

  const [name, setName] = useState("");
  const [filter, setFilter] = useFilter(language);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [panelOpened, setPanelOpened] = useState(false);
  const oldestFirst = filter.date === "oldest";
  const active = needsScan(filter);
  const history = useHistory(address, coin, oldestFirst, active || panelOpened);
  const { transactions, listedCoin, balances, status, changing, updatedAt, refreshState, hasMore } =
    history;
  const balance = balances?.[coin] ?? null;
  const price = prices[coin];

  const visible = useMemo(
    () => applyFilter(transactions, filter, language),
    [transactions, filter, language],
  );
  const amounts = useMemo(
    () =>
      transactions.filter((tx) => directionMatches(tx, filter.direction)).map((tx) => tx.amount),
    [transactions, filter.direction],
  );
  const filterKey = `${listedCoin}-${filter.direction}-${filter.amountOrder}-${oldestFirst !== changing}`;
  const listRef = useRef<HTMLOListElement>(null);
  useFlowingList(listRef, `${filterKey}|${filter.min}|${filter.max}`);

  const changeFilter = (f: HistoryFilter) => {
    setFilter(f);
    setLimit(PAGE_SIZE);
  };
  const changeCoin = (next: Coin) => {
    setCoin(next);
    setLimit(PAGE_SIZE);
  };
  const moreLabel = oldestFirst ? t.showNewer : t.showOlder;
  const showOlder = () => {
    setLimit(limit + PAGE_SIZE);
    if (hasMore && visible.length < limit + PAGE_SIZE) history.loadMore();
  };

  return (
    <>
      <PageTransition name="hero" language={language}>
        <section className="hero compact" aria-label={t.address}>
          <Backdrop scene={coin} solid={gem} />
          <TopBar language={language} />
          <PageTransition name="summary" language={language}>
            <div className="summary">
              <AddressTitle address={address} language={language} />
              <p className="moved">
                {balance === null ? (
                  "\u00a0"
                ) : (
                  <AnimatedNumber
                    value={balance}
                    format={(n) => t.balance(n > 0 ? amount(n) : "0", SYMBOLS[coin])}
                  />
                )}
              </p>
              {balance !== null && price !== undefined && (
                <p className="fiat">
                  <strong>
                    ≈ <AnimatedNumber value={balance * price} format={usd.format} />
                  </strong>
                </p>
              )}
              {balances && <OtherBalances balances={balances} language={language} />}
              <CopyButton value={address} label={t.copyAddress} language={language} />
              {ready && (
                <WatchTransition>
                  {watched ? (
                    <div className="watching">
                      <AlertSettings language={language} />
                      <button
                        type="button"
                        className="unwatch"
                        onClick={() => animateWatch(() => unwatch(address))}
                      >
                        {t.stopWatching}
                      </button>
                    </div>
                  ) : (
                    <form
                      className="lookup narrow"
                      onSubmit={(e) => {
                        e.preventDefault();
                        animateWatch(() => watch(address, name));
                      }}
                    >
                      <input
                        type="text"
                        aria-label={t.namePlaceholder}
                        placeholder={t.namePlaceholder}
                        maxLength={30}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete="off"
                      />
                      <button type="submit">{t.watch}</button>
                    </form>
                  )}
                </WatchTransition>
              )}
            </div>
          </PageTransition>
          <CoinSwitch coin={coin} language={language} select={changeCoin} />
        </section>
      </PageTransition>

      <PageTransition name="content" language={language}>
        <div>
          <main>
            <section className="ledger" aria-busy={status === "loading"}>
              <div className="ledger-header">
                <h2>{t.history}</h2>
                <button
                  type="button"
                  className="refresh"
                  title={t.refresh}
                  aria-label={t.refresh}
                  aria-busy={refreshState === "running"}
                  disabled={refreshState === "running"}
                  onClick={() => void history.refresh()}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.7M20 3v5.7h-5.7" />
                  </svg>
                  <span role={refreshState === "failed" ? "alert" : undefined}>
                    {refreshState === "failed"
                      ? t.refreshFailed
                      : refreshState === "running"
                        ? t.refreshing
                        : updatedAt !== null && (
                            <Age key={updatedAt} timestamp={updatedAt / 1000} language={language} />
                          )}
                  </span>
                </button>
                <FilterPanel
                  filter={filter}
                  language={language}
                  onChange={changeFilter}
                  amounts={amounts}
                  symbol={SYMBOLS[coin]}
                  result={status === "loading" ? null : visible.length}
                  onOpen={() => setPanelOpened(true)}
                />
              </div>

              {activeCount(filter) > 0 && (
                <div className="filter-summary">
                  <FilterChips
                    filter={filter}
                    onChange={changeFilter}
                    symbol={SYMBOLS[coin]}
                    language={language}
                  />
                  {active && (
                    <p role="status">
                      <b>{t.transactionCount(visible.length, integer.format(visible.length))}</b>{" "}
                      {status === "loading"
                        ? t.scanning
                        : hasMore
                          ? (oldestFirst ? t.foundInFirst : t.foundInLast)(
                              integer.format(transactions.length),
                            )
                          : t.foundInAll}
                    </p>
                  )}
                </div>
              )}

              {visible.length > 0 && (
                <ol
                  key={filterKey}
                  className="rows history"
                  data-changing={changing && status !== "error"}
                  ref={listRef}
                >
                  {visible.slice(0, limit).map((tx) => (
                    <li
                      key={tx.key}
                      data-key={tx.key}
                      {...rowSize(tx.failed ? 0 : inEth(tx.amount, listedCoin, prices))}
                    >
                      <Amount
                        value={tx.amount}
                        coin={listedCoin}
                        language={language}
                        direction={tx.direction}
                        failed={tx.failed}
                      />
                      <div className="parties">
                        <span>{t.directions[tx.direction]}</span>
                        {tx.counterparty && (
                          <Link
                            className="address"
                            href={addressPath(language, tx.counterparty.toLowerCase())}
                            transitionTypes={["forward"]}
                          >
                            <AddressName address={tx.counterparty} />
                          </Link>
                        )}
                        <span className="method">
                          {tx.failed && <b>{t.failed}</b>}{" "}
                          {tx.createsContract ? t.newContract : tx.method}
                        </span>
                      </div>
                      <p className="row-meta">
                        {tx.timestamp === null ? (
                          t.pending
                        ) : (
                          <time dateTime={new Date(tx.timestamp * 1000).toISOString()}>
                            {date.format(tx.timestamp * 1000)}
                          </time>
                        )}
                      </p>
                      <CopyButton value={tx.hash} label={t.copyHash} language={language}>
                        {t.hash}
                      </CopyButton>
                      <RowButton language={language} open={() => details.open(tx.hash)} />
                    </li>
                  ))}
                </ol>
              )}

              {status === "error" ? (
                <div className="empty" role="alert">
                  <p>{t.historyError}</p>
                  <button type="button" onClick={history.loadMore}>
                    {t.tryAgain}
                  </button>
                </div>
              ) : visible.length > limit ? (
                <button
                  type="button"
                  className="load-more"
                  onClick={active ? () => setLimit(limit + PAGE_SIZE) : showOlder}
                >
                  {active ? t.showMore(Math.min(PAGE_SIZE, visible.length - limit)) : moreLabel}
                </button>
              ) : status === "loading" && visible.length > 0 && hasMore ? (
                <button type="button" className="load-more" aria-busy="true" disabled>
                  {t.loadingHistory}
                </button>
              ) : status === "loading" ? (
                <p className="empty" role="status">
                  {t.loadingHistory}
                </p>
              ) : (
                <>
                  {visible.length === 0 && (
                    <p className="empty">
                      {active ? t.noMatches : t.noHistory(SYMBOLS[listedCoin])}
                    </p>
                  )}
                  {hasMore && (
                    <button type="button" className="load-more" onClick={showOlder}>
                      {moreLabel}
                    </button>
                  )}
                </>
              )}
            </section>
          </main>
          <Footer note={t.historyNote} language={language} />
        </div>
      </PageTransition>

      <Details details={details} language={language} viewing={address} />
    </>
  );
}
