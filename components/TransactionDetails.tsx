"use client";

import { useEffect, useState } from "react";
import { assetOfContract, ASSETS, type AssetId } from "@/lib/assets";
import { formats, translations, type Language } from "@/lib/i18n";
import { addressName, findLabel, shorten } from "@/lib/labels";
import type { TransactionDetail } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { useFeed } from "./FeedProvider";
import { useWatchlist } from "./WatchlistProvider";

type Lookup = "loading" | "missing" | "error" | TransactionDetail;

type Props = { hash: string; language: Language; open: (value: string) => void; viewing?: string };

export function TransactionDetails({ hash, language, open, viewing }: Props) {
  const t = translations[language];
  const { integer, amount, fullAmount, fee, date, usdShort } = formats[language];
  const { blocks, prices } = useFeed();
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

  const nameOf = (address: string | undefined) => {
    const token = address && assetOfContract(address);
    return (
      watchlist.find((w) => w.address === address)?.name ||
      findLabel(address) ||
      (address === viewing && t.thisAddress) ||
      (token && t.tokenContract(ASSETS[token].symbol))
    );
  };
  const party = (title: string, raw: string | null) => {
    const address = raw?.toLowerCase();
    const label = nameOf(address);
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
  const usd = (n: number, asset: AssetId = "eth") => {
    const price = prices[asset];
    return price !== undefined && <small>{usdShort(n * price)}</small>;
  };
  const tokenParty = (address: string) => (
    <button type="button" className="address" title={address} onClick={() => open(address)}>
      {nameOf(address) || addressName(address)}
    </button>
  );
  const signatureText = (text: string | null, fallback: string) =>
    text ?? (
      <>
        {fallback} <small>{t.unknownSignature}</small>
      </>
    );
  const { method, events, tokens, signature } = result;
  const newest = blocks[0]?.number ?? 0;
  const confirmations =
    result.blockNumber === null ? 0 : Math.max(0, newest - result.blockNumber + 1);
  const facts: [title: string, value: string][] = [
    [t.transactionType, result.type.replace(/^eip/, "EIP-")],
    [t.nonce, integer.format(result.nonce)],
    [t.position, result.position === null ? "—" : integer.format(result.position)],
    [
      t.gasUsed,
      result.gasUsed === null
        ? "—"
        : `${integer.format(result.gasUsed)} / ${integer.format(result.gasLimit)}`,
    ],
    [t.gasPrice, result.gasPriceGwei === null ? "—" : `${fee.format(result.gasPriceGwei)} gwei`],
  ];
  // the transaction itself goes to a contract, what matters is who the token went to
  const onlyToken =
    result.eth === 0 && tokens.length === 1 && !result.otherTokens ? tokens[0] : null;
  const moved = onlyToken ?? result;

  return (
    <>
      <dl className="tx-details">
        <div className="wide">
          <dt>{t.amount}</dt>
          <dd className="tx-amount">
            {onlyToken ? (
              <>
                {fullAmount(onlyToken.amount)} {ASSETS[onlyToken.asset].symbol}{" "}
                {usd(onlyToken.amount, onlyToken.asset)}
              </>
            ) : (
              <>
                {result.eth > 0 ? amount(result.eth) : "0"} ETH {result.eth > 0 && usd(result.eth)}
              </>
            )}
          </dd>
          {result.eth === 0 && !tokens.length && result.contractCall && (
            <dd className="muted">{t.movesNoEth}</dd>
          )}
        </div>
        <div className="wide">
          <dt className="sr-only">{t.moneyFlow}</dt>
          <dd>
            <ol className="money-flow" data-flow={result.status}>
              {party(t.fromLabel, moved.from)}
              {party(result.createsContract ? t.newContract : t.toLabel, moved.to)}
            </ol>
          </dd>
        </div>
        <div>
          <dt>{t.statusHeading}</dt>
          <dd data-status={result.status}>
            {t.transactionStatus[result.status]}{" "}
            {confirmations > 0 && <small>{t.confirmations(integer.format(confirmations))}</small>}
          </dd>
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
        {!onlyToken && (tokens.length > 0 || result.otherTokens > 0) && (
          <div className="wide">
            <dt>{t.tokensMoved}</dt>
            <dd>
              {tokens.length > 0 && (
                <ul className="tx-tokens">
                  {tokens.map((token, i) => (
                    <li key={i}>
                      <b>
                        {fullAmount(token.amount)} {ASSETS[token.asset].symbol}
                      </b>
                      {tokenParty(token.from)}
                      <span className="arrow" aria-hidden="true">
                        →
                      </span>
                      {tokenParty(token.to)}
                    </li>
                  ))}
                </ul>
              )}
              {result.otherTokens > 0 && (
                <p className="muted">{t.otherTokens(result.otherTokens)}</p>
              )}
            </dd>
          </div>
        )}
        {method && (
          <div className="wide">
            <dt>{t.calledFunction}</dt>
            <dd className="mono">{signatureText(method.signature, method.selector)}</dd>
          </div>
        )}
        {events.length > 0 && (
          <div className="wide">
            <dt>{t.events}</dt>
            <dd>
              <ul className="tx-events mono">
                {events.map((event) => (
                  <li key={event.topic}>
                    {signatureText(event.signature, shorten(event.topic))}
                    {event.count > 1 && <b>×{event.count}</b>}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        )}
        <div className="wide">
          <dt>{t.transactionHash}</dt>
          <dd>
            <CopyButton value={hash} label={t.copyHash} language={language} />
          </dd>
        </div>
      </dl>
      <details className="tx-technical">
        <summary>{t.technicalDetails}</summary>
        <dl className="tx-details">
          {method && method.args.length > 0 && (
            <div className="wide">
              <dt>{t.parameters}</dt>
              <dd>
                <ol className="tx-args mono">
                  {method.args.map((arg, i) => (
                    <li key={i}>
                      <span>{arg.type}</span> {arg.value}
                    </li>
                  ))}
                </ol>
              </dd>
            </div>
          )}
          {onlyToken && (
            <>
              <div className="wide">
                <dt>{t.sentBy}</dt>
                <dd>{tokenParty(result.from.toLowerCase())}</dd>
              </div>
              {result.to && (
                <div className="wide">
                  <dt>{t.calledContract}</dt>
                  <dd>{tokenParty(result.to.toLowerCase())}</dd>
                </div>
              )}
            </>
          )}
          {facts.map(([title, value]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          {signature && (
            <div className="wide">
              <dt>{t.digitalSignature}</dt>
              <dd>
                <ol className="tx-args mono">
                  {(["r", "s", "v"] as const).map((part) => (
                    <li key={part}>
                      <span>{part}</span> {signature[part]}
                    </li>
                  ))}
                </ol>
              </dd>
            </div>
          )}
        </dl>
        {(method || events.length > 0) && <p className="muted">{t.signatureSource}</p>}
      </details>
    </>
  );
}
