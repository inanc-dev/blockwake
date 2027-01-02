"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { deservesAlert, type AlertRule } from "@/lib/alert-rule";
import { COINS, SYMBOLS, transfersOf, type Coin } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import { closeGap, followBlocks, type Progress } from "@/lib/gaps";
import { addressName } from "@/lib/labels";
import { notify } from "@/lib/notification";
import { addressPath } from "@/lib/paths";
import { playSound, prepareSound, type SoundKind } from "@/lib/sound";
import { useCoin } from "./CoinProvider";
import { useFeed } from "./FeedProvider";
import { Stone } from "./Stone";
import { useMissed } from "./useMissed";

const STORAGE_KEY = "blockwake-watchlist";
const MAX_ACTIVITY = 100;
const MAX_NOTIFICATION_AGE = 120;
const MAX_SEPARATE_NOTIFICATIONS = 3;
const TOAST_DURATION = 10_000;

// addresses saved before tokens were added have no coin
export type WatchedAddress = {
  address: string;
  name: string;
  addedAt: number;
  coin?: Coin;
  rule?: AlertRule;
};
export type Activity = {
  key: string;
  hash: string;
  address: string;
  counterparty: string | null;
  incoming: boolean;
  coin: Coin;
  amount: number;
  timestamp: number;
};
type Alert = {
  title: string;
  body: string;
  tag: string;
  path: string;
  address?: string;
  coin?: Coin;
};
type Store = {
  watchlist: WatchedAddress[];
  activity: Activity[];
  notifications: boolean;
  sound: boolean;
  seenAt: number;
} & Progress;
const EMPTY: Store = {
  watchlist: [],
  activity: [],
  notifications: false,
  sound: true,
  seenAt: 0,
  gaps: [],
};

type Watchlist = Store & {
  ready: boolean;
  unseenCount: number;
  watch: (address: string, name: string) => void;
  rename: (address: string, name: string) => void;
  unwatch: (address: string) => void;
  setRule: (address: string, rule: AlertRule) => void;
  setNotifications: (enabled: boolean) => void;
  setSound: (enabled: boolean) => void;
  markSeen: () => void;
};
const WatchlistContext = createContext<Watchlist | null>(null);
export function useWatchlist() {
  const context = useContext(WatchlistContext);
  if (!context) throw new Error("useWatchlist needs a WatchlistProvider");
  return context;
}

const ruleOf = (store: Store, address: string) =>
  store.watchlist.find((w) => w.address === address)?.rule;

function parse(raw: string | null): Store {
  try {
    const stored = { ...EMPTY, ...JSON.parse(raw ?? "{}") };
    // activity saved before tokens were added has only an ETH amount
    const activity = stored.activity.map(
      ({ eth, ...item }: Partial<Activity> & { eth?: number }) => ({
        key: item.hash,
        coin: "eth",
        amount: eth,
        ...item,
      }),
    );
    return { ...stored, activity };
  } catch {
    return EMPTY;
  }
}

// browsers that block site data throw on any access to localStorage
function load() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function save(store: Store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {}
}

