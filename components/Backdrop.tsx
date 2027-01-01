"use client";

import { useEffect, type CSSProperties } from "react";
import { SCENE_NAMES, scenePath, type SceneName } from "@/lib/scene-names";
import type { Drawing } from "@/lib/solids";
import { useReplaced } from "./motion";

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

export function Backdrop({ scene, solid }: { scene: SceneName; solid?: Drawing }) {
  const back = useReplaced<SceneName, HTMLDivElement>(scene);
  const front = useReplaced<Drawing | undefined, HTMLDivElement>(solid);

  useEffect(() => {
    for (const name of SCENE_NAMES) new Image().src = scenePath(name);
  }, []);

  return (
    <div className="backdrop" aria-hidden="true">
      <div className="scene" ref={back.ref} data-replaced={back.replaced}>
        <img key={back.shown} src={scenePath(back.shown)} alt="" />
      </div>
      <div ref={front.ref} data-replaced={front.replaced}>
        {front.shown && <Solid drawing={front.shown} />}
      </div>
    </div>
  );
}
