"use client";

import { useEffect, useRef } from "react";
import { translations, type Language } from "@/lib/i18n";

const CLOSE_DELAY = 200;

type Props = {
  title: string;
  language: Language;
  open: boolean;
  onClose: () => void;
  onClosed: () => void;
  back?: () => void;
  wide?: boolean;
  link?: React.ReactNode;
  children: React.ReactNode;
};

export function Dialog({
  title,
  language,
  open,
  onClose,
  onClosed,
  back,
  wide,
  link,
  children,
}: Props) {
  const t = translations[language];
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    if (open) {
      if (dialog.open) return;
      dialog.showModal();
      // the close button would get it, and an Enter meant for the search field would press it
      heading.current!.focus();
      return;
    }
    dialog.close();
    const timer = setTimeout(onClosed, CLOSE_DELAY);
    return () => clearTimeout(timer);
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog"
      data-wide={wide}
      aria-labelledby="dialog-heading"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => open && onClose()}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-body">
        <header>
          {back && (
            <button type="button" aria-label={t.back} title={t.back} onClick={back}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d="M20 12H5M11 5l-7 7 7 7" />
              </svg>
            </button>
          )}
          <h2 id="dialog-heading" ref={heading} tabIndex={-1}>
            {title}
          </h2>
          {link}
          <button type="button" aria-label={t.close} title={t.close} onClick={onClose}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M5 5l14 14M19 5L5 19" />
            </svg>
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
