"use client";

import { ASSET_IDS, ASSETS } from "@/lib/assets";
import { translations, type Language } from "@/lib/i18n";
import { useFeed } from "./FeedProvider";

export function AssetPicker({ language }: { language: Language }) {
  const { asset, setAsset } = useFeed();
  return (
    <div className="assets" role="group" aria-label={translations[language].assetChoice}>
      {ASSET_IDS.map((id) => (
        <button
          key={id}
          type="button"
          title={ASSETS[id].name}
          aria-pressed={id === asset}
          onClick={() => setAsset(id)}
        >
          {ASSETS[id].symbol}
        </button>
      ))}
    </div>
  );
}
