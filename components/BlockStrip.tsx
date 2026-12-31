"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { formats, translations, type Language } from "@/lib/i18n";
import type { Block } from "@/lib/types";
import { Age } from "./Age";
import { useDragScroll } from "./useDragScroll";

type Props = {
  blocks: Block[];
  selected: number | null;
  select: (number: number | null) => void;
  language: Language;
};

export function BlockStrip({ blocks, selected, select, language }: Props) {
  const t = translations[language];
  const { integer } = formats[language];
  const ref = useRef<HTMLOListElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const previous = useRef<number | undefined>(undefined);
  const first = blocks[0]?.number;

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

  if (!blocks.length) return null;
  return (
    <section className="chain" aria-labelledby="strip-heading">
      <h2 id="strip-heading">{t.previousBlocks}</h2>
      <div className="chain-scroll" ref={scroller}>
        <ol ref={ref}>
          {blocks.map((b) => (
            <li key={b.number}>
              <button
                type="button"
                title={t.showBlockTransactions}
                aria-pressed={b.number === selected}
                onClick={() => select(b.number === selected ? null : b.number)}
              >
                <span className="node" aria-hidden="true" />
                <b>{integer.format(b.number)}</b>
                <span className="age">
                  <Age timestamp={b.timestamp} language={language} />
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
