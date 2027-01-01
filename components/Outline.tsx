import type { Drawing } from "@/lib/solids";

export function Outline({ drawing: { facets, viewBox } }: { drawing: Drawing }) {
  const lit = facets.filter(({ light }) => light > 0);
  return (
    <svg viewBox={viewBox} className="outline" aria-hidden="true">
      <path pathLength={1} d={lit.map(({ points }) => `M${points}Z`).join("")} />
    </svg>
  );
}
