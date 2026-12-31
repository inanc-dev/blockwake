"use client";

import { useEffect, useState } from "react";
import { formats, translations, type Language } from "@/lib/i18n";
import { findLabel } from "@/lib/labels";
import type { TransactionDetail } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { useFeed } from "./FeedProvider";
import { useWatchlist } from "./WatchlistProvider";

type Lookup = "loading" | "missing" | "error" | TransactionDetail;

type Props = { hash: string; language: Language; open: (value: string) => void; viewing?: string };

export function TransactionDetails({ hash, language, open, viewing }: Props) {
  const t = translations[language];
  const { integer, amount, date, usdShort } = formats[language];
  const { ethUsd } = useFeed();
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

  if (typeof result === "string") {
    return (
      <div className="empty tx-pending" role="status">
        <p>{t.lookupStatus[result]}</p>
        {result !== "loading" && (
          <button type="button" onClick={() => setAttempt(attempt + 1)}>
            {t.tryAgain}
          </button>
        )}
      </div>
    );
  }

  const party = (title: string, raw: string | null) => {
    const address = raw?.toLowerCase();
    const label =
      watchlist.find((w) => w.address === address)?.name ||
      findLabel(address) ||
      (address === viewing && t.thisAddress);
    return (
      <li>
        <span className="node" aria-hidden="true" />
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
  const usd = (eth: number) => ethUsd !== null && <small>{usdShort(eth * ethUsd)}</small>;

  return (
    <dl className="tx-details">
      <div className="wide">
        <dt>{t.amount}</dt>
        <dd className="tx-amount">
          {result.eth > 0 ? amount(result.eth) : "0"} ETH {result.eth > 0 && usd(result.eth)}
        </dd>
        {result.eth === 0 && result.contractCall && <dd className="muted">{t.movesNoEth}</dd>}
      </div>
      <div className="wide">
        <dt className="sr-only">{t.moneyFlow}</dt>
        <dd>
          <ol className="money-flow" data-flow={result.status}>
            {party(t.fromLabel, result.from)}
            {party(result.createsContract ? t.newContract : t.toLabel, result.to)}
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
