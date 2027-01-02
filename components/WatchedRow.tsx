"use client";

import Link from "next/link";
import { DEFAULT_RULE, describeRule } from "@/lib/alert-rule";
import { COINS, SYMBOLS, type Balances } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import { findLabel, shorten } from "@/lib/labels";
import { addressPath } from "@/lib/paths";
import { BELL } from "./AlertSettings";
import { Age } from "./Age";
import { useCoin } from "./CoinProvider";
import { useFeed } from "./FeedProvider";
import { StopWatching } from "./StopWatching";
import { Stone } from "./Stone";
import type { Activity, WatchedAddress } from "./WatchlistProvider";

type Props = {
  watched: WatchedAddress;
  balances: Balances | undefined;
  latest: Activity | undefined;
  language: Language;
  onStop: () => void;
};

export function WatchedRow({ watched, balances, latest, language, onStop }: Props) {
  const t = translations[language];
  const { usdShort, rowAmount } = formats[language];
  const { prices } = useFeed();
  const [, setCoin] = useCoin();
  const { address } = watched;
  const name = watched.name || findLabel(address);
  const rule = describeRule(watched.rule ?? DEFAULT_RULE, language);
  const value =
    balances && prices.eth
      ? COINS.reduce((sum, coin) => sum + balances[coin] * (prices[coin] ?? 0), 0)
      : null;

  return (
    <li>
      <Link
        href={addressPath(language, address)}
        transitionTypes={["forward"]}
        onClick={() => watched.coin && setCoin(watched.coin)}
      >
        <Stone address={address} />
        <span className="watched-name">
          {name && <b>{name}</b>}
          <span className="mono">{shorten(address)}</span>
          {rule && (
            <small title={t.alerts}>
              <svg viewBox="0 0 20 20" width="12" height="12" aria-hidden="true">
                <path d={BELL} />
              </svg>
              {rule}
            </small>
          )}
        </span>
        <span className="watched-value">
          <b title={t.totalValue}>{value === null ? "\u00a0" : usdShort(value)}</b>
          <small>
            {latest ? (
              <>
                {latest.incoming ? "+" : "−"}
                {rowAmount(latest.amount)} {SYMBOLS[latest.coin]}
                <span>
                  , <Age timestamp={latest.timestamp} language={language} brief />
                </span>
              </>
            ) : (
              t.noMovement
            )}
          </small>
        </span>
      </Link>
      <StopWatching name={name ?? shorten(address)} language={language} onStop={onStop} />
    </li>
  );
}
