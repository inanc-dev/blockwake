"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { inEth } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import { findLabel, shorten } from "@/lib/labels";
import { addressPath } from "@/lib/paths";
import { parseSearch } from "@/lib/search";
import { rowSize } from "@/lib/size";
import { stone } from "@/lib/solids";
import { AddressName } from "./AddressName";
import { AlertSettings } from "./AlertSettings";
import { Amount } from "./Amount";
import { Backdrop, Solid } from "./Backdrop";
import { useCoin } from "./CoinProvider";
import { CopyButton } from "./CopyButton";
import { Details, RowButton, useDetails } from "./Details";
import { useFeed } from "./FeedProvider";
import { Footer } from "./Footer";
import { useFlowingList } from "./motion";
import { PageTransition } from "./PageTransition";
import { StopWatching } from "./StopWatching";
import { TopBar } from "./TopBar";
import { useWatchlist } from "./WatchlistProvider";
import { animateWatch, WatchlistItem } from "./WatchTransition";

const SAMPLE = "0x6fe39fdf50abe88f41aaf37c8d16d152e6ee7005";

export function Addresses({ language }: { language: Language }) {
  const t = translations[language];
  const { date } = formats[language];
  const router = useRouter();
  const { watchlist, activity, ready, unwatch, markSeen } = useWatchlist();
  const { prices } = useFeed();
  const [, setCoin] = useCoin();
  const details = useDetails();
  const [input, setInput] = useState("");
  const [invalid, setInvalid] = useState(false);
  // shows the stone of an address as soon as it has been pasted
  const typed = parseSearch(input).address ?? SAMPLE;
  const gem = useMemo(() => stone(typed), [typed]);

  const latestActivity = activity[0]?.hash;
  useEffect(() => {
    if (latestActivity) markSeen();
  }, [latestActivity]);

  const listRef = useRef<HTMLOListElement>(null);
  useFlowingList(listRef, String(watchlist.length));
  const contentRef = useRef<HTMLDivElement>(null);
  const stopWatching = (address: string) => {
    // a shorter page would make the scroll position jump
    const content = contentRef.current;
    if (content) content.style.minHeight = `${content.offsetHeight}px`;
    animateWatch(() => unwatch(address));
  };
  const party = (address: string | null) => {
    if (!address) return <span className="new-contract">{t.newContract}</span>;
    const name = watchlist.find((w) => w.address === address)?.name;
    return (
      <button
        type="button"
        className="address"
        title={address}
        onClick={() => details.open(address)}
      >
        {name ? <span className="label">{name}</span> : <AddressName address={address} />}
      </button>
    );
  };

  return (
    <>
      <PageTransition name="hero" language={language}>
        <section className="hero compact lobby" aria-label={t.openAddress}>
          <Backdrop scene="vault" solid={gem} />
          <TopBar language={language} />
          <PageTransition name="summary" language={language}>
            <div className="summary">
              <h1 className="page-title">{t.lookupTitle}</h1>
              <form
                className="lookup"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  const { address, hash } = parseSearch(input);
                  if (address) {
                    router.push(addressPath(language, address), { transitionTypes: ["forward"] });
                  } else if (hash) {
                    details.open(hash);
                  } else {
                    setInvalid(true);
                  }
                }}
              >
                <input
                  type="text"
                  aria-label={t.address}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? "address-error" : undefined}
                  placeholder={t.pasteAddress}
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    setInvalid(false);
                  }}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <button type="submit">{t.open}</button>
              </form>
              <p className="lookup-hint" id="address-error" role={invalid ? "alert" : undefined}>
                {invalid ? t.invalidAddress : t.noWalletNeeded}
              </p>
            </div>
          </PageTransition>
        </section>
      </PageTransition>

      <PageTransition name="content" language={language}>
        <div ref={contentRef}>
          <main>
            <section className="ledger">
              <div className="ledger-header">
                <h2>{t.yourWatchlist}</h2>
                {watchlist.length > 0 && <AlertSettings language={language} />}
              </div>
              {watchlist.length > 0 ? (
                <ul className="watchlist">
                  {watchlist.map((watched) => (
                    <WatchlistItem key={watched.address}>
                      <li>
                        <Link
                          href={addressPath(language, watched.address)}
                          transitionTypes={["forward"]}
                          onClick={() => watched.coin && setCoin(watched.coin)}
                        >
                          <Solid drawing={stone(watched.address)} />
                          <span className="watched">
                            {(watched.name || findLabel(watched.address)) && (
                              <b>{watched.name || findLabel(watched.address)}</b>
                            )}
                            <span className="mono">{shorten(watched.address)}</span>
                          </span>
                        </Link>
                        <StopWatching
                          name={
                            watched.name || findLabel(watched.address) || shorten(watched.address)
                          }
                          language={language}
                          onStop={() => stopWatching(watched.address)}
                        />
                      </li>
                    </WatchlistItem>
                  ))}
                </ul>
              ) : (
                ready && (
                  <WatchlistItem>
                    <p className="empty">{t.emptyWatchlist}</p>
                  </WatchlistItem>
                )
              )}
            </section>

            {watchlist.length > 0 && (
              <WatchlistItem>
                <section className="ledger">
                  <div className="ledger-header">
                    <h2>{t.recentActivity}</h2>
                  </div>
                  {activity.length > 0 ? (
                    <ol className="rows" ref={listRef}>
                      {activity.map((item) => (
                        <li
                          key={item.address + item.key}
                          data-key={item.address + item.key}
                          {...rowSize(inEth(item.amount, item.coin, prices))}
                        >
                          <Amount
                            value={item.amount}
                            coin={item.coin}
                            language={language}
                            direction={item.incoming ? "incoming" : "outgoing"}
                          />
                          <div className="parties">
                            {party(item.incoming ? item.counterparty : item.address)}
                            <span className="arrow" aria-hidden="true">
                              →
                            </span>
                            {party(item.incoming ? item.address : item.counterparty)}
                          </div>
                          <p className="row-meta">
                            <time dateTime={new Date(item.timestamp * 1000).toISOString()}>
                              {date.format(item.timestamp * 1000)}
                            </time>
                          </p>
                          <CopyButton value={item.hash} label={t.copyHash} language={language}>
                            {t.hash}
                          </CopyButton>
                          <RowButton language={language} open={() => details.open(item.hash)} />
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="empty">{t.noActivity}</p>
                  )}
                </section>
              </WatchlistItem>
            )}
          </main>
          <WatchlistItem>
            <Footer note={t.watchlistNote} language={language} />
          </WatchlistItem>
        </div>
      </PageTransition>

      <Details details={details} language={language} />
    </>
  );
}
