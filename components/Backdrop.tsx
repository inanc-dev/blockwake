import { CRYSTAL, CUBES } from "@/lib/shapes";

function Faces({ faces, outline }: typeof CRYSTAL) {
  return (
    <>
      {faces.map(([points, opacity]) => (
        <polygon key={points} points={points} fillOpacity={opacity} />
      ))}
      <path d={outline} />
    </>
  );
}

const Crystal = () => (
  <svg viewBox="-102 -162 204 324">
    <Faces {...CRYSTAL} />
  </svg>
);

const Cubes = () => (
  <svg viewBox="0 0 150 222">
    {CUBES.map((cube) => (
      <g key={cube.outline} opacity={cube.opacity}>
        <Faces {...cube} />
      </g>
    ))}
  </svg>
);

export function Backdrop({ name }: { name: "crystal" | "blocks" }) {
  const Shape = name === "crystal" ? Crystal : Cubes;
  return (
    <div className="backdrop" data-name={name} aria-hidden="true">
      <Shape />
      <Shape />
    </div>
  );
}
