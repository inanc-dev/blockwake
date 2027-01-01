import { COINS } from "./coins";

export const SCENE_NAMES = [...COINS, "vault"] as const;
export type SceneName = (typeof SCENE_NAMES)[number];

export const isSceneName = (value: string): value is SceneName =>
  SCENE_NAMES.includes(value as SceneName);

export const scenePath = (name: SceneName) => `/backdrops/${name}.svg`;
