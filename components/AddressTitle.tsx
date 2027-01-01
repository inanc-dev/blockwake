"use client";

import { useRef, useState } from "react";
import { translations, type Language } from "@/lib/i18n";
import { addressName } from "@/lib/labels";
import { useWatchlist } from "./WatchlistProvider";
import { WatchTransition } from "./WatchTransition";

const PENCIL_ICON = "M1.5 12.5L2.25 9.25L10 1.5L12.5 4L4.75 11.75ZM8.25 3.25L10.75 5.75";
const CHECK_ICON = "M1.5 7.5L5.5 11.5L12.5 3";

export function AddressTitle({ address, language }: { address: string; language: Language }) {
  const t = translations[language];
  const { watchlist, rename } = useWatchlist();
  const watched = watchlist.find((w) => w.address === address);
  const [draft, setDraft] = useState<string | null>(null);
  const [edited, setEdited] = useState(false);
  const cancelled = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  const editing = watched !== undefined && draft !== null;

  const finish = () => {
    if (!cancelled.current && draft !== null) rename(address, draft);
    cancelled.current = false;
    setDraft(null);
    setEdited(true);
  };

  return (
    <WatchTransition>
      <div className="address-title" data-editing={editing}>
        {editing ? (
          <textarea
            rows={1}
            className="page-title"
            aria-label={t.namePlaceholder}
            placeholder={addressName(address)}
            maxLength={30}
            value={draft}
            autoFocus
            autoComplete="off"
            onFocus={(e) => e.target.setSelectionRange(draft.length, draft.length)}
            onChange={(e) => setDraft(e.target.value.replace(/\s*\n\s*/g, " "))}
            onBlur={finish}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || (e.key !== "Enter" && e.key !== "Escape")) return;
              e.preventDefault();
              cancelled.current = e.key === "Escape";
              button.current?.focus();
            }}
          />
        ) : (
          <h1 className="page-title" data-dimmed={edited && !watched?.name}>
            {watched?.name || addressName(address)}
          </h1>
        )}
        {watched && (
          <button
            ref={button}
            type="button"
            className="rename"
            title={editing ? t.saveName : t.rename}
            aria-label={editing ? t.saveName : t.rename}
            onMouseDown={(e) => editing && e.preventDefault()}
            onClick={() => (editing ? finish() : setDraft(watched.name))}
          >
            <svg viewBox="0 0 14 14" width="16" height="16" aria-hidden="true">
              <path className="pencil" d={PENCIL_ICON} />
              <path className="check" d={CHECK_ICON} pathLength={1} />
            </svg>
          </button>
        )}
      </div>
    </WatchTransition>
  );
}
