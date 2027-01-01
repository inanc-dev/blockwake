"use client";

import { useEffect, useState, type RefObject } from "react";

const TAP_TIME = 1_500;

// keeps the old items while the mouse is over the list, so that nothing shifts under a click
export function useSettled<T>(items: T[], ref: RefObject<HTMLElement | null>) {
  const [holding, setHolding] = useState(false);
  const [held, setHeld] = useState(items);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout>;
    const release = () => setHolding(false);
    const hold = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.type !== "pointerdown") return;
      clearTimeout(timer);
      if (e.pointerType !== "mouse") timer = setTimeout(release, TAP_TIME);
      setHolding(true);
    };
    const leave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") release();
    };
    element.addEventListener("pointermove", hold);
    element.addEventListener("pointerdown", hold);
    element.addEventListener("pointerleave", leave);
    return () => {
      clearTimeout(timer);
      element.removeEventListener("pointermove", hold);
      element.removeEventListener("pointerdown", hold);
      element.removeEventListener("pointerleave", leave);
    };
  }, [ref]);

  const waiting = holding && held.length > 0;
  if (!waiting && held !== items) setHeld(items);
  return waiting ? held : items;
}
