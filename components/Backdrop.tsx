"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SCENE_NAMES, scenePath, type SceneName } from "@/lib/scene-names";
import type { Drawing } from "@/lib/solids";
import { useFadeOut } from "./motion";

export function Solid({ drawing: { facets, viewBox } }: { drawing: Drawing }) {
  return (
    <svg viewBox={viewBox} className="solid" aria-hidden="true">
      {facets.map(({ points, light, shine }, i) => (
        <polygon
          key={i}
          points={points}
          data-unlit={light === 0}
          style={
            {
              "--light": `${light}%`,
              "--shine": `${shine}%`,
              "--order": i / facets.length,
            } as CSSProperties
          }
        />
      ))}
    </svg>
  );
}

// fades the old value out, then says whether the new one should be animated in
function useReplaced<T>(value: T) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useFadeOut(value, ref);
  const [first] = useState(value);
  const replaced = useRef(false);
  if (shown !== first) replaced.current = true;
  return { ref, shown, replaced: replaced.current };
}

export function Backdrop({ scene, solid }: { scene: SceneName; solid: Drawing }) {
  const back = useReplaced(scene);
  const front = useReplaced(solid);

  useEffect(() => {
    for (const name of SCENE_NAMES) new Image().src = scenePath(name);
  }, []);

  return (
    <div className="backdrop" aria-hidden="true">
      <div className="scene" ref={back.ref} data-replaced={back.replaced}>
        <img key={back.shown} src={scenePath(back.shown)} alt="" />
      </div>
      <div ref={front.ref} data-replaced={front.replaced}>
        <Solid drawing={front.shown} />
      </div>
    </div>
  );
}
