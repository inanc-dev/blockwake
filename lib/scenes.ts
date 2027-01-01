import type { SceneName } from "./scene-names";
import {
  box,
  cap,
  center,
  dot,
  link,
  minus,
  move,
  normal,
  prism,
  rotate,
  shift,
  TURN,
  unit,
  type Surface,
  type Vector,
} from "./solids";

const [WIDTH, HEIGHT] = [1600, 400];
const FOCUS = 1000;
const DARKEST = 2;
const BRIGHTEST = 64;
const GROUND = [0x17, 0x15, 0x1e];
const VIOLET = [0x7c, 0x5c, 0xe0];
const SPARKLE = [0xac, 0x93, 0xff];
const ACCENT = "#b8a2ff";

type Lamp = { at: Vector; power: number; reach: number };

// the solid in front shines from the right, a weaker light keeps the left side visible
const LAMPS: Lamp[] = [
  { at: [540, 250, 40], power: 1.15, reach: 330 },
  { at: [-700, 320, 60], power: 0.72, reach: 400 },
];

// the same random numbers on the server and in the browser
function noise(a: number, b: number) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const smooth = (from: number, to: number, n: number) => {
  const t = Math.min(1, Math.max(0, (n - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// tall at the sides and low behind the text
const rise = (x: number) => smooth(140, 640, Math.abs(x));

function light(surface: Surface, lamps: Lamp[]) {
  const [at, n] = [center(surface), normal(surface)];
  const camera = unit(minus([0, 0, FOCUS], at));
  let [diffuse, gloss] = [0, 0];
  for (const lamp of lamps) {
    const path = minus(lamp.at, at);
    const power = lamp.power / (1 + (Math.hypot(...path) / lamp.reach) ** 2);
    const ray = unit(path);
    const halfway = unit([ray[0] + camera[0], ray[1] + camera[1], ray[2] + camera[2]]);
    diffuse += power * (0.12 + Math.max(0, dot(n, ray)));
    gloss += power * Math.max(0, dot(n, halfway)) ** 34;
  }
  return { diffuse, gloss };
}

type Point = [x: number, y: number];
type Seen = { outline: Point[]; depth: number; light: number; gloss: number };

// keeps what is not fully covered by something closer
function uncovered(facets: Seen[]) {
  const [columns, rows] = [WIDTH / 2, HEIGHT / 2];
  const covered = new Uint8Array(columns * rows);
  return facets
    .toSorted((p, q) => q.depth - p.depth)
    .filter(({ outline }) => {
      const at = outline.map(([x, y]): Point => [(x + WIDTH / 2) / 2, (HEIGHT / 2 - y) / 2]);
      const [xs, ys] = [at.map((p) => p[0]), at.map((p) => p[1])];
      let shows = false;
      for (
        let y = Math.max(0, Math.floor(Math.min(...ys)));
        y < Math.min(rows, Math.max(...ys));
        y++
      ) {
        for (
          let x = Math.max(0, Math.floor(Math.min(...xs)));
          x < Math.min(columns, Math.max(...xs));
          x++
        ) {
          if (covered[y * columns + x]) continue;
          const inside = at.every(([px, py], i) => {
            const [qx, qy] = at[(i + 1) % at.length];
            return (qx - px) * (y + 0.5 - py) - (qy - py) * (x + 0.5 - px) <= 0;
          });
          if (!inside) continue;
          covered[y * columns + x] = 1;
          shows = true;
        }
      }
      return shows;
    })
    .reverse();
}

const mix = (from: number, to: number, percent: number) => from + ((to - from) * percent) / 100;

const color = (light: number, gloss = 0) =>
  `#${GROUND.map((dark, i) =>
    Math.round(mix(mix(dark, VIOLET[i], light), SPARKLE[i], gloss))
      .toString(16)
      .padStart(2, "0"),
  ).join("")}`;

function photograph(objects: Surface[][], pitch: number, drop: number, lamps = LAMPS) {
  const turn = rotate(pitch, 0, 0);
  const facets = objects.flat().map((surface): Seen => {
    const seen = surface.map((point): Vector => {
      const [x, y, z] = turn(point);
      const zoom = FOCUS / (FOCUS - z);
      return [x * zoom, y * zoom - drop, z];
    });
    const [x, , z] = center(seen);
    // almost black behind the text
    const visible = (0.05 + 0.95 * smooth(200, 520, Math.abs(x))) * smooth(-1350, -150, z);
    const { diffuse, gloss } = light(surface, lamps);
    const raw = 100 * diffuse * visible;
    return {
      outline: seen.map(([x, y]) => [x, y]),
      depth: z,
      light: Math.round(BRIGHTEST * (1 - Math.exp(-raw / BRIGHTEST))),
      gloss: Math.round(Math.min(50, 70 * gloss * visible)),
    };
  });
  const visible = uncovered(
    facets.filter(
      ({ outline }) =>
        normal(outline.map(([x, y]) => [x, y, 0]))[2] > 0 &&
        outline.some(([x, y]) => Math.abs(x) < WIDTH / 2 && Math.abs(y) < HEIGHT / 2),
    ),
  ).filter((facet) => facet.light >= DARKEST);

  const polygons = visible.map(({ outline, light, gloss }) => {
    const points = outline.map(([x, y]) => `${Math.round(x)},${Math.round(-y)}`).join(" ");
    return `<polygon points="${points}" fill="${color(light, gloss)}" stroke-opacity="${((light + gloss) / 105).toFixed(2)}"/>`;
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="${-WIDTH / 2} ${-HEIGHT / 2} ${WIDTH} ${HEIGHT}">`,
    `<radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="${LAMPS[0].at[0]}" cy="-20" r="520">`,
    `<stop stop-color="${color(100)}" stop-opacity=".2"/><stop offset="1" stop-color="${color(100)}" stop-opacity="0"/></radialGradient>`,
    `<rect x="${-WIDTH / 2}" y="${-HEIGHT / 2}" width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)"/>`,
    `<g stroke="${ACCENT}" stroke-linejoin="round">`,
    ...polygons,
    "</g></svg>",
  ].join("");
}

function field(
  columns: number,
  rows: number,
  gap: number,
  plant: (x: number, z: number, i: number, j: number) => Surface[],
) {
  return Array.from({ length: columns * rows }, (_, n) => {
    const [i, j] = [n % columns, Math.floor(n / columns)];
    const x = (i - (columns - 1) / 2 + (j % 2) / 2) * gap;
    return plant(x, 140 - j * gap * 0.866, i, j);
  });
}

const crystals = () =>
  photograph(
    field(17, 7, 124, (x, z, i, j) => {
      const size = 0.35 + 0.65 * noise(i, j);
      const height = (50 + 250 * rise(x)) * size;
      const radius = 16 + 26 * size;
      return move(
        prism(6, [radius, -60], [radius * 1.15, height * 0.68], [0, height]),
        rotate(0, noise(j, i) * TURN, 0),
        rotate((noise(i + 9, j) - 0.5) * 0.5, 0, -Math.sign(x) * (0.1 + 0.3 * noise(i, j + 5))),
        shift(x + (noise(i, j + 2) - 0.5) * 50, 0, z),
      );
    }),
    0.3,
    130,
  );

const coins = () =>
  photograph(
    field(15, 6, 138, (x, z, i, j) => {
      const count = 1 + Math.round((1 + 8 * rise(x)) * (0.25 + 0.75 * noise(i, j)));
      return Array.from({ length: count }, (_, n) =>
        move(
          [...prism(8, [46, 0], [46, 19]), cap(8, [46, 19])],
          rotate(0, noise(i + n, j) * 0.5, 0),
          shift(x + (noise(n, i) - 0.5) * 8, n * 21, z + (noise(j, n) - 0.5) * 8),
        ),
      ).flat();
    }),
    0.34,
    110,
  );

const columns = () =>
  photograph(
    field(19, 8, 106, (x, z, i, j) => {
      const height = 20 + 210 * rise(x) * noise(i, j) ** 1.4 + 26 * noise(j, i);
      return move(
        [...prism(6, [58, -40], [58, height - 7], [51, height]), cap(6, [51, height])],
        shift(x, 0, z),
      );
    }),
    0.5,
    70,
  );

const chains = () =>
  photograph(
    [
      { y: 40, z: -160, tilt: 0.2, size: 1 },
      { y: -10, z: -420, tilt: -0.24, size: 1 },
      { y: 170, z: -640, tilt: 0.05, size: 1 },
    ].flatMap(({ y, z, tilt, size }, row) =>
      Array.from({ length: 21 }, (_, i) =>
        move(
          link(10, 4, 62 * size, 15 * size),
          rotate((i % 2 ? 1 : -1) * 0.78 + row * 0.3, 0, 0),
          shift((i - 10) * 92 * size, 12 * Math.sin(i * 0.8 + row), 0),
          rotate(0, 0, tilt),
          shift(0, y, z),
        ),
      ),
    ),
    0,
    0,
  );

const CORRIDOR: Lamp[] = [
  { at: [170, 90, 130], power: 0.95, reach: 430 },
  { at: [-210, 160, 260], power: 0.6, reach: 430 },
];

// two walls of deposit boxes that disappear into the dark
const vault = () => {
  const [height, length] = [112, 168];
  return photograph(
    [-1, 1].flatMap((side) =>
      Array.from({ length: 13 * 7 }, (_, n) => {
        const [i, j] = [n % 13, Math.floor(n / 13)];
        const chance = noise(i * 3 + side, j * 5 + side);
        const reach = chance > 0.9 ? 130 : 46 * noise(j + side, i);
        const front = box(300, height - 8, length - 8, 9);
        const handle = box(16, 9, 52, 3);
        return move(
          [...front, ...move(handle, shift(-side * 156, 0, 0))],
          shift(side * (600 - reach), (j - 3) * height + 20, 430 - i * length),
        );
      }),
    ),
    0,
    0,
    CORRIDOR,
  );
};

const SCENES: Record<SceneName, () => string> = {
  eth: crystals,
  usdt: coins,
  usdc: chains,
  wbtc: columns,
  vault,
};

export const drawScene = (name: SceneName) => SCENES[name]();
