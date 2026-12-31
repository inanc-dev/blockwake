"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  activeCount,
  applyFilter,
  directionMatches,
  needsScan,
  type HistoryFilter,
} from "@/lib/history-filter";
import { formats, translations, type Language } from "@/lib/i18n";
import { addressName } from "@/lib/labels";
import { addressPath } from "@/lib/paths";
import { sizeClass } from "@/lib/size";
import { AddressName } from "./AddressName";
import { Age } from "./Age";
import { AlertSettings } from "./AlertSettings";
import { Amount } from "./Amount";
import { Backdrop } from "./Backdrop";
import { CopyButton } from "./CopyButton";
import { Details, RowButton, useDetails } from "./Details";
import { useFeed } from "./FeedProvider";
import { FilterChips, FilterPanel } from "./FilterPanel";
import { AnimatedNumber, useFlowingList } from "./motion";
import { PageTransition } from "./PageTransition";
import { TopBar } from "./TopBar";
import { useFilter } from "./useFilter";
import { useHistory } from "./useHistory";
import { useWatchlist } from "./WatchlistProvider";

const PAGE_SIZE = 50;

export function AddressHistory({ address, language }: { address: string; language: Language }) {
  const t = translations[language];
  const { amount, date, usd, integer } = formats[language];
  const { ethUsd } = useFeed();
  const { watchlist, ready, watch, unwatch } = useWatchlist();
  const watched = watchlist.find((w) => w.address === address);
  const details = useDetails();

  const [name, setName] = useState("");
  const [filter, setFilter] = useFilter(language);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [panelOpened, setPanelOpened] = useState(false);
  const oldestFirst = filter.date === "oldest";
  const active = needsScan(filter);
  const history = useHistory(address, oldestFirst, active || panelOpened);
  const { transactions, balance, status, changing, updatedAt, refreshState, hasMore } = history;

  const visible = useMemo(
    () => applyFilter(transactions, filter, language),
    [transactions, filter, language],
  );
  const amounts = useMemo(
    () => transactions.filter((tx) => directionMatches(tx, filter.direction)).map((tx) => tx.eth),
    [transactions, filter.direction],
  );
  const filterKey = `${filter.direction}-${filter.amountOrder}-${oldestFirst !== changing}`;
  const listRef = useFlowingList(`${filterKey}|${filter.min}|${filter.max}`);

  const changeFilter = (f: HistoryFilter) => {
    setFilter(f);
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
          <Backdrop name="blocks" />
          <TopBar language={language} />
          <PageTransition name="summary" language={language}>
            <div className="summary">
              <h1 className="page-title">{watched?.name || addressName(address)}</h1>
              <p className="moved">
                {balance === null ? (
                  "\u00a0"
                ) : (
                  <AnimatedNumber value={balance} format={(n) => t.balance(amount(n))} />
                )}
              </p>
              {balance !== null && ethUsd !== null && (
                <p className="fiat">
                  <strong>
                    ≈ <AnimatedNumber value={balance * ethUsd} format={usd.format} />
                  </strong>
                  <span>
                    1 ETH = <AnimatedNumber value={ethUsd} format={usd.format} />
                  </span>
                </p>
              )}
              <CopyButton value={address} label={t.copyAddress} language={language} />
              {ready &&
                (watched ? (
                  <div className="watching">
                    <AlertSettings language={language} />
                    <button type="button" className="unwatch" onClick={() => unwatch(address)}>
                      {t.stopWatching}
                    </button>
                  </div>
                ) : (
                  <form
                    className="lookup narrow"
                    onSubmit={(e) => {
                      e.preventDefault();
                      watch(address, name);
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
                ))}
            </div>
          </PageTransition>
        </section>
      </PageTransition>

      <PageTransition name="content" language={language}>
        <div>
          <main>
            <section className="ledger" aria-busy={status === "loading"}>
              <div className="ledger-header">
                <h2>{t.history}</h2>
                <div className="freshness">
                  <p>
                    {refreshState === "failed" && <b role="status">{t.refreshFailed} </b>}
                    {updatedAt !== null && (
                      <>
                        {t.updated}{" "}
                        <Age key={updatedAt} timestamp={updatedAt / 1000} language={language} />
                      </>
                    )}
                  </p>
                  <button
                    type="button"
                    className="refresh"
                    aria-label={t.refresh}
                    title={t.refresh}
                    aria-busy={refreshState === "running"}
                    disabled={refreshState === "running"}
                    onClick={() => void history.refresh()}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path d="M20 12a8 8 0 1 1-2.34-5.66L20 8.7M20 3v5.7h-5.7" />
                    </svg>
                  </button>
                  <Link className="back" href={addressPath(language)} transitionTypes={["back"]}>
                    {t.yourWatchlist}
                  </Link>
                </div>
                <FilterPanel
                  filter={filter}
                  language={language}
                  onChange={changeFilter}
                  amounts={amounts}
                  result={status === "loading" ? null : visible.length}
                  onOpen={() => setPanelOpened(true)}
                />
              </div>

              {activeCount(filter) > 0 && (
                <div className="filter-summary">
                  <FilterChips filter={filter} onChange={changeFilter} language={language} />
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
                      key={tx.hash}
                      data-key={tx.hash}
                      data-size={tx.failed ? 0 : sizeClass(tx.eth)}
                    >
                      <Amount
                        eth={tx.eth}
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
                    <p className="empty">{active ? t.noMatches : t.noHistory}</p>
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
          <footer>{t.historyNote}</footer>
        </div>
      </PageTransition>

      <Details details={details} language={language} viewing={address} />
    </>
  );
}
