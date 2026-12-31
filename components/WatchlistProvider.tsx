"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ASSET_IDS, ASSETS, type AssetId } from "@/lib/assets";
import { formats, translations, type Language } from "@/lib/i18n";
import { addressName } from "@/lib/labels";
import { notify } from "@/lib/notification";
import { addressPath } from "@/lib/paths";
import { playSound, prepareSound, type SoundKind } from "@/lib/sound";
import { useFeed } from "./FeedProvider";

const STORAGE_KEY = "blockwake-watchlist";
const MAX_ACTIVITY = 100;
const MAX_NOTIFICATION_AGE = 120;
const MAX_SEPARATE_NOTIFICATIONS = 3;
const TOAST_DURATION = 10_000;
// scammers send tiny amounts from lookalike addresses, so tokens worth less than this are ignored
const TOKEN_DUST_USD = 0.1;

type WatchedAddress = { address: string; name: string; addedAt: number };
type Activity = {
  hash: string;
  address: string;
  counterparty: string | null;
  incoming: boolean;
  asset: AssetId;
  amount: number;
  log?: number;
  timestamp: number;
};
type Alert = { title: string; body: string; tag: string; path: string };
type Store = {
  watchlist: WatchedAddress[];
  activity: Activity[];
  notifications: boolean;
  sound: boolean;
  seenAt: number;
};
const EMPTY: Store = { watchlist: [], activity: [], notifications: false, sound: true, seenAt: 0 };

type Watchlist = Store & {
  ready: boolean;
  unseenCount: number;
  watch: (address: string, name: string) => void;
  unwatch: (address: string) => void;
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

export const activityKey = ({ address, hash, log }: Pick<Activity, "address" | "hash" | "log">) =>
  `${address}${hash}${log ?? ""}`;

// activity that was stored before tokens were supported
type OldActivity = Omit<Activity, "asset" | "amount"> & { eth: number };

function parse(raw: string | null): Store {
  try {
    const store: Store = { ...EMPTY, ...JSON.parse(raw ?? "{}") };
    const activity = store.activity.map((item: Activity | OldActivity): Activity => {
      if (!("eth" in item)) return item;
      const { eth, ...rest } = item;
      return { ...rest, asset: "eth", amount: eth };
    });
    return { ...store, activity };
  } catch {
    return EMPTY;
  }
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
  const [store, setStore] = useState<Store | null>(null);
  const [toasts, setToasts] = useState<Alert[]>([]);
  const handled = useRef(new Set<string>());

  useEffect(prepareSound, []);

  useEffect(() => {
    if (!toasts.length) return;
    const timer = setTimeout(() => setToasts([]), TOAST_DURATION);
    return () => clearTimeout(timer);
  }, [toasts]);

  useEffect(() => {
    setStore(parse(localStorage.getItem(STORAGE_KEY)));
    const sync = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setStore(parse(e.newValue));
    };
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (store) localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }, [store]);

  useEffect(() => {
    if (!store?.watchlist.length) return;
    for (const item of store.activity) handled.current.add(activityKey(item));

    const arrived: Activity[] = [];
    for (const b of blocks) {
      for (const watched of store.watchlist) {
        if (b.timestamp < watched.addedAt) continue;
        for (const asset of ASSET_IDS) {
          for (const { hash, from, to, amount, log } of b.transfers[asset] ?? []) {
            const incoming = to === watched.address;
            if (!incoming && from !== watched.address) continue;
            const key = activityKey({ address: watched.address, hash, log });
            if (handled.current.has(key)) continue;
            handled.current.add(key);
            const price = prices[asset];
            if (log !== undefined && price !== undefined && amount * price < TOKEN_DUST_USD) {
              continue;
            }
            arrived.push({
              hash,
              address: watched.address,
              counterparty: incoming ? from : to,
              incoming,
              asset,
              amount,
              log,
              timestamp: b.timestamp,
            });
          }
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
      (item) => Date.now() / 1000 - item.timestamp < MAX_NOTIFICATION_AGE,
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
              `${formats[language].rowAmount(item.amount)} ${ASSETS[item.asset].symbol}`,
            ),
            tag: activityKey(item),
            path: addressPath(language, item.address),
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
          onClick: () => router.push(alert.path),
          silent: store.sound,
        });
      }
    }
  }, [blocks, prices, store, language, router]);

  const value = useMemo<Watchlist>(() => {
    const current = store ?? EMPTY;
    const update = (f: (current: Store) => Partial<Store>) =>
      setStore((previous) => previous && { ...previous, ...f(previous) });
    return {
      ...current,
      ready: store !== null,
      unseenCount: current.activity.filter((item) => item.timestamp > current.seenAt).length,
      watch: (address, name) =>
        update((s) => ({
          watchlist: [
            ...s.watchlist.filter((w) => w.address !== address),
            { address, name: name.trim(), addedAt: Math.floor(Date.now() / 1000) },
          ],
        })),
      unwatch: (address) =>
        update((s) => ({
          watchlist: s.watchlist.filter((w) => w.address !== address),
          activity: s.activity.filter((item) => item.address !== address),
        })),
      setNotifications: (notifications) => update(() => ({ notifications })),
      setSound: (sound) => update(() => ({ sound })),
      markSeen: () => update((s) => ({ seenAt: s.activity[0]?.timestamp ?? s.seenAt })),
    };
  }, [store]);

  return (
    <WatchlistContext value={value}>
      {children}
      <div className="toasts" role="status">
        {toasts.map((toast) => (
          <Link
            key={toast.tag}
            href={toast.path}
            transitionTypes={["forward"]}
            onClick={() => setToasts([])}
          >
            <b>{toast.title}</b>
            <span>{toast.body}</span>
          </Link>
        ))}
      </div>
    </WatchlistContext>
  );
}
