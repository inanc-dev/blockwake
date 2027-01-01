import { translations, type Language } from "@/lib/i18n";
import { ZERO_ADDRESS } from "@/lib/labels";
import { AddressName } from "./AddressName";

type Open = (address: string) => void;
type Props = { from: string | null; to: string | null; language: Language; open?: Open };

export function Flow({ from, to, language, open }: Props) {
  return (
    <div className="flow">
      <Party address={from} side="from" language={language} open={open} />
      <span className="wire" aria-hidden="true" />
      <Party address={to} side="to" language={language} open={open} />
    </div>
  );
}

type PartyProps = { address: string | null; side: "from" | "to"; language: Language; open?: Open };

function Party({ address, side, language, open }: PartyProps) {
  const t = translations[language];
  if (!address) return <span className="new-contract">{t.newContract}</span>;
  const name = <AddressName address={address} side={side} language={language} />;
  if (!open) return <span className="address">{name}</span>;
  const note = address === ZERO_ADDRESS ? t.zeroAddress[side].note : t.openThisAddress;
  return (
    <button
      type="button"
      className="address"
      title={`${t.direction[side]}: ${address}\n${note}`}
      aria-label={`${t.direction[side]} ${address}. ${note}`}
      onClick={() => open(address)}
    >
      {name}
    </button>
  );
}
