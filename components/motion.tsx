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

// fades the old value out, then says whether the new one should be animated in
export function useReplaced<T, E extends HTMLElement>(value: T) {
  const ref = useRef<E>(null);
  const shown = useFadeOut(value, ref);
  const [first] = useState(value);
  const replaced = useRef(false);
  if (shown !== first) replaced.current = true;
  return { ref, shown, replaced: replaced.current };
}

const sendSpark = (row: HTMLElement, delay: number) =>
  row
    .querySelector(".wire")
    ?.animate([{ backgroundPositionX: "-4rem" }, { backgroundPositionX: "calc(100% + 4rem)" }], {
      duration: 900,
      delay,
      easing: "ease-in-out",
      pseudoElement: "::before",
    });

type Rows = Map<string, { row: HTMLElement; top: number }>;
type Motion = { fade?: Animation; opacity: number; slide?: Animation; offset: number };

// a slider changes the filter many times a second, so every step continues from what is on screen
const motions = new WeakMap<HTMLElement, Motion>();
const progress = (animation?: Animation) => animation?.effect?.getComputedTiming().progress ?? 1;
const opacityOf = (row: HTMLElement) => {
  const motion = motions.get(row);
  return motion ? motion.opacity + (1 - motion.opacity) * progress(motion.fade) : 1;
};
const offsetOf = (row: HTMLElement) => {
  const motion = motions.get(row);
  return motion ? motion.offset * (1 - progress(motion.slide)) : 0;
};

function fadeIn(row: HTMLElement, opacity: number) {
  // starts once the old row in the same place has gone
  const fade = row.animate([{ opacity }, { opacity: 1 }], {
    duration: 320,
    delay: 110,
    easing: "ease-out",
    fill: "backwards",
  });
  motions.set(row, { fade, opacity, offset: 0 });
}

function slideFrom(row: HTMLElement, offset: number) {
  const motion = motions.get(row);
  motion?.slide?.cancel();
  const slide = row.animate([{ transform: `translateY(${offset}px)` }, { transform: "none" }], {
    duration: 420,
    easing: EASING,
  });
  motions.set(row, { opacity: 1, ...motion, slide, offset });
}

// React has already removed these rows, so copies of them fade out in the same place
function fadeOutRows(parent: HTMLElement, list: HTMLElement, left: Rows, leaving: Rows) {
  const copy = list.cloneNode(false) as HTMLElement;
  copy.classList.add("leaving");
  copy.inert = true;
  for (const [key, { row, top }] of left) {
    const ghost = row.cloneNode(true) as HTMLElement;
    ghost.style.top = `${top + offsetOf(row)}px`;
    const opacity = opacityOf(row);
    copy.append(ghost);
    const fade = ghost.animate([{ opacity }, { opacity: 0 }], {
      duration: 150,
      easing: "ease-out",
      fill: "forwards",
    });
    leaving.set(key, { row: ghost, top });
    fade.onfinish = () => {
      ghost.remove();
      if (leaving.get(key)?.row === ghost) leaving.delete(key);
      if (!copy.childElementCount) copy.remove();
    };
  }
  parent.append(copy);
}

function takeOver(leaving: Rows, key: string) {
  const ghost = leaving.get(key)?.row;
  if (!ghost) return 0;
  const opacity = Number(getComputedStyle(ghost).opacity);
  ghost.style.visibility = "hidden";
  return opacity;
}

export function useFlowingList(ref: RefObject<HTMLOListElement | null>, group: string, scene = "") {
  const previous = useRef<{
    group: string;
    scene: string;
    positions: Map<string, number>;
    rows: Rows;
    list: HTMLElement;
    parent: HTMLElement;
  } | null>(null);
  const leaving = useRef<Rows>(new Map());

  useLayoutEffect(() => {
    const list = ref.current;
    const before = previous.current;
    const still = prefersReducedMotion() || document.hidden;
    const onScreen = (parent: HTMLElement, top: number) => {
      const y = parent.getBoundingClientRect().top + top;
      return y > -100 && y < innerHeight;
    };
    if (!list) {
      previous.current = null;
      if (!before || still || before.group === group) return;
      const left = [...before.rows].filter(([, { top }]) => onScreen(before.parent, top));
      fadeOutRows(before.parent, before.list, new Map(left), leaving.current);
      return;
    }
    const rows = [...list.children] as HTMLElement[];
    const positions = new Map(rows.map((row) => [row.dataset.key ?? "", row.offsetTop]));
    const parent = list.parentElement!;
    const placed: Rows = new Map(
      rows.map((row) => [row.dataset.key ?? "", { row, top: list.offsetTop + row.offsetTop }]),
    );
    previous.current = { group, scene, positions, rows: placed, list, parent };

    if (!before || still) return;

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
    if (before.group !== group) {
      if (before.list !== list) return;
      const left: Rows = new Map();
      for (const [key, old] of before.rows) {
        if (!placed.has(key) && onScreen(parent, old.top)) left.set(key, old);
      }
      if (left.size) fadeOutRows(parent, before.list, left, leaving.current);
      for (const [key, { row, top }] of placed) {
        const old = before.rows.get(key);
        const shift = old ? old.top + offsetOf(old.row) - top : 0;
        const visible = onScreen(parent, top);
        if (!old) {
          if (visible) fadeIn(row, takeOver(leaving.current, key));
        } else if (shift && (visible || onScreen(parent, old.top))) {
          if (Math.abs(shift) < innerHeight) slideFrom(row, shift);
          else fadeIn(row, 0);
        }
      }
      return;
    }

    const known = (row: HTMLElement) => before.positions.has(row.dataset.key ?? "");
    const moved = (row: HTMLElement) =>
      before.positions.get(row.dataset.key ?? "") !== row.offsetTop;
    const lastKnown = rows.map(known).lastIndexOf(true);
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
    // new rows wait until the old ones have made room for them
    let delay = rows.some((row) => known(row) && moved(row)) ? 100 : 0;
    for (const row of rows.slice(0, rows.length - added.length)) {
      if (row.getBoundingClientRect().top > innerHeight * 1.5) break;
      const previousTop = before.positions.get(row.dataset.key ?? "");
      if (previousTop === undefined) {
        sendSpark(row, delay + 250);
        row.animate(
          [
            { opacity: 0, transform: "translateY(-0.75rem)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 450, delay, easing: EASING, fill: "backwards" },
        );
        row.animate([{ transform: "scaleX(0)" }, { transform: "none" }], {
          duration: 900,
          delay,
          easing: EASING,
          fill: "backwards",
          pseudoElement: "::after",
        });
        delay += 45;
      } else if (previousTop !== row.offsetTop) {
        row.animate(
          [{ transform: `translateY(${previousTop - row.offsetTop}px)` }, { transform: "none" }],
          { duration: 600, easing: EASING },
        );
      }
    }
  });
}
