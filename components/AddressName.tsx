import { findLabel, shorten } from "@/lib/labels";

export function AddressName({ address }: { address: string }) {
  const label = findLabel(address);
  return label ? <span className="label">{label}</span> : shorten(address);
}
