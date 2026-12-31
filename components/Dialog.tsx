"use client";

import { useEffect, useRef } from "react";
import { translations, type Language } from "@/lib/i18n";

const CLOSE_DELAY = 200;

type Props = {
  title: string;
  language: Language;
  onClosed: () => void;
  back?: () => void;
  wide?: boolean;
  children: React.ReactNode;
};

export function Dialog({ title, language, onClosed, back, wide, children }: Props) {
  const t = translations[language];
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const close = () => {
    ref.current?.close();
    setTimeout(onClosed, CLOSE_DELAY);
  };

  return (
    <dialog
      ref={ref}
      className="dialog"
      data-wide={wide}
      aria-labelledby="dialog-heading"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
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
          <h2 id="dialog-heading">{title}</h2>
          <button type="button" aria-label={t.close} title={t.close} onClick={close}>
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
