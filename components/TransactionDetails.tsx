"use client";

import { useEffect, useState } from "react";
import { isDollar, SYMBOLS } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import { findLabel, ZERO_ADDRESS } from "@/lib/labels";
import type { TokenTransfer, TransactionDetail } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { EmptyState } from "./EmptyState";
import { useFeed } from "./FeedProvider";
import { Flow } from "./Flow";
import { Skeleton } from "./Skeleton";
import { Stone } from "./Stone";
import { useWatchlist } from "./WatchlistProvider";

const SHOWN_TRANSFERS = 6;

type Lookup = "loading" | "missing" | "error" | TransactionDetail;

type Props = { hash: string; language: Language; open: (value: string) => void; viewing?: string };

export function TransactionDetails({ hash, language, open, viewing }: Props) {
  const t = translations[language];
  const { integer, amount, rowAmount, date, usdShort } = formats[language];
  const { ethUsd, prices } = useFeed();
  const { watchlist } = useWatchlist();
  const [result, setResult] = useState<Lookup>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setResult("loading");
    fetch(`/api/tx/${hash}`, { signal: controller.signal })
      .then(async (response) =>
        setResult(
          response.ok ? await response.json() : response.status === 404 ? "missing" : "error",
        ),
      )
      .catch(() => {
        if (!controller.signal.aborted) setResult("error");
      });
    return () => controller.abort();
  }, [hash, attempt]);

  if (result === "loading") {
    return (
      <div className="tx-pending" role="status">
        <span className="sr-only">{t.lookupStatus.loading}</span>
        <Skeleton rows={5} />
      </div>
    );
  }
  if (typeof result === "string") {
    return (
      <EmptyState alert>
        <p>{t.lookupStatus[result]}</p>
        <button type="button" onClick={() => setAttempt(attempt + 1)}>
          {t.tryAgain}
        </button>
      </EmptyState>
    );
  }

  const party = (side: "from" | "to", title: string, raw: string | null) => {
    const address = raw?.toLowerCase();
    const label =
      watchlist.find((w) => w.address === address)?.name ||
      findLabel(address) ||
      (address === ZERO_ADDRESS && t.zeroAddress[side].name) ||
      (address === viewing && t.thisAddress);
    return (
      <li>
        {address ? <Stone address={address} /> : <span className="node" aria-hidden="true" />}
        <p>
          {title}
          {label && <b>{label}</b>}
        </p>
        {address ? (
          <button
            type="button"
            className="mono"
            title={t.openThisAddress}
            onClick={() => open(address)}
          >
            {address}
          </button>
        ) : (
          "—"
        )}
      </li>
    );
  };
  // a plain token transfer is sent to the contract, not to the recipient
  const single = result.eth === 0 && result.tokens.length === 1 ? result.tokens[0] : null;
  const tokenUsd = ({ coin, amount }: TokenTransfer) => {
    const price = prices[coin];
    return price !== undefined && !isDollar(coin) && <small>{usdShort(amount * price)}</small>;
  };
  const usd = (eth: number) => ethUsd !== null && <small>{usdShort(eth * ethUsd)}</small>;

  return (
    <dl className="tx-details">
      {(result.eth > 0 || single || !result.tokens.length) && (
        <div className="wide">
          <dt>{t.amount}</dt>
          <dd className="tx-amount">
            {single ? (
              <>
                {rowAmount(single.amount)} {SYMBOLS[single.coin]} {tokenUsd(single)}
              </>
            ) : (
              <>
                {result.eth > 0 ? amount(result.eth) : "0"} ETH {result.eth > 0 && usd(result.eth)}
              </>
            )}
          </dd>
          {result.eth === 0 && result.contractCall && !single && (
            <dd className="muted">{t.movesNoEth}</dd>
          )}
        </div>
      )}
      {result.tokens.length > 0 && !single && (
        <div className="wide">
          <dt>{t.movedCoins}</dt>
          <dd>
            <ul className="token-transfers">
              {result.tokens.slice(0, SHOWN_TRANSFERS).map((transfer) => (
                <li key={transfer.index}>
                  <p>
                    {rowAmount(transfer.amount)} {SYMBOLS[transfer.coin]} {tokenUsd(transfer)}
                  </p>
                  <Flow from={transfer.from} to={transfer.to} language={language} open={open} />
                </li>
              ))}
            </ul>
            {result.tokens.length > SHOWN_TRANSFERS && (
              <p className="muted">{t.moreTransfers(result.tokens.length - SHOWN_TRANSFERS)}</p>
            )}
          </dd>
        </div>
      )}
      <div className="wide">
        <dt className="sr-only">{t.moneyFlow}</dt>
        <dd>
          <ol className="money-flow" data-flow={result.status}>
            {party("from", t.fromLabel, single ? single.from : result.from)}
            {party(
              "to",
              result.createsContract ? t.newContract : t.toLabel,
              single ? single.to : result.to,
            )}
          </ol>
        </dd>
      </div>
      <div>
        <dt>{t.statusHeading}</dt>
        <dd data-status={result.status}>{t.transactionStatus[result.status]}</dd>
      </div>
      <div>
        <dt>{t.time}</dt>
        <dd>{result.timestamp === null ? "—" : date.format(result.timestamp * 1000)}</dd>
      </div>
      <div>
        <dt>{t.block}</dt>
        <dd>{result.blockNumber === null ? "—" : integer.format(result.blockNumber)}</dd>
      </div>
      <div>
        <dt>{t.fee}</dt>
        <dd>
          {result.fee === null ? (
            "—"
          ) : (
            <>
              {amount(result.fee)} ETH {usd(result.fee)}
            </>
          )}
        </dd>
      </div>
      <div className="wide">
        <dt>{t.transactionHash}</dt>
        <dd>
          <CopyButton value={hash} label={t.copyHash} language={language} />
        </dd>
      </div>
    </dl>
  );
}
