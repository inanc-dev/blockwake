export type Vector = [x: number, y: number, z: number];
export type Surface = Vector[];
type Move = (point: Vector) => Vector;
export type Facet = { points: string; light: number; shine: number };
export type Drawing = { facets: Facet[]; viewBox: string };

export const TURN = 2 * Math.PI;

export const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (v: Vector, n: number): Vector => [v[0] * n, v[1] * n, v[2] * n];
export const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const unit = (v: Vector) => scale(v, 1 / Math.hypot(...v));

export const rotate =
  (pitch: number, yaw: number, roll: number): Move =>
  ([x, y, z]) => {
    [x, z] = [x * Math.cos(yaw) + z * Math.sin(yaw), z * Math.cos(yaw) - x * Math.sin(yaw)];
    [y, z] = [y * Math.cos(pitch) - z * Math.sin(pitch), z * Math.cos(pitch) + y * Math.sin(pitch)];
    [x, y] = [x * Math.cos(roll) - y * Math.sin(roll), y * Math.cos(roll) + x * Math.sin(roll)];
    return [x, y, z];
  };

export const shift =
  (dx: number, dy: number, dz = 0): Move =>
  ([x, y, z]) => [x + dx, y + dy, z + dz];

export const move = (surfaces: Surface[], ...moves: Move[]) =>
  surfaces.map((surface) => surface.map((point) => moves.reduce((p, f) => f(p), point)));

export function normal([a, b, c]: Surface): Vector {
  const [u, v] = [minus(b, a), minus(c, a)];
  return unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
}

export const center = (surface: Surface): Vector =>
  scale(
    surface.reduce<Vector>((sum, p) => [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]], [0, 0, 0]),
    1 / surface.length,
  );

const evenAngles = (sides: number) =>
  Array.from({ length: sides }, (_, i) => ((i + 0.5) / sides) * TURN);

type Ring = [radius: number, height: number];

const corner = (angle: number, [radius, height]: Ring): Vector => [
  radius * Math.sin(angle),
  height,
  radius * Math.cos(angle),
];

export const cap = (sides: number, ring: Ring): Surface =>
  evenAngles(sides).map((angle) => corner(angle, ring));

// surfaces that lead from one radius and height to the next, all the way around
function bands(angles: number[], ...rings: Ring[]): Surface[] {
  return rings.slice(1).flatMap((to, n) =>
    angles.map((angle, i) => {
      const next = angles[(i + 1) % angles.length];
      const surface = [corner(angle, rings[n]), corner(next, rings[n])];
      if (to[0] > 0) surface.push(corner(next, to));
      return rings[n][0] > 0
        ? [...surface, corner(angle, to)]
        : surface.slice(1).concat([corner(angle, to)]);
    }),
  );
}

export const prism = (sides: number, ...rings: Ring[]) => bands(evenAngles(sides), ...rings);

