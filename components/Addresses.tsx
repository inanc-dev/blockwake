"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { inEth } from "@/lib/assets";
import { formats, translations, type Language } from "@/lib/i18n";
import { findLabel, shorten } from "@/lib/labels";
import { addressPath } from "@/lib/paths";
import { parseSearch } from "@/lib/search";
import { rowSize } from "@/lib/size";
import { AddressName } from "./AddressName";
import { AlertSettings } from "./AlertSettings";
import { Amount } from "./Amount";
import { Backdrop } from "./Backdrop";
import { CopyButton } from "./CopyButton";
import { Details, RowButton, useDetails } from "./Details";
import { useFeed } from "./FeedProvider";
import { Footer } from "./Footer";
import { useFlowingList } from "./motion";
import { PageTransition } from "./PageTransition";
import { TopBar } from "./TopBar";
import { activityKey, useWatchlist } from "./WatchlistProvider";

export function Addresses({ language }: { language: Language }) {
  const t = translations[language];
  const { date } = formats[language];
  const router = useRouter();
  const { prices } = useFeed();
  const { watchlist, activity, ready, unwatch, markSeen } = useWatchlist();
  const details = useDetails();
  const [input, setInput] = useState("");
  const [invalid, setInvalid] = useState(false);

  const latestActivity = activity[0] && activityKey(activity[0]);
  useEffect(() => {
    if (latestActivity) markSeen();
  }, [latestActivity]);

  const listRef = useRef<HTMLOListElement>(null);
  useFlowingList(listRef, "activity");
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
        <section className="hero compact" aria-label={t.openAddress}>
          <Backdrop name="blocks" />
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
        <div>
          <main>
            <section className="ledger">
              <div className="ledger-header">
                <h2>{t.yourWatchlist}</h2>
                {watchlist.length > 0 && <AlertSettings language={language} />}
              </div>
              {watchlist.length > 0 ? (
                <ul className="watchlist">
                  {watchlist.map((watched) => (
                    <li key={watched.address}>
                      <Link
                        href={addressPath(language, watched.address)}
                        transitionTypes={["forward"]}
                      >
                        {(watched.name || findLabel(watched.address)) && (
                          <b>{watched.name || findLabel(watched.address)}</b>
                        )}
                        <span className="mono">{shorten(watched.address)}</span>
                      </Link>
                      <button
                        type="button"
                        className="plain"
                        aria-label={`${t.stopWatching}: ${watched.name || watched.address}`}
                        onClick={() => unwatch(watched.address)}
                      >
                        {t.stopWatching}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                ready && <p className="empty">{t.emptyWatchlist}</p>
              )}
            </section>

            {watchlist.length > 0 && (
              <section className="ledger">
                <div className="ledger-header">
                  <h2>{t.recentActivity}</h2>
                </div>
                {activity.length > 0 ? (
                  <ol className="rows" ref={listRef}>
                    {activity.map((item) => (
                      <li
                        key={activityKey(item)}
                        data-key={activityKey(item)}
                        {...rowSize(inEth(item.amount, item.asset, prices) ?? 0)}
                      >
                        <Amount
                          amount={item.amount}
                          asset={item.asset}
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
            )}
          </main>
          <Footer note={t.watchlistNote} language={language} />
        </div>
      </PageTransition>

      <Details details={details} language={language} />
    </>
  );
}
