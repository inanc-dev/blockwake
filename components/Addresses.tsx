"use client";

import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { formats, translations, type Language } from "@/lib/i18n";
import { addressPath } from "@/lib/paths";
import { parseSearch } from "@/lib/search";
import { stone } from "@/lib/solids";
import { groupByDay } from "@/lib/transfer-groups";
import { AlertSettings } from "./AlertSettings";
import { Backdrop } from "./Backdrop";
import { DayHeading } from "./DayHeading";
import { Details, useDetails } from "./Details";
import { EmptyState } from "./EmptyState";
import { Footer } from "./Footer";
import { useFlowingList } from "./motion";
import { PageTransition } from "./PageTransition";
import { TopBar } from "./TopBar";
import { TransferRow } from "./TransferRow";
import { useBalances } from "./useBalances";
import { WatchedRow } from "./WatchedRow";
import { useWatchlist } from "./WatchlistProvider";
import { animateWatch, WatchlistItem } from "./WatchTransition";

const SAMPLE = "0x6fe39fdf50abe88f41aaf37c8d16d152e6ee7005";

export function Addresses({ language }: { language: Language }) {
  const t = translations[language];
  const { time, longDay } = formats[language];
  const router = useRouter();
  const { watchlist, activity, gaps, ready, unwatch, markSeen } = useWatchlist();
  const balances = useBalances(watchlist.map((watched) => watched.address));
  const details = useDetails();
  const [input, setInput] = useState("");
  const [invalid, setInvalid] = useState(false);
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
  useEffect(() => {
    const content = contentRef.current;
    if (!content?.style.minHeight) return;
    const release = () => {
      content.style.minHeight = "";
    };
    const timer = setTimeout(() => {
      const end = content.querySelector("footer")!.getBoundingClientRect().bottom - innerHeight;
      if (end >= 0) return release();
      addEventListener("scrollend", release, { once: true });
      scrollBy({ top: end, behavior: "smooth" });
    }, 500);
    return () => {
      clearTimeout(timer);
      removeEventListener("scrollend", release);
    };
  }, [watchlist.length]);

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
          <main data-short={ready && watchlist.length === 0}>
            <section className="ledger">
              <div className="ledger-header">
                <h2>{t.yourWatchlist}</h2>
                {watchlist.length > 0 && <AlertSettings language={language} />}
              </div>
              {watchlist.length > 0 ? (
                <ul className="watchlist">
                  {watchlist.map((watched) => (
                    <WatchlistItem key={watched.address}>
                      <WatchedRow
                        watched={watched}
                        balances={balances[watched.address]}
                        latest={activity.find((item) => item.address === watched.address)}
                        language={language}
                        onStop={() => stopWatching(watched.address)}
                      />
                    </WatchlistItem>
                  ))}
                </ul>
              ) : (
                ready && (
                  <WatchlistItem>
                    <EmptyState>
                      <p>{t.emptyWatchlist}</p>
                    </EmptyState>
                  </WatchlistItem>
                )
              )}
            </section>

            {watchlist.length > 0 && (
              <WatchlistItem>
                <section className="ledger">
                  <div className="ledger-header">
                    <h2>
                      {t.recentActivity} {gaps.length > 0 && <small>{t.catchingUp}</small>}
                    </h2>
                  </div>
                  {activity.length > 0 ? (
                    <ol className="rows" ref={listRef}>
                      {groupByDay(activity, (timestamp) => longDay.format(timestamp * 1000)).map(
                        ({ day, entries }) => (
                          <Fragment key={day}>
                            <DayHeading day={day} language={language} />
                            {entries.map((item) => (
                              <TransferRow
                                key={item.address + item.key}
                                id={item.address + item.key}
                                hash={item.hash}
                                from={item.incoming ? item.counterparty : item.address}
                                to={item.incoming ? item.address : item.counterparty}
                                amount={item.amount}
                                coin={item.coin}
                                direction={item.incoming ? "incoming" : "outgoing"}
                                language={language}
                                open={details.open}
                              >
                                <time dateTime={new Date(item.timestamp * 1000).toISOString()}>
                                  {time.format(item.timestamp * 1000)}
                                </time>
                              </TransferRow>
                            ))}
                          </Fragment>
                        ),
                      )}
                    </ol>
                  ) : (
                    <EmptyState>
                      <p>{t.noActivity}</p>
                    </EmptyState>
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
