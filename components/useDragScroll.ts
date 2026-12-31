"use client";

import { useEffect, useRef, type RefObject } from "react";

const DRAG_THRESHOLD = 5;
const FRICTION = 0.92;
const MAX_SPEED = 2;

export function useDragScroll(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  const dragged = useRef(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    let start = 0;
    let last = { x: 0, time: 0 };
    let velocity = 0;
    let frame = 0;

    const glide = () => {
      element.scrollLeft -= velocity * 16;
      velocity *= FRICTION;
      if (Math.abs(velocity) > 0.02) frame = requestAnimationFrame(glide);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragged.current) {
        if (Math.abs(e.clientX - start) < DRAG_THRESHOLD) return;
        dragged.current = true;
        element.dataset.dragging = "";
        element.setPointerCapture(e.pointerId);
      }
      element.scrollLeft -= e.clientX - last.x;
      const speed = (e.clientX - last.x) / Math.max(1, e.timeStamp - last.time);
      velocity = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, speed));
      last = { x: e.clientX, time: e.timeStamp };
    };
    const onEnd = (e: PointerEvent) => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onEnd);
      removeEventListener("pointercancel", onEnd);
      delete element.dataset.dragging;
      const resting = e.timeStamp - last.time > 80;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (dragged.current && !resting && !still) frame = requestAnimationFrame(glide);
    };
    const onDown = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      dragged.current = false;
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      start = e.clientX;
      last = { x: e.clientX, time: e.timeStamp };
      velocity = 0;
      addEventListener("pointermove", onMove);
      addEventListener("pointerup", onEnd);
      addEventListener("pointercancel", onEnd);
    };
    const onClick = (e: MouseEvent) => {
      if (!dragged.current || e.detail === 0) return;
      e.preventDefault();
      e.stopPropagation();
    };

    element.addEventListener("pointerdown", onDown);
    element.addEventListener("click", onClick, true);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onEnd);
      removeEventListener("pointercancel", onEnd);
      element.removeEventListener("pointerdown", onDown);
      element.removeEventListener("click", onClick, true);
    };
  }, [ref, enabled]);
}
