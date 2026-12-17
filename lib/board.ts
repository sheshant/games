// Snakes & Ladders board: 100 squares, numbered in a zig-zag from the bottom left.
// IMPORTANT: `JUMPS` is mirrored in firestore.rules (function jumps). Change both together.

export const FINISH = 100;

export const LADDERS: Record<number, number> = {
  4: 25,
  13: 46,
  27: 54,
  33: 49,
  40: 59,
  50: 69,
  62: 81,
  74: 92,
};

export const SNAKES: Record<number, number> = {
  31: 9,
  37: 3,
  47: 16,
  52: 29,
  66: 45,
  76: 58,
  89: 53,
  95: 75,
  99: 41,
};

export const JUMPS: Record<number, number> = { ...LADDERS, ...SNAKES };

export type MoveResult = {
  /** Square reached by walking the rolled number of steps (before any snake/ladder). */
  landing: number;
  /** Final square after snakes/ladders. Equal to `from` when the roll overshoots 100. */
  to: number;
  via: "ladder" | "snake" | "overshoot" | null;
};

export function applyMove(from: number, roll: number): MoveResult {
  const landing = from + roll;
  if (landing > FINISH) return { landing: from, to: from, via: "overshoot" };
  const jump = JUMPS[landing];
  if (jump === undefined) return { landing, to: landing, via: null };
  return { landing, to: jump, via: jump > landing ? "ladder" : "snake" };
}

/** Centre of a square on the 1000×1000 board. Square 0 is the start strip below square 1. */
export function squareCenter(n: number): { x: number; y: number } {
  if (n <= 0) return { x: 50, y: 1045 };
  const i = n - 1;
  const row = Math.floor(i / 10);
  const col = row % 2 === 0 ? i % 10 : 9 - (i % 10);
  return { x: col * 100 + 50, y: (9 - row) * 100 + 50 };
}

/** A fair 1–6 roll using the browser's cryptographic random source. */
export function rollDie(): number {
  const buf = new Uint32Array(1);
  // Rejection sampling avoids modulo bias.
  const limit = Math.floor(0xffffffff / 6) * 6;
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return (buf[0] % 6) + 1;
}
