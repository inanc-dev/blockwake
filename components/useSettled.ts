"use client";

import { useEffect, useState, type RefObject } from "react";

const SETTLE_TIME = 1_500;

// keeps the old value while the mouse moves or a finger taps, so that nothing shifts under a click
export function useSettled<T>(value: T, ref: RefObject<HTMLElement | null>) {
  const [moving, setMoving] = useState(false);
  const [held, setHeld] = useState(value);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout>;
    const settle = () => {
      clearTimeout(timer);
      setMoving(false);
    };
    const hold = (e: PointerEvent) => {
      if (e.type === "pointermove" && e.pointerType !== "mouse") return;
      clearTimeout(timer);
      timer = setTimeout(settle, SETTLE_TIME);
      setMoving(true);
    };
    const leave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") settle();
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

  if (!moving && held !== value) setHeld(value);
  return moving ? held : value;
}
