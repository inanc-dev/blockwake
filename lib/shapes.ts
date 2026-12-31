type Face = [points: string, opacity: number];

export const CRYSTAL: { faces: Face[]; outline: string } = {
  faces: [
    ["0,-160 -100,0 0,-45", 0.35],
    ["0,-160 100,0 0,-45", 0.6],
    ["-100,0 0,-45 0,55", 0.5],
    ["100,0 0,-45 0,55", 0.9],
    ["-100,22 0,77 0,160", 0.35],
    ["100,22 0,77 0,160", 0.7],
  ],
  outline:
    "M0,-160 -100,0 0,55 100,0ZM0,-160V55M-100,0 0,-45 100,0M-100,22 0,77 100,22 0,160ZM0,77V160",
};

const SIDE = 34;
const HALF_WIDTH = 29.4;
const LAYOUT = [
  [0, 5, 1],
  [2, 5, 0.75],
  [4, 5, 0.4],
  [1, 3.5, 0.85],
  [3, 3.5, 0.5],
  [0, 2, 0.55],
  [1, 0.5, 0.25],
];

export const CUBES = LAYOUT.map(([column, row, opacity]) => {
  const x = column * HALF_WIDTH;
  const y = row * SIDE + 16;
  const [left, right] = [x - HALF_WIDTH, x + HALF_WIDTH];
  const [top, bottom] = [y - SIDE / 2, y + SIDE / 2];
  return {
    opacity,
    faces: [
      [`${x},${y - SIDE} ${right},${top} ${x},${y} ${left},${top}`, 0.7],
      [`${left},${top} ${x},${y} ${x},${y + SIDE} ${left},${bottom}`, 0.4],
      [`${right},${top} ${x},${y} ${x},${y + SIDE} ${right},${bottom}`, 0.18],
    ] as Face[],
    outline: `M${x},${y - SIDE} ${right},${top}V${bottom}L${x},${y + SIDE} ${left},${bottom}V${top}ZM${left},${top} ${x},${y} ${right},${top}M${x},${y}V${y + SIDE}`,
  };
});
