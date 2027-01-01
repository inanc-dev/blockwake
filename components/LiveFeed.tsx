"use client";

import {
  addTransitionType,
  Fragment,
  startTransition,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";
import { SYMBOLS, type Coin, type Transfer } from "@/lib/coins";
import {
  activeCount,
  amountMatches,
  DEFAULT_FILTER,
  parseRange,
  type HistoryFilter,
} from "@/lib/history-filter";
import { formats, translations, type Language } from "@/lib/i18n";
import { findLabel } from "@/lib/labels";
import { FIRST_BLOCK, isMalformed, parseSearch } from "@/lib/search";
import { SOLIDS } from "@/lib/solids";
import { firstRows, groupByBlock } from "@/lib/transfer-groups";
import type { Block } from "@/lib/types";
import { Backdrop } from "./Backdrop";
import { BlockHeading } from "./BlockHeading";
import { BlockStrip } from "./BlockStrip";
import { BlockSummary } from "./BlockSummary";
import { useCoin } from "./CoinProvider";
import { CoinSwitch } from "./CoinSwitch";
import { Details, useDetails } from "./Details";
import { EmptyState } from "./EmptyState";
import { useFeed } from "./FeedProvider";
import { FilterChips, FilterPanel } from "./FilterPanel";
import { Footer } from "./Footer";
import { useFadeOut, useFlowingList } from "./motion";
import { PageTransition } from "./PageTransition";
import { SearchField } from "./SearchField";
import { Skeleton } from "./Skeleton";
import { TopBar } from "./TopBar";
import { TransferRow } from "./TransferRow";
import { useBlockLink } from "./useBlockLink";
import { useBlockLookup } from "./useBlockLookup";
import { useFilter } from "./useFilter";
import { useSettled } from "./useSettled";

const FIRST_ROWS = 15;
const MORE_ROWS = 30;
const ROWS_PER_BLOCK = 5;

const addressMatches = (address: string | null, query: string) =>
  address !== null &&
  (address.includes(query) || findLabel(address)?.toLowerCase().includes(query) === true);

const transferMatches = (transfer: Transfer, query: string) =>
  !query ||
  transfer.hash.includes(query) ||
  addressMatches(transfer.from, query) ||
  addressMatches(transfer.to, query);

export function LiveFeed({ language }: { language: Language }) {
  const t = translations[language];
  const { integer, time } = formats[language];

  const { blocks } = useFeed();
  const [coin, setCoin] = useCoin();
  const { filter, draft, setDraft } = useFilter(language);
  const [search, setSearch] = useState("");
  const [selectedNumber, setSelectedNumber] = useState<number | null>(null);
  const [frozen, setFrozen] = useState<Block[] | null>(null);
  const [limit, setLimit] = useState(FIRST_ROWS);
  // comes first, because closing a linked transaction has to lead back to the block
  const link = useBlockLink(language, (number, firstLoad) => {
    const waiting = !firstLoad && pending.current === String(number);
    if (waiting || (number === selectedNumber && pending.current === null)) return;
    lookup.cancel();
    if (number === null || findBlock(number)) return select(number);
    select(null);
    pending.current = String(number);
    setSearch(pending.current);
    void lookup.open(number);
  });
  const details = useDetails();
  const ledgerRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const listedNumber = useFadeOut(selectedNumber, listRef);
  const listedCoin = useFadeOut(coin, listRef);

  // the text in the search field while the block of a link is not shown yet
  const pending = useRef<string | null>(null);
  const clearPending = () => {
    const text = pending.current;
    pending.current = null;
    if (text !== null) setSearch((current) => (current === text ? "" : current));
  };

  const select = (number: number | null) => {
    const block = findBlock(number);
    if (block) lookup.keep(block);
    clearPending();
    setSelectedNumber(number);
    setLimit(FIRST_ROWS);
  };
  const showBlock = (number: number | null) => {
    if (number === null) link.close();
    else link.open(number);
    select(number);
  };
  const lookup = useBlockLookup((number) => {
    setSearch("");
    showBlock(number);
  });

  const list = frozen ?? blocks;
  const findBlock = (number: number | null) =>
    [...list, ...lookup.blocks].find((b) => b.number === number) ?? null;
  const selected = findBlock(selectedNumber);
  const listed = findBlock(listedNumber);
  const typed = parseSearch(search);
  const notMined = typed.block !== null && blocks.length > 0 && typed.block > blocks[0].number;
  const mined = blocks.length > 0 && !notMined;
  const lookupStatus = notMined
    ? "missing"
    : mined && lookup.status === "missing"
      ? "idle"
      : lookup.status;
  const block = selected ?? list[0];
  const queued = frozen ? blocks.filter((b) => b.number > (frozen[0]?.number ?? 0)).length : 0;
  const query = parseSearch(
    useDeferredValue(details.shown || typed.block !== null ? "" : search),
  ).text;

  const steady = useSettled(list, ledgerRef);
  const shownBlocks = useMemo(() => (listed ? [listed] : steady), [listed, steady]);
  const groups = useMemo(() => {
    const range = parseRange(filter, language);
    return groupByBlock(
      shownBlocks,
      listedCoin,
      (transfer) => amountMatches(transfer.amount, range) && transferMatches(transfer, query),
    );
  }, [shownBlocks, listedCoin, filter, query, language]);
  const amounts = useMemo(
    () =>
      groupByBlock(shownBlocks, listedCoin, () => true).flatMap(({ transfers }) =>
        transfers.map(({ amount }) => amount),
      ),
    [shownBlocks, listedCoin],
  );

  const narrowed = Boolean(query || filter.min || filter.max);
  const ungrouped = Boolean(listed || filter.amountOrder);
  const count = groups.reduce((sum, group) => sum + group.count, 0);
  const rows = useMemo(() => {
    if (!ungrouped) return [];
    const all = groups.flatMap(({ block, transfers }) =>
      transfers.map((transfer) => ({ transfer, block })),
    );
    if (!filter.amountOrder) return all;
    const order = filter.amountOrder === "desc" ? 1 : -1;
    return all.sort((a, b) => order * (b.transfer.amount - a.transfer.amount));
  }, [groups, ungrouped, filter.amountOrder]);
  const { shown, hasMore } = firstRows(groups, narrowed ? Infinity : ROWS_PER_BLOCK, limit);

  useFlowingList(
    listRef,
    `${filter.min}|${filter.max}|${filter.amountOrder}|${query}`,
    `${listedCoin}|${listedNumber}`,
  );

  const clearSearch = () => {
    setSearch("");
    showBlock(null);
  };
  const onDialogClosed = () => {
    const { address, hash } = parseSearch(search);
    if (address || hash) setSearch("");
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
    setDraft(DEFAULT_FILTER);
  };
  const changeSearch = (value: string) => {
    const { address, hash } = parseSearch(value);
    const full = address ?? hash;
    setSearch(value);
    if (pending.current !== null) {
      pending.current = null;
      link.close();
    }
    lookup.cancel();
    setLimit(FIRST_ROWS);
    if (full) details.open(full);
  };
  const openTypedBlock = () => {
    if (typed.block === null || notMined) return;
    if (!list.some((b) => b.number === typed.block)) return void lookup.open(typed.block);
    setSearch("");
    showBlock(typed.block);
  };
  const changeFilter = (f: HistoryFilter) => {
    setDraft(f);
    setLimit(FIRST_ROWS);
  };
  const changeCoin = (next: Coin) => {
    setCoin(next);
    setLimit(FIRST_ROWS);
  };

  const symbol = SYMBOLS[coin];
  const countText = t.transferCount(count, integer.format(count));
  const row = (transfer: Transfer, children?: React.ReactNode) => (
    <TransferRow
      key={transfer.key}
      id={transfer.key}
      hash={transfer.hash}
      from={transfer.from}
      to={transfer.to}
      amount={transfer.amount}
      coin={listedCoin}
      language={language}
      open={details.open}
    >
      {children}
    </TransferRow>
  );

  return (
    <>
      <PageTransition name="hero" language={language}>
        <section className="hero" aria-label={t.selectedBlock}>
          <Backdrop scene={coin} solid={SOLIDS[coin]} />

          <h1 className="sr-only">{t.title}</h1>
          <TopBar language={language} paused={frozen !== null} backToLive={backToLive} />

          <PageTransition name="summary" language={language}>
            {block ? (
              <BlockSummary block={block} chosen={selected !== null} language={language} />
            ) : (
              <p className="summary" role="status">
                {t.waiting}
              </p>
            )}
          </PageTransition>
          <CoinSwitch coin={coin} language={language} select={changeCoin} />
        </section>
      </PageTransition>

      <PageTransition name="content" language={language}>
        <div>
          <main>
            <BlockStrip
              blocks={list}
              coin={coin}
              selected={list.includes(selected!) ? selectedNumber : null}
              paused={frozen !== null}
              queued={queued}
              language={language}
              select={showBlock}
              togglePause={() => setFrozen(frozen ? null : blocks)}
            />

            <div className="tools">
              <SearchField
                value={search}
                lookup={
                  typed.block !== null && (typed.block >= FIRST_BLOCK || lookupStatus !== "idle")
                    ? lookupStatus
                    : null
                }
                language={language}
                change={changeSearch}
                openBlock={openTypedBlock}
              />
              <FilterPanel
                filter={filter}
                draft={draft}
                onChange={changeFilter}
                amounts={amounts}
                result={count}
                amountOnly
                symbol={symbol}
                language={language}
              />
            </div>

            <section className="ledger" aria-label={t.transactions} ref={ledgerRef}>
              <div className="ledger-header">
                <h2 key={`${listedCoin}|${listedNumber}|${narrowed}`}>
                  {listed || narrowed || filter.amountOrder ? (
                    <>
                      {countText} {!listed && <small>{t.inLastBlocks(steady.length)}</small>}
                    </>
                  ) : (
                    <>
                      {t.recentBlocks}{" "}
                      {count > 0 && <small>{t.countInLastBlocks(countText, steady.length)}</small>}
                    </>
                  )}
                </h2>
                {listed && (
                  <button
                    type="button"
                    className="block-chip"
                    title={t.allBlocks}
                    aria-label={`${t.block} ${integer.format(listed.number)}. ${t.allBlocks}`}
                    onClick={() => showBlock(null)}
                  >
                    {t.block} {integer.format(listed.number)}
                    <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
                      <path d="M1 1L11 11M11 1L1 11" />
                    </svg>
                  </button>
                )}
              </div>

              {activeCount(filter) > 0 && (
                <div className="filter-summary">
                  <FilterChips
                    filter={filter}
                    draft={draft}
                    onChange={changeFilter}
                    symbol={symbol}
                    language={language}
                  />
                </div>
              )}

              {count > 0 ? (
                <ol className="rows" ref={listRef}>
                  {ungrouped
                    ? rows.slice(0, limit).map(({ transfer, block: { number, timestamp } }) =>
                        row(
                          transfer,
                          !listed && (
                            <>
                              <span>{integer.format(number)}</span>
                              <time dateTime={new Date(timestamp * 1000).toISOString()}>
                                {time.format(timestamp * 1000)}
                              </time>
                            </>
                          ),
                        ),
                      )
                    : shown.map((group) => (
                        <Fragment key={group.block.number}>
                          <BlockHeading
                            group={group}
                            coin={listedCoin}
                            narrowed={narrowed}
                            language={language}
                            select={showBlock}
                          />
                          {group.transfers.map((transfer) => row(transfer))}
                        </Fragment>
                      ))}
                </ol>
              ) : list.length > 0 ? (
                <EmptyState>
                  <p>
                    {isMalformed(search)
                      ? t.malformedSearch
                      : !listed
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
                </EmptyState>
              ) : (
                <Skeleton rows={8} />
              )}

              {(ungrouped ? count > limit : hasMore) && (
                <button
                  type="button"
                  className="load-more"
                  onClick={() => setLimit(limit + MORE_ROWS)}
                >
                  {ungrouped || narrowed
                    ? t.showMore(Math.min(MORE_ROWS, count - limit), true)
                    : t.showEarlierBlocks}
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
