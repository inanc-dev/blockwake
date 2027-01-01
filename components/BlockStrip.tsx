"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { inEth, movedIn, SYMBOLS, type Coin } from "@/lib/coins";
import { formats, translations, type Language } from "@/lib/i18n";
import { fillStyle } from "@/lib/size";
import type { Block } from "@/lib/types";
import { useFeed } from "./FeedProvider";
import { useDragScroll } from "./useDragScroll";

const BLOCK_TIME = 12;

type Props = {
  blocks: Block[];
  coin: Coin;
  selected: number | null;
  paused: boolean;
  queued: number;
  language: Language;
  select: (number: number | null) => void;
  togglePause: () => void;
};

export function BlockStrip(props: Props) {
  const { blocks, coin, selected, paused, queued, language, select, togglePause } = props;
  const t = translations[language];
  const { integer, total, time } = formats[language];
  const { prices } = useFeed();
  const ref = useRef<HTMLOListElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const previous = useRef<number | undefined>(undefined);
  const drift = useRef(0);
  const first = blocks[0]?.number;
  const moved = useMemo(() => blocks.map((block) => movedIn(block, coin)), [blocks, coin]);

  useDragScroll(scroller, blocks.length > 0);

  useLayoutEffect(() => {
    const shifted =
      previous.current === undefined || first === undefined ? 0 : first - previous.current;
    previous.current = first;
    const list = ref.current;
    if (!list || !scroller.current || shifted <= 0) return;
    const width = (list.firstElementChild as HTMLElement).offsetWidth;
    if (scroller.current.scrollLeft > 0 || selected !== null) {
      scroller.current.scrollLeft += width * shifted;
      if (selected !== null) drift.current += width * shifted;
      return;
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    list.animate(
      [{ transform: `translateX(${-width * Math.min(shifted, 2)}px)` }, { transform: "none" }],
      {
        duration: 700,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      },
    );
  }, [first]);

  // undo the scrolling that kept the selected block in place
  useEffect(() => {
    if (selected !== null || !drift.current) return;
    scroller.current?.scrollBy({ left: -drift.current, behavior: "smooth" });
    drift.current = 0;
  }, [selected]);

  useEffect(() => {
    const strip = scroller.current;
    const item = strip?.querySelector("[aria-pressed=true]");
    if (!strip || !item) return;
    const observer = new IntersectionObserver(
      ([entry]) => strip.toggleAttribute("data-focused", entry.isIntersecting),
      { root: strip, threshold: 0.6 },
    );
    observer.observe(item);
    return () => {
      observer.disconnect();
      strip.removeAttribute("data-focused");
    };
  }, [selected]);

  const pauseLabel = paused ? t.resume(queued) : t.pause;
  return (
    <section className="chain" aria-label={t.recentBlocks}>
      <button
        type="button"
        className="pause"
        aria-pressed={paused}
        aria-label={pauseLabel}
        title={pauseLabel}
        onClick={togglePause}
      >
        <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
          <path d={paused ? "M3 1V13L12 7Z" : "M4 1V13M10 1V13"} />
        </svg>
        {queued > 0 && <span>{queued}</span>}
      </button>

      <div className="chain-scroll" ref={scroller}>
        <ol ref={ref}>
          <NextBlock key={first} after={blocks[0]} paused={paused} language={language} />
          {blocks.map((block, i) => (
            <li key={block.number}>
              <button
                type="button"
                title={`${time.format(block.timestamp * 1000)}\n${t.showBlockTransactions}`}
                aria-pressed={block.number === selected}
                onClick={() => select(block.number === selected ? null : block.number)}
              >
                <span
                  className="node"
                  style={fillStyle(inEth(moved[i], coin, prices))}
                  aria-hidden="true"
                />
                <b>{integer.format(block.number)}</b>
                <small>
                  {total(moved[i])} {SYMBOLS[coin]}
                </small>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

type NextProps = { after: Block | undefined; paused: boolean; language: Language };

function NextBlock({ after, paused, language }: NextProps) {
  const t = translations[language];
  const [elapsed] = useState(() =>
    after ? Math.min(BLOCK_TIME - 1, Math.max(0, Date.now() / 1000 - after.timestamp - 5)) : 0,
  );
  return (
    <li className="next" data-paused={paused} aria-hidden="true">
      <div style={{ "--elapsed": `${-elapsed}s` } as CSSProperties}>
        <span className="node">
          <i />
          <i />
          <i />
          <i />
        </span>
        <b>{t.nextBlock}</b>
        <small>{t.forming}</small>
      </div>
    </li>
  );
}
