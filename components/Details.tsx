"use client";

import { translations, type Language } from "@/lib/i18n";
import { parseSearch } from "@/lib/search";
import { AddressCard } from "./AddressCard";
import { Dialog } from "./Dialog";
import { TransactionDetails } from "./TransactionDetails";
import { useDialogStack } from "./useDialogStack";

const HASH_LENGTH = 66;
const PARAMETER = "tx";

const readLink = () => parseSearch(new URLSearchParams(location.search).get(PARAMETER) ?? "").hash;

const addressOf = (opened: string | undefined) => {
  const url = new URL(location.href);
  if (opened?.length === HASH_LENGTH) url.searchParams.set(PARAMETER, opened);
  else url.searchParams.delete(PARAMETER);
  return url.href;
};

export const useDetails = () => useDialogStack("details", addressOf, readLink);

type Props = {
  details: ReturnType<typeof useDetails>;
  language: Language;
  viewing?: string;
  onClosed?: () => void;
};

export function Details({ details, language, viewing, onClosed }: Props) {
  const t = translations[language];
  const { shown, open, back } = details;
  if (!shown) return null;
  const isTransaction = shown.length === HASH_LENGTH;

  return (
    <Dialog
      title={isTransaction ? t.transaction : t.address}
      language={language}
      open={details.isOpen}
      back={back}
      link={
        isTransaction && (
          <a
            className="outside-link"
            href={`https://etherscan.io/tx/${shown}`}
            target="_blank"
            rel="noreferrer"
          >
            {t.viewOnEtherscan}
            <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
              <path d="M2 10L10 2M4 2H10V8" />
            </svg>
          </a>
        )
      }
      onClose={details.close}
      onClosed={() => {
        details.onClosed();
        onClosed?.();
      }}
    >
      {isTransaction ? (
        <TransactionDetails
          key={shown}
          hash={shown}
          language={language}
          open={open}
          viewing={viewing}
        />
      ) : (
        <AddressCard
          key={shown}
          address={shown}
          language={language}
          open={open}
          leave={details.leave}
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