export function WatchlistProvider({
  language,
  children,
}: {
  language: Language;
  children: React.ReactNode;
}) {
  const { blocks, prices } = useFeed();
  const router = useRouter();
  const [coin, setCoin] = useCoin();
  const [store, setStore] = useState<Store | null>(null);
  const [toasts, setToasts] = useState<Alert[]>([]);
  const handled = useRef(new Set<string>());
  const missed = useRef(0);

  useEffect(prepareSound, []);

  useEffect(() => {
    if (!toasts.length) return;
    const timer = setTimeout(() => setToasts([]), TOAST_DURATION);
    return () => clearTimeout(timer);
  }, [toasts]);

  useEffect(() => {
    setStore(parse(load()));
    const sync = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setStore(parse(e.newValue));
    };
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (store) save(store);
  }, [store]);

  useEffect(() => {
    if (!store?.watchlist.length) return;
    for (const item of store.activity) handled.current.add(item.address + item.key);

    const arrived: Activity[] = [];
    for (const b of blocks) {
      const transfers = COINS.flatMap((coin) =>
        transfersOf(b, coin).map((tx) => ({ ...tx, coin })),
      );
      for (const watched of store.watchlist) {
        if (b.timestamp < watched.addedAt) continue;
        for (const tx of transfers) {
          const incoming = tx.to === watched.address;
          if (
            (!incoming && tx.from !== watched.address) ||
            handled.current.has(watched.address + tx.key)
          )
            continue;
          handled.current.add(watched.address + tx.key);
          arrived.push({
            key: tx.key,
            hash: tx.hash,
            address: watched.address,
            counterparty: incoming ? tx.from : tx.to,
            incoming,
            coin: tx.coin,
            amount: tx.amount,
            timestamp: b.timestamp,
          });
        }
      }
    }
    if (!arrived.length) return;
    setStore(
      (current) =>
        current && {
          ...current,
          activity: [...arrived, ...current.activity]
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, MAX_ACTIVITY),
        },
    );

    const fresh = arrived.filter(
      (item) =>
        Date.now() / 1000 - item.timestamp < MAX_NOTIFICATION_AGE &&
        deservesAlert(item, ruleOf(store, item.address), prices),
    );
    if (!fresh.length) return;
    const t = translations[language];
    const alerts: Alert[] =
      fresh.length > MAX_SEPARATE_NOTIFICATIONS
        ? [
            {
              title: t.notificationBatch(fresh.length),
              body: t.notificationBatchBody,
              tag: fresh[0].hash,
              path: addressPath(language),
            },
          ]
        : fresh.map((item) => ({
            title:
              store.watchlist.find((w) => w.address === item.address)?.name ||
              addressName(item.address),
            body: t.notificationBody(
              item.incoming,
              `${formats[language].rowAmount(item.amount)} ${SYMBOLS[item.coin]}`,
            ),
            tag: item.address + item.key,
            path: `${addressPath(language, item.address)}?coin=${item.coin}`,
            address: item.address,
            coin: item.coin,
          }));

    setToasts(alerts);
    if (store.sound) {
      const kinds: SoundKind[] = [];
      if (fresh.some((item) => item.incoming)) kinds.push("incoming");
      if (fresh.some((item) => !item.incoming)) kinds.push("outgoing");
      void playSound(...kinds);
    }
    if (store.notifications) {
      for (const alert of alerts) {
        notify(alert.title, alert.body, alert.tag, {
          onClick: () => {
            if (alert.coin) setCoin(alert.coin);
            router.push(alert.path);
          },
          silent: store.sound,
        });
      }
    }
  }, [blocks, prices, store, language, router, setCoin]);

  useEffect(() => {
    const numbers = blocks.map((b) => b.number);
    setStore(
      (current) =>
        current &&
        followBlocks(
          current,
          numbers,
          current.watchlist.map((w) => w.address),
        ),
    );
  }, [blocks, store === null]);

  useMissed(store?.gaps ?? [], (gap, address, transfers) => {
    const watched = store?.watchlist.find((w) => w.address === address);
    const added = transfers
      .filter((tx) => watched && tx.timestamp >= watched.addedAt)
      .map((tx) => ({ ...tx, address }));
    missed.current += added.filter((tx) => deservesAlert(tx, watched?.rule, prices)).length;
    setStore((current) => {
      if (!current) return current;
      const known = new Set(current.activity.map((item) => item.address + item.key));
      return {
        ...current,
        gaps: closeGap(current.gaps, gap, address),
        activity: [
          ...current.activity,
          ...added.filter((item) => !known.has(item.address + item.key)),
        ]
          .sort((a, b) => b.timestamp - a.timestamp)
          .slice(0, MAX_ACTIVITY),
      };
    });
    if (store!.gaps.length > 1 || gap.addresses.length > 1 || !missed.current) return;
    const t = translations[language];
    setToasts([
      {
        title: t.whileAway,
        body: t.notificationBatch(missed.current),
        tag: `missed-${gap.before}`,
        path: addressPath(language),
      },
    ]);
    missed.current = 0;
  });

  const value = useMemo<Watchlist>(() => {
    const current = store ?? EMPTY;
    const update = (f: (current: Store) => Partial<Store>) =>
      setStore((previous) => previous && { ...previous, ...f(previous) });
    return {
      ...current,
      ready: store !== null,
      unseenCount: current.activity.filter(
        (item) =>
          item.timestamp > current.seenAt &&
          deservesAlert(item, ruleOf(current, item.address), prices),
      ).length,
      watch: (address, name) =>
        update((s) => ({
          watchlist: [
            ...s.watchlist.filter((w) => w.address !== address),
            { address, name: name.trim(), addedAt: Math.floor(Date.now() / 1000), coin },
          ],
        })),
      rename: (address, name) =>
        update((s) => ({
          watchlist: s.watchlist.map((w) =>
            w.address === address ? { ...w, name: name.trim() } : w,
          ),
        })),
      unwatch: (address) =>
        update((s) => ({
          watchlist: s.watchlist.filter((w) => w.address !== address),
          activity: s.activity.filter((item) => item.address !== address),
        })),
      setRule: (address, rule) =>
        update((s) => ({
          watchlist: s.watchlist.map((w) => (w.address === address ? { ...w, rule } : w)),
        })),
      setNotifications: (notifications) => update(() => ({ notifications })),
      setSound: (sound) => update(() => ({ sound })),
      markSeen: () => update((s) => ({ seenAt: s.activity[0]?.timestamp ?? s.seenAt })),
    };
  }, [store, coin, prices]);

  return (
    <WatchlistContext value={value}>
      {children}
      <div className="toasts" role="status">
        {toasts.map((toast) => (
          <Link
            key={toast.tag}
            href={toast.path}
            transitionTypes={["forward"]}
            onClick={() => {
              if (toast.coin) setCoin(toast.coin);
              setToasts([]);
            }}
          >
            {toast.address && <Stone address={toast.address} />}
            <div>
              <b>{toast.title}</b>
              <span>{toast.body}</span>
            </div>
          </Link>
        ))}
      </div>
    </WatchlistContext>
  );
}
