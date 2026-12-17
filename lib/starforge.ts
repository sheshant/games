export const SIZE = 4;

export const STAGES = [
  { name: "Dust", hue: "#8d8a86", glow: "#b9b4ad", ink: "#1b1a19" },
  { name: "Spark", hue: "#9c5a3c", glow: "#d48a5f", ink: "#fff4e8" },
  { name: "Ember", hue: "#a8322a", glow: "#e2553f", ink: "#fff1ea" },
  { name: "Flame", hue: "#d4601f", glow: "#ff8a3d", ink: "#fff6ea" },
  { name: "Blaze", hue: "#e89a22", glow: "#ffc248", ink: "#2a1a05" },
  { name: "Comet", hue: "#e9d27a", glow: "#fff1a8", ink: "#2b2510" },
  { name: "Moon", hue: "#d9d6cc", glow: "#ffffff", ink: "#22252b" },
  { name: "Planet", hue: "#3f9c94", glow: "#6fd8c9", ink: "#f2fffc" },
  { name: "Star", hue: "#f4f1e6", glow: "#ffffff", ink: "#12304f" },
  { name: "Giant", hue: "#8fb6ff", glow: "#c7dcff", ink: "#0d1f3d" },
  { name: "Nova", hue: "#7b5cf0", glow: "#b49bff", ink: "#ffffff" },
  { name: "Galaxy", hue: "#d9a93f", glow: "#ffe08a", ink: "#1a1204" },
] as const;

export const WIN_TIER = STAGES.length - 1;

export type Tile = {
  id: number;
  tier: number;
  row: number;
  col: number;
  isNew?: boolean;
  merged?: boolean;
};

export type Direction = "up" | "down" | "left" | "right";

let nextId = 1;
const newId = () => nextId++;

export const points = (tier: number) => 2 ** (tier + 1);

function emptyCells(tiles: Tile[]) {
  const taken = new Set(tiles.map((t) => t.row * SIZE + t.col));
  const cells: [number, number][] = [];
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) if (!taken.has(r * SIZE + c)) cells.push([r, c]);
  return cells;
}

export function spawn(tiles: Tile[], rand = Math.random): Tile[] {
  const cells = emptyCells(tiles);
  if (!cells.length) return tiles;
  const [row, col] = cells[Math.floor(rand() * cells.length)];
  return [...tiles, { id: newId(), tier: rand() < 0.9 ? 0 : 1, row, col, isNew: true }];
}

export function newBoard(): Tile[] {
  return spawn(spawn([]));
}

/**
 * Slides every tile in `dir`. Equal neighbours fuse once per move into the next stage.
 * Returns the new tiles (not yet including the spawned tile), points gained, and whether anything moved.
 */
export function move(tiles: Tile[], dir: Direction) {
  const vertical = dir === "up" || dir === "down";
  const reverse = dir === "down" || dir === "right";
  let gained = 0;
  let moved = false;
  const out: Tile[] = [];

  for (let line = 0; line < SIZE; line++) {
    const inLine = tiles
      .filter((t) => (vertical ? t.col : t.row) === line)
      .sort((a, b) => {
        const pa = vertical ? a.row : a.col;
        const pb = vertical ? b.row : b.col;
        return reverse ? pb - pa : pa - pb;
      });

    let slot = 0;
    for (let i = 0; i < inLine.length; i++) {
      const cur = inLine[i];
      const nxt = inLine[i + 1];
      const pos = reverse ? SIZE - 1 - slot : slot;
      const place = (t: Tile, extra: Partial<Tile> = {}): Tile => ({
        ...t,
        row: vertical ? pos : t.row,
        col: vertical ? t.col : pos,
        isNew: false,
        merged: false,
        ...extra,
      });

      if (nxt && nxt.tier === cur.tier && cur.tier < WIN_TIER) {
        const tier = cur.tier + 1;
        out.push(place(cur, { id: newId(), tier, merged: true }));
        gained += points(tier);
        moved = true;
        i++;
      } else {
        const placed = place(cur, { id: cur.id });
        if (placed.row !== cur.row || placed.col !== cur.col) moved = true;
        out.push(placed);
      }
      slot++;
    }
  }
  return { tiles: out, gained, moved };
}

export function canMove(tiles: Tile[]) {
  if (tiles.length < SIZE * SIZE) return true;
  const grid: number[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill(-1));
  tiles.forEach((t) => (grid[t.row][t.col] = t.tier));
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) {
      if (c + 1 < SIZE && grid[r][c] === grid[r][c + 1]) return true;
      if (r + 1 < SIZE && grid[r][c] === grid[r + 1][c]) return true;
    }
  return false;
}
