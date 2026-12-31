"use client";

import { useEffect, useRef } from "react";
import { formats, translations, type Language } from "@/lib/i18n";
import type { Block } from "@/lib/types";
import { Age } from "./Age";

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
  const previous = useRef<number | undefined>(undefined);
  const first = blocks[0]?.number;

  useEffect(() => {
    const shifted =
      previous.current === undefined || first === undefined ? 0 : first - previous.current;
    previous.current = first;
    const list = ref.current;
    if (!list || shifted <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const width = (list.firstElementChild as HTMLElement).offsetWidth * Math.min(shifted, 2);
    list.animate([{ transform: `translateX(${-width}px)` }, { transform: "none" }], {
      duration: 700,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    });
  }, [first]);

  if (!blocks.length) return null;
  return (
    <section className="chain" aria-labelledby="strip-heading">
      <h2 id="strip-heading">{t.previousBlocks}</h2>
      <div className="chain-scroll">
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
