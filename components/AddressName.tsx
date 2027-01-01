"use client";

import { translations, type Language } from "@/lib/i18n";
import { findLabel, shorten, ZERO_ADDRESS } from "@/lib/labels";
import { Stone } from "./Stone";
import { useWatchlist } from "./WatchlistProvider";

type Props = { address: string; side: "from" | "to"; language: Language };

export function AddressName({ address, side, language }: Props) {
  const { watchlist } = useWatchlist();
  const own = watchlist.find((watched) => watched.address === address.toLowerCase())?.name;
  const name =
    own ||
    (address === ZERO_ADDRESS ? translations[language].zeroAddress[side].name : findLabel(address));
  return (
    <>
      <Stone address={address} />
      <span className={name ? "label" : undefined}>{name ?? shorten(address)}</span>
    </>
  );
}