export function link(segments: number, sides: number, radius: number, thickness: number) {
  const point = (i: number, j: number): Vector => {
    const [around, across] = [(i / segments) * TURN, ((j + 0.5) / sides) * TURN];
    const distance = radius + thickness * Math.cos(across);
    return [distance * Math.cos(around), distance * Math.sin(around), thickness * Math.sin(across)];
  };
  return Array.from({ length: segments * sides }, (_, n): Surface => {
    const [i, j] = [Math.floor(n / sides), n % sides];
    return [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
  });
}

const LIGHT = unit([0.82, 0.3, 0.48]);
const HALFWAY = unit([LIGHT[0], LIGHT[1], LIGHT[2] + 1]);
const AMBIENT = 0.16;
const HEIGHT = 332;
const PADDING = 2;

const percent = (n: number) => Math.round(100 * Math.min(1, Math.max(0, n)));

const facesUs = (surface: Surface) => normal(surface)[2] > 0.001;

type Layer = { surfaces: Surface[]; unlit?: boolean };

// seen straight along the z axis, later surfaces cover earlier ones
function draw(...layers: Layer[]): Drawing {
  const visible = layers.flatMap(({ surfaces, unlit = false }) =>
    surfaces.filter(facesUs).map((surface) => ({ surface, unlit })),
  );
  const all = visible.flatMap(({ surface }) => surface);
  const [left, right] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  const [low, high] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  return {
    facets: visible.map(({ surface, unlit }) => {
      const n = normal(surface);
      const [x, y] = center(surface);
      // surfaces further from the light get darker, which rounds off the whole solid
      const nearness = (x - left) / (right - left) + (y - low) / (high - low) - 1;
      const diffuse = AMBIENT + 0.82 * Math.max(0, dot(n, LIGHT)) + 0.14 * nearness;
      const gloss = 0.75 * Math.max(0, dot(n, HALFWAY)) ** 22 + 0.06 * nearness;
      return {
        points: surface.map((p) => `${p[0].toFixed(1)},${(-p[1]).toFixed(1)}`).join(" "),
        light: unlit ? 0 : Math.max(9, percent(diffuse)),
        shine: unlit ? 0 : percent(gloss),
      };
    }),
    viewBox: [left - PADDING, -(high + low + HEIGHT) / 2, right - left + 2 * PADDING, HEIGHT]
      .map((n) => n.toFixed(1))
      .join(" "),
  };
}

const byDepth = (surfaces: Surface[]) => [...surfaces].sort((a, b) => center(a)[2] - center(b)[2]);

// a square with its corners cut off
const CUT = 0.09;
const SQUARE = [0, 1, 2, 3].flatMap((i) => [(i / 4) * TURN - CUT, (i / 4) * TURN + CUT]);

function crystal(): Drawing {
  const view = rotate(-0.46, 0.13, 0);
  const upper = bands(SQUARE, [0, -62], [102, 0], [58, 84], [0, 178]);
  const lower = bands(SQUARE, [0, -184], [60, -104], [102, -30]);
  // an unlit copy of the upper half leaves a dark gap between the two
  return draw(
    { surfaces: move(lower, view) },
    { surfaces: move(upper, view, shift(0, -22)), unlit: true },
    { surfaces: move(upper, view) },
  );
}

function coin(radius: number, height: number, covered: boolean): Surface[] {
  const edge = radius * 0.07;
  const [rim, field, seal] = [0.93, 0.74, 0.46].map((part) => part * radius);
  const floor = height - edge;
  const body = prism(8, [radius, 0], [radius, floor], [rim, height]);
  if (covered) return [...body, cap(8, [rim, height])];
  return [
    ...body,
    ...prism(8, [field, floor], [seal, floor + edge * 0.7]),
    cap(8, [seal, floor + edge * 0.7]),
    ...prism(8, [field, height], [field, floor]),
    ...prism(8, [rim, height], [field, height]),
  ];
}

const STACK = [
  [0, 0, 0],
  [4, -2, 0.16],
  [-5, 2, -0.1],
  [3, 3, 0.24],
  [-2, -2, 0.05],
  [5, 1, -0.2],
  [-1, 2, 0.1],
];
const COIN_HEIGHT = 32;

const stack = () =>
  draw({
    surfaces: move(
      STACK.flatMap(([x, z, turn], i) =>
        move(
          coin(88, COIN_HEIGHT - 3, i < STACK.length - 1),
          rotate(0, turn, 0),
          shift(x, i * COIN_HEIGHT, z),
        ),
      ),
      rotate(0.5, 0.15, 0),
    ),
  });

function rings(): Drawing {
  const half = (yaw: number, y: number) =>
    move(link(12, 4, 82, 21), rotate(0, 0, TURN / 24), rotate(0, yaw, 0), shift(0, y));
  const tilt = rotate(0.14, 0, -0.26);
  return draw({ surfaces: byDepth(move([...half(0.72, 50), ...half(-0.8, -50)], tilt)) });
}

function ingot(): Drawing {
  const [radius, height] = [126, 72];
  const edge = radius * 0.16;
  const [rim, field, block, table] = [0.86, 0.72, 0.62, 0.34].map((part) => part * radius);
  const [floor, top] = [height - edge, height + edge * 0.6];
  return draw({
    surfaces: move(
      [
        ...prism(6, [radius, 0], [radius, floor]),
        ...prism(6, [field, height], [field, floor], [block, floor], [table, top]),
        cap(6, [table, top]),
        ...prism(6, [radius, floor], [rim, height], [field, height]),
      ],
      rotate(0.98, 0.28, -0.2),
    ),
  });
}

export function box(width: number, height: number, length: number, bevel: number): Surface[] {
  const [x, y, z, b] = [width / 2, height / 2, length / 2, bevel];
  const face = (turn: Move, w: number, h: number, l: number): Surface[] => {
    const [outer, inner] = [
      [w, h, l - b],
      [w - b, h - b, l],
    ].map(([p, q, at]): Surface => [
      [-p, -q, at],
      [p, -q, at],
      [p, q, at],
      [-p, q, at],
    ]);
    const edges = outer.map((point, i): Surface => {
      const next = (i + 1) % 4;
      return [point, outer[next], inner[next], inner[i]];
    });
    return move(b ? [...edges, inner] : [inner], turn);
  };
  return [
    ...face(rotate(0, 0, 0), x, y, z),
    ...face(rotate(0, TURN / 4, 0), z, y, x),
    ...face(rotate(0, -TURN / 4, 0), z, y, x),
    ...face(rotate(-TURN / 4, 0, 0), x, z, y),
    ...face(rotate(TURN / 4, 0, 0), x, z, y),
  ];
}

const cut = (lower: Vector[], upper: Vector[]): Surface[] =>
  lower.flatMap((point, i): Surface[] => {
    const next = (i + 1) % lower.length;
    return [
      [point, lower[next], upper[i]],
      [lower[next], upper[next], upper[i]],
    ];
  });

// every address has its own stone, and the same address always gets the same one
export function stone(address: string): Drawing {
  const digits = [...address.slice(2)].map((digit) => parseInt(digit, 16) / 15);
  let used = 0;
  const pick = (from: number, to: number) => from + (to - from) * digits[used++ % digits.length];

  const sides = 5 + Math.round(pick(0, 4));
  const [crown, depth, girdle] = [pick(50, 105), pick(95, 165), pick(84, 108)];
  const [table, waist] = [pick(0.34, 0.6), pick(0.5, 0.72)];
  const ring = (radius: number, height: number, offset: number) =>
    Array.from({ length: sides }, (_, i): Vector => {
      const angle = ((i + offset) / sides) * TURN;
      const reach = radius * pick(0.88, 1.1);
      return [reach * Math.sin(angle), height + pick(-6, 6), reach * Math.cos(angle)];
    });
  const levels = [
    ring(girdle * waist, -depth * 0.5, 0),
    ring(girdle, -8, 0.5),
    ring(girdle * 0.97, 14, 1),
    ring(girdle * table, crown, 1.5),
  ];
  const [bottom, top] = [levels[0], levels[3]];
  const tip: Vector = [0, -depth, 0];
  const surfaces = [
    ...bottom.map((point, i): Surface => [tip, bottom[(i + 1) % sides], point]),
    ...cut(levels[0], levels[1]),
    ...cut(levels[1], levels[2]),
    ...cut(levels[2], levels[3]),
    ...top.map((point, i): Surface => [point, top[(i + 1) % sides], [0, crown + 5, 0]]),
  ];
  const view = rotate(pick(0.28, 0.5), pick(0, TURN), pick(-0.32, 0.32));
  const turned = move(surfaces, view);
  const [xs, ys] = [0, 1].map((axis) => turned.flat().map((point) => point[axis]));
  const size = Math.min(
    205 / (Math.max(...xs) - Math.min(...xs)),
    300 / (Math.max(...ys) - Math.min(...ys)),
  );
  return draw({ surfaces: byDepth(move(turned, (point) => scale(point, size))) });
}

const TONES = 6;

// the same stone in a few flat colors, light enough to draw dozens of them
export function miniature(address: string) {
  const { facets, viewBox } = stone(address);
  const tones = new Map<number, string>();
  for (const { points, light, shine } of facets) {
    const tone = Math.min(TONES - 1, Math.floor((light + shine) / 20));
    tones.set(tone, `${tones.get(tone) ?? ""}M${points}Z`);
  }
  return { tones: [...tones], viewBox };
}

export const SOLIDS = {
  eth: crystal(),
  usdt: stack(),
  usdc: rings(),
  wbtc: ingot(),
};
