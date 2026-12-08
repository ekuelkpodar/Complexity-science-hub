import type { Rng } from "./rng";

/** "wrap": toroidal grid. "fixed": cells beyond the edge are permanently dead. */
export type Boundary = "wrap" | "fixed";

export function createGrid(width: number, height: number): Uint8Array {
  return new Uint8Array(width * height);
}

export function randomize(width: number, height: number, density: number, rng: Rng): Uint8Array {
  const grid = createGrid(width, height);
  for (let i = 0; i < grid.length; i++) grid[i] = rng() < density ? 1 : 0;
  return grid;
}

export function population(grid: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < grid.length; i++) n += grid[i]!;
  return n;
}

export function getCell(grid: Uint8Array, width: number, x: number, y: number): number {
  return grid[y * width + x] ?? 0;
}

/** Returns a copy of `grid` with cell (x, y) set to `value`. */
export function setCell(grid: Uint8Array, width: number, x: number, y: number, value: 0 | 1): Uint8Array {
  const next = grid.slice();
  const i = y * width + x;
  if (x >= 0 && x < width && i >= 0 && i < next.length) next[i] = value;
  return next;
}

/** Returns a copy of `grid` with cell (x, y) flipped. */
export function toggleCell(grid: Uint8Array, width: number, x: number, y: number): Uint8Array {
  return setCell(grid, width, x, y, getCell(grid, width, x, y) ? 0 : 1);
}

/** One synchronous generation of Conway's rule B3/S23. */
export function step(grid: Uint8Array, width: number, height: number, boundary: Boundary): Uint8Array {
  const next = new Uint8Array(grid.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          let nx = x + dx;
          let ny = y + dy;
          if (boundary === "wrap") {
            nx = (nx + width) % width;
            ny = (ny + height) % height;
          } else if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
            continue;
          }
          n += grid[ny * width + nx]!;
        }
      }
      const i = y * width + x;
      next[i] = n === 3 || (n === 2 && grid[i] === 1) ? 1 : 0;
    }
  }
  return next;
}
