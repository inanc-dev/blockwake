import { useMemo } from "react";
import { ZERO_ADDRESS } from "@/lib/labels";
import { miniature } from "@/lib/solids";

export function Stone({ address }: { address: string }) {
  const { tones, viewBox } = useMemo(() => miniature(address.toLowerCase()), [address]);
  if (address === ZERO_ADDRESS) {
    return (
      <svg className="stone hollow" viewBox="0 0 20 24" aria-hidden="true">
        <path d="M10 2L17 9L10 22L3 9ZM3 9H17" />
      </svg>
    );
  }
  return (
    <svg className="stone" viewBox={viewBox} aria-hidden="true">
      {tones.map(([tone, path]) => (
        <path key={tone} d={path} data-tone={tone} />
      ))}
    </svg>
  );
}
