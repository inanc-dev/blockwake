"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  id: string;
  name: string;
  icon: React.ReactNode;
  extra?: React.ReactNode;
  onOpen?: () => void;
  children: (close: () => void) => React.ReactNode;
};

export function PopoverPanel({ id, name, icon, extra, onOpen, children }: Props) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    addEventListener("pointerdown", onOutside);
    addEventListener("keydown", onKey);
    if (panel.current && getComputedStyle(panel.current).position === "absolute") {
      panel.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    return () => {
      removeEventListener("pointerdown", onOutside);
      removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="panel-wrap" ref={wrap}>
      <button
        ref={button}
        type="button"
        className="panel-toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          if (!open) onOpen?.();
          setOpen(!open);
        }}
      >
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
          {icon}
        </svg>
        <span>{name}</span>
        {extra}
      </button>

      <div className="panel-overlay" data-open={open} onClick={() => setOpen(false)} />
      <div
        id={id}
        ref={panel}
        className="panel"
        role="group"
        aria-label={name}
        data-open={open}
        inert={!open}
      >
        {children(close)}
      </div>
    </div>
  );
}
