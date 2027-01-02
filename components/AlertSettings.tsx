"use client";

import { useEffect, useState } from "react";
import { translations, type Language } from "@/lib/i18n";
import { notify } from "@/lib/notification";
import { playSound } from "@/lib/sound";
import { AddressRule } from "./AddressRule";
import { PopoverPanel } from "./PopoverPanel";
import { useWatchlist, type WatchedAddress } from "./WatchlistProvider";

export const BELL = "M4 14V9a6 6 0 0 1 12 0v5l1.5 2h-15zM8 18.5h4";

type Props = { watched?: WatchedAddress; language: Language };

export function AlertSettings({ watched, language }: Props) {
  const t = translations[language];
  const { notifications, setNotifications, sound, setSound } = useWatchlist();
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [testResult, setTestResult] = useState<"sent" | "failed" | null>(null);
  const readPermission = () =>
    setPermission(
      // Android has the API, but lets only installed apps use it
      "Notification" in window && !navigator.userAgent.includes("Android")
        ? Notification.permission
        : "unsupported",
    );
  useEffect(readPermission, []);

  const blocked = permission === "denied" || permission === "unsupported";
  const enabled = notifications && permission === "granted";

  const sendTest = () => {
    const ok = notify("Blockwake", t.testBody, `test-${Date.now()}`);
    setTestResult(ok ? "sent" : "failed");
  };
  const toggle = async () => {
    setTestResult(null);
    if (enabled) return setNotifications(false);
    const answer = await Notification.requestPermission();
    setPermission(answer);
    setNotifications(answer === "granted");
  };

  return (
    <PopoverPanel
      id="alert-settings"
      name={t.alerts}
      icon={<path d={BELL} data-filled={sound || enabled} />}
      onOpen={readPermission}
    >
      {() => (
        <>
          {watched && <AddressRule key={language} watched={watched} language={language} />}

          <section className="setting">
            {watched && <h3>{t.alertEverywhere}</h3>}
            <Switch
              name={t.desktop}
              note={
                permission === "unsupported"
                  ? t.notificationsUnsupported
                  : blocked
                    ? t.notificationsBlocked
                    : t.desktopNote
              }
              checked={enabled}
              disabled={blocked}
              toggle={() => void toggle()}
            />
            <div className="setting-extra" data-open={enabled}>
              <div>
                <button type="button" tabIndex={enabled ? 0 : -1} onClick={sendTest}>
                  {t.sendTest}
                </button>
                {testResult && (
                  <p role="status">{testResult === "sent" ? t.testSent : t.testFailed}</p>
                )}
              </div>
            </div>
          </section>

          <section className="setting">
            <Switch
              name={t.sound}
              note={t.soundNote}
              checked={sound}
              toggle={() => setSound(!sound)}
            />
            <div className="setting-extra" data-open={sound}>
              <div>
                {(["incoming", "outgoing"] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    tabIndex={sound ? 0 : -1}
                    aria-label={kind === "incoming" ? t.playIncoming : t.playOutgoing}
                    onClick={() => void playSound(kind)}
                  >
                    <svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true">
                      <path d="M1 0L9 5L1 10Z" />
                    </svg>
                    {t.directions[kind]}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </PopoverPanel>
  );
}

function Switch({
  name,
  note,
  checked,
  disabled = false,
  toggle,
}: {
  name: string;
  note: string;
  checked: boolean;
  disabled?: boolean;
  toggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={toggle}
    >
      <span>
        <b>{name}</b>
        <small>{note}</small>
      </span>
      <i aria-hidden="true" />
    </button>
  );
}
