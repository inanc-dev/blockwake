import Link from "next/link";
import type { Language } from "@/lib/i18n";
import { addressName, shorten } from "@/lib/labels";
import { addressPath } from "@/lib/paths";
import { Stone } from "./Stone";

const EXAMPLES = [
  "0x28c6c06298d514db089934071355e5743bf21d60",
  "0xa9d1e08c7793af67e9d92fe308d5697fb81d3e43",
  "0xa9ac43f5b5e38155a288d1a01d2cbc4478e14573",
  "0xbd8ef191caa1571e8ad4619ae894e07a75de0c35",
];

export function Examples({ language }: { language: Language }) {
  return (
    <ul className="examples">
      {EXAMPLES.map((address) => (
        <li key={address}>
          <Link href={addressPath(language, address)} transitionTypes={["forward"]}>
            <Stone address={address} />
            <b>{addressName(address)}</b>
            <span className="mono">{shorten(address)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
