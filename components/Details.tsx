"use client";

import { useState } from "react";
import { translations, type Language } from "@/lib/i18n";
import { AddressCard } from "./AddressCard";
import { Dialog } from "./Dialog";
import { TransactionDetails } from "./TransactionDetails";

const HASH_LENGTH = 66;

export function useDetails() {
  const [stack, setStack] = useState<string[]>([]);
  return {
    opened: stack.at(-1),
    open: (value: string) => setStack((s) => [...s, value]),
    close: () => setStack([]),
    back: stack.length > 1 ? () => setStack((s) => s.slice(0, -1)) : undefined,
  };
}

type Props = {
  details: ReturnType<typeof useDetails>;
  language: Language;
  viewing?: string;
  onClosed?: () => void;
};

export function Details({ details, language, viewing, onClosed }: Props) {
  const t = translations[language];
  const { opened, open, back } = details;
  if (!opened) return null;
  const isTransaction = opened.length === HASH_LENGTH;

  return (
    <Dialog
      title={isTransaction ? t.transaction : t.address}
      language={language}
      back={back}
      onClosed={() => {
        details.close();
        onClosed?.();
      }}
    >
      {isTransaction ? (
        <TransactionDetails
          key={opened}
          hash={opened}
          language={language}
          open={open}
          viewing={viewing}
        />
      ) : (
        <AddressCard
          key={opened}
          address={opened}
          language={language}
          open={open}
          close={details.close}
        />
      )}
    </Dialog>
  );
}

export function RowButton({ open, language }: { open: () => void; language: Language }) {
  return (
    <button
      type="button"
      className="row-open"
      aria-label={translations[language].openTransaction}
      onClick={open}
    />
  );
}
