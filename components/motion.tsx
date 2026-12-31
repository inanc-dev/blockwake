"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";

export function AnimatedNumber({
  value,
  format,
}: {
  value: number;
  format: (n: number) => string;
}) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);

  useEffect(() => {
    const start = current.current;
    if (start === value) return;
    const show = (n: number) => {
      current.current = n;
      setShown(n);
    };
    if (prefersReducedMotion() || document.hidden) return show(value);

    const t0 = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - t0) / 800));
      show(t === 1 ? value : start + (value - start) * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{format(shown)}</>;
}

export function useMorph(target: number[] | null) {
  const [shape, setShape] = useState(target);
  const current = useRef(target);
  const key = target?.join();

  useEffect(() => {
    const from = current.current;
    const show = (next: number[] | null) => {
      current.current = next;
      setShape(next);
    };
    if (!target || !from || prefersReducedMotion() || document.hidden) return show(target);

    const t0 = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - t0) / 550));
      const eased = 1 - (1 - t) ** 3;
      show(t === 1 ? target : target.map((v, i) => from[i] + (v - from[i]) * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [key]);

  return shape;
}

export function useFadeOut<T>(value: T, ref: RefObject<HTMLElement | null>) {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    if (value === settled) return;
    if (!ref.current || prefersReducedMotion() || document.hidden) {
      setSettled(value);
      return;
    }
    const fade = ref.current.animate(
      { opacity: 0 },
      {
        duration: 140,
        easing: "ease-in",
        fill: "forwards",
      },
    );
    fade.onfinish = () => setSettled(value);
    return () => fade.cancel();
  }, [value, settled, ref]);

  return settled;
}

export function useFlowingList(ref: RefObject<HTMLOListElement | null>, group: string, scene = "") {
  const previous = useRef<{
    group: string;
    scene: string;
    positions: Map<string, number>;
  } | null>(null);

  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) {
      previous.current = null;
      return;
    }
    const rows = [...list.children] as HTMLElement[];
    // relative to the list, so that content appearing above it does not move the rows
    const top = rows[0]?.offsetTop ?? 0;
    const positions = new Map(rows.map((row) => [row.dataset.key ?? "", row.offsetTop - top]));
    const before = previous.current;
    previous.current = { group, scene, positions };

    if (!before || prefersReducedMotion() || document.hidden) return;

    if (before.scene !== scene) {
      for (const [n, row] of rows.entries()) {
        if (row.getBoundingClientRect().top > innerHeight) break;
        const delay = Math.min(n, 14) * 25;
        row.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 320,
          delay,
          easing: "ease-out",
          fill: "backwards",
        });
        row.animate([{ transform: "scaleX(0)" }, { transform: "none" }], {
          duration: 700,
          delay,
          easing: EASING,
          fill: "backwards",
          pseudoElement: "::after",
        });
      }
      return;
    }
    if (before.group !== group) return;

    const known = (row: HTMLElement) => before.positions.has(row.dataset.key ?? "");
    const lastKnown = rows.findLastIndex(known);
    const added = lastKnown < 0 ? [] : rows.slice(lastKnown + 1);
    for (const [n, row] of added.entries()) {
      if (row.getBoundingClientRect().top > innerHeight * 1.5) break;
      row.animate(
        [
          { opacity: 0, transform: "translateY(1.5rem)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 500, delay: Math.min(n, 14) * 35, easing: EASING, fill: "backwards" },
      );
    }

    if (list.getBoundingClientRect().top < 0) return;
    for (const row of rows.slice(0, rows.length - added.length)) {
      if (row.getBoundingClientRect().top > innerHeight * 1.5) break;
      const previousTop = before.positions.get(row.dataset.key ?? "");
      const currentTop = row.offsetTop - top;
      if (previousTop === undefined) {
        row.animate(
          [
            { opacity: 0, transform: "translateY(-0.75rem)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 600, easing: EASING },
        );
        row.animate([{ transform: "scaleX(0)" }, { transform: "none" }], {
          duration: 900,
          easing: EASING,
          pseudoElement: "::after",
        });
      } else if (previousTop !== currentTop) {
        row.animate(
          [{ transform: `translateY(${previousTop - currentTop}px)` }, { transform: "none" }],
          { duration: 600, easing: EASING },
        );
      }
    }
  });
}
