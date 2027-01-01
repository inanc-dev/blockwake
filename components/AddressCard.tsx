"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SYMBOLS } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import { findLabel } from "@/lib/labels";
import { addressPath } from "@/lib/paths";
import type { HistoryResponse } from "@/lib/types";
import { AddressName } from "./AddressName";
import { Age } from "./Age";
import { Amount } from "./Amount";
import { useCoin } from "./CoinProvider";
import { CopyButton } from "./CopyButton";
import { EmptyState } from "./EmptyState";
import { useFeed } from "./FeedProvider";
import { OtherBalances } from "./OtherBalances";
import { Skeleton } from "./Skeleton";
import { Stone } from "./Stone";
import { useWatchlist } from "./WatchlistProvider";

const SHOWN = 5;

type Props = {
  address: string;
  language: Language;
  open: (value: string) => void;
  close: () => void;
};

export function AddressCard({ address, language, open, close }: Props) {
  const t = translations[language];
  const { amount, date, usdShort } = formats[language];
  const { prices } = useFeed();
  const [coin] = useCoin();
  const { watchlist, watch, unwatch } = useWatchlist();
  const watched = watchlist.find((w) => w.address === address);
  const [data, setData] = useState<HistoryResponse | "loading" | "error">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setData("loading");
    fetch(`/api/address/${address}?coin=${coin}`, { signal: controller.signal })
      .then(async (response) => setData(response.ok ? await response.json() : "error"))
      .catch(() => {
        if (!controller.signal.aborted) setData("error");
      });
    return () => controller.abort();
  }, [address, coin, attempt]);

  const name = watched?.name || findLabel(address);
  const loaded = typeof data === "string" ? null : data;
  const balances = loaded?.balances ?? null;
  const price = prices[coin];

  return (
    <div className="address-card">
      <div className="card-header">
        <Stone address={address} />
        <div>
          {name && <p className="card-name">{name}</p>}
          <p className="tx-amount">
            {balances
              ? t.balance(balances[coin] > 0 ? amount(balances[coin]) : "0", SYMBOLS[coin])
              : "\u00a0"}{" "}
            {balances && price !== undefined && <small>≈ {usdShort(balances[coin] * price)}</small>}
          </p>
          <OtherBalances balances={balances} language={language} />
        </div>
        <button
          type="button"
          className="watch-button"
          aria-pressed={!!watched}
          title={watched ? t.stopWatching : undefined}
          onClick={() => (watched ? unwatch(address) : watch(address, ""))}
        >
          <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
            <path d={watched ? "M1.5 7.5L5.5 11.5L12.5 3" : "M7 1V13M1 7H13"} />
          </svg>
          {watched ? t.watching : t.watch}
        </button>
        <CopyButton value={address} label={t.copyAddress} language={language} />
      </div>

      <h3 className="card-heading">{t.latestTransactions}</h3>

      {loaded ? (
        loaded.transactions.length > 0 ? (
          <ol className="card-list">
            {loaded.transactions.slice(0, SHOWN).map((tx, n) => (
              <li key={tx.key} style={{ animationDelay: `${n * 40}ms` }}>
                <Amount
                  value={tx.amount}
                  coin={coin}
                  language={language}
                  direction={tx.direction}
                  failed={tx.failed}
                />
                <div className="card-party">
                  <span>{t.directions[tx.direction]}</span>
                  {tx.counterparty && (
                    <button
                      type="button"
                      className="address"
                      onClick={() => open(tx.counterparty!.toLowerCase())}
                    >
                      <AddressName
                        address={tx.counterparty}
                        side={tx.direction === "outgoing" ? "to" : "from"}
                        language={language}
                      />
                    </button>
                  )}
                  {tx.failed && <b>{t.failed}</b>}
                </div>
                {tx.timestamp === null ? (
                  <span className="card-time">{t.pending}</span>
                ) : (
                  <time className="card-time" title={date.format(tx.timestamp * 1000)}>
                    <Age timestamp={tx.timestamp} language={language} brief />
                  </time>
                )}
                <svg viewBox="0 0 8 12" width="8" height="12" aria-hidden="true">
                  <path d="M1.5 1L6.5 6L1.5 11" />
                </svg>
                <button
                  type="button"
                  className="row-open"
                  aria-label={t.openTransaction}
                  onClick={() => open(tx.hash)}
                />
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted card-empty">{t.noHistory(SYMBOLS[coin])}</p>
        )
      ) : data === "error" ? (
        <EmptyState alert>
          <p>{t.historyError}</p>
          <button type="button" onClick={() => setAttempt(attempt + 1)}>
            {t.tryAgain}
          </button>
        </EmptyState>
      ) : (
        <div role="status">
          <span className="sr-only">{t.loadingHistory}</span>
          <Skeleton rows={SHOWN} />
        </div>
      )}

      <Link
        className="card-all"
        href={addressPath(language, address)}
        transitionTypes={["forward"]}
        onClick={close}
      >
        {t.fullHistory} <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
