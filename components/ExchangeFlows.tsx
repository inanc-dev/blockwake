"use client";

import { useEffect, useState } from "react";
import { ASSETS, type AssetId } from "@/lib/assets";
import { formats, translations, type Language } from "@/lib/i18n";
import type { FlowSummary } from "@/lib/types";
import { Choice } from "./Choice";
import { useFeed } from "./FeedProvider";

const WINDOWS = ["hour", "day"] as const;
const SHOWN = 5;
const BLOCK_TIME = 12;

export function ExchangeFlows({ language }: { language: Language }) {
  const t = translations[language];
  const { total, rowAmount, usdShort } = formats[language];
  const short = (n: number) => (n >= 1000 ? rowAmount(n) : total(n));
  const { asset, blocks, prices } = useFeed();
  const [span, setSpan] = useState<(typeof WINDOWS)[number]>("day");
  const [showAll, setShowAll] = useState(false);
  const [loaded, setLoaded] = useState<{ asset: AssetId; summary: FlowSummary } | null>(null);
  const newest = blocks[0]?.hash;

  useEffect(() => {
    if (!newest || document.hidden) return;
    const controller = new AbortController();
    fetch(`/api/flows/${asset}`, { signal: controller.signal })
      .then(async (response) => {
        if (response.ok) setLoaded({ asset, summary: await response.json() });
      })
      // the next block brings another try
      .catch(() => {});
    return () => controller.abort();
  }, [asset, newest]);

  if (loaded?.asset !== asset || !loaded.summary[span].blocks) return null;
  const { exchanges, blocks: seen } = loaded.summary[span];
  const { symbol } = ASSETS[asset];
  const price = prices[asset];
  const sum = (side: "in" | "out") => exchanges.reduce((n, flow) => n + flow[side], 0);
  const net = sum("in") - sum("out");
  const largest = Math.max(...exchanges.flatMap((flow) => [flow.in, flow.out]), Number.MIN_VALUE);
  const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${short(Math.abs(n))}`;
  const bar = (n: number) => ({ "--share": n / largest }) as React.CSSProperties;

  return (
    <section className="flows" aria-labelledby="flows-heading">
      <div className="flows-header">
        <div>
          <h2 id="flows-heading">{t.exchangeFlows}</h2>
          <p className="flows-net">
            {exchanges.length > 0 ? (
              <>
                <b>
                  {short(Math.abs(net))} {symbol}
                </b>{" "}
                {price !== undefined && <span>≈ {usdShort(Math.abs(net) * price)}</span>}{" "}
                {net >= 0 ? t.netInflow : t.netOutflow}
              </>
            ) : (
              t.noFlows(symbol)
            )}
          </p>
        </div>
        <Choice
          label={t.priceRange}
          options={WINDOWS.map((value) => ({ value, text: t.flowWindows[value] }))}
          picked={span}
          onPick={setSpan}
        />
      </div>

      {exchanges.length > 0 && (
        <table>
          <thead>
            <tr>
              <th scope="col">{t.exchange}</th>
              <th scope="col">{t.flowOut}</th>
              <th scope="col">{t.flowIn}</th>
              <th scope="col">{t.flowNet}</th>
            </tr>
          </thead>
          <tbody>
            {exchanges.slice(0, showAll ? undefined : SHOWN).map((flow) => (
              <tr key={flow.exchange}>
                <th scope="row">{flow.exchange}</th>
                <td data-side="out" title={t.transferCount(flow.outCount)} style={bar(flow.out)}>
                  <span>{flow.outCount ? short(flow.out) : "–"}</span>
                </td>
                <td data-side="in" title={t.transferCount(flow.inCount)} style={bar(flow.in)}>
                  <span>{flow.inCount ? short(flow.in) : "–"}</span>
                </td>
                <td>{signed(flow.in - flow.out)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p className="flows-note">
        {t.flowNote(Math.round((seen * BLOCK_TIME) / 60), seen)}
        {exchanges.length > SHOWN && (
          <button type="button" className="plain" onClick={() => setShowAll(!showAll)}>
            {showAll ? t.showLess : t.showAllExchanges(exchanges.length)}
          </button>
        )}
      </p>
    </section>
  );
}
