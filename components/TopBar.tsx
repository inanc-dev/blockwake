"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { translations, type Language } from "@/lib/i18n";
import { addressPath, isSection } from "@/lib/paths";
import { useCoin } from "./CoinProvider";
import { useFeed } from "./FeedProvider";
import { LanguageSwitch } from "./LanguageSwitch";
import { PriceButton } from "./PriceButton";
import { useWatchlist } from "./WatchlistProvider";

const PULSE = "M0 9H12L16 4L22 16L28 1L32 9H44";

type Props = { language: Language; paused?: boolean; backToLive?: () => void };

export function TopBar({ language, paused = false, backToLive }: Props) {
  const t = translations[language];
  const path = usePathname();
  const { blocks, connected, healthy } = useFeed();
  const [coin] = useCoin();
  const { unseenCount } = useWatchlist();

  const status: keyof typeof t.status = !connected
    ? blocks.length
      ? "disconnected"
      : "connecting"
    : !healthy
      ? "noResponse"
      : paused
        ? "paused"
        : "live";
  const onLiveFeed = path === "/";
  const onAddresses = isSection(path.split("/")[1]);
  const addressesTransition = onAddresses ? "back" : "forward";

  const onLiveClick = (e: React.MouseEvent) => {
    if (!backToLive || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    backToLive();
  };

  return (
    <header className="topbar">
      <Link href="/" className="brand" transitionTypes={["back"]} onClick={onLiveClick}>
        Blockwake
      </Link>
      <nav className="menu" aria-label={t.menu}>
        <Link
          href="/"
          onClick={onLiveClick}
          transitionTypes={["back"]}
          aria-current={onLiveFeed ? "page" : undefined}
        >
          {t.liveFeed}
          {onLiveFeed && <span className="menu-underline" />}
        </Link>
        <Link
          href={addressPath(language)}
          transitionTypes={[addressesTransition]}
          aria-current={onAddresses ? "page" : undefined}
        >
          {t.addresses}
          {onAddresses && <span className="menu-underline" />}
          {unseenCount > 0 && !onAddresses && (
            <span className="badge" aria-label={t.newTransfers(unseenCount)}>
              {unseenCount > 99 ? "99+" : unseenCount}
            </span>
          )}
        </Link>
      </nav>
      {/* the dollar coins always cost about one dollar */}
      <PriceButton coin={coin === "wbtc" ? coin : "eth"} language={language} />
      <p className="status" data-live={status === "live"} role="status">
        <svg className="pulse" viewBox="0 0 44 18" width="44" height="18" aria-hidden="true">
          <path d={status === "live" ? PULSE : "M0 9H44"} />
          {status === "live" && (
            <path key={blocks[0]?.number} className="spark" d={PULSE} pathLength={100} />
          )}
        </svg>
        {t.status[status]}
      </p>
      <LanguageSwitch language={language} />
    </header>
  );
}
