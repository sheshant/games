import { memo } from "react";
import { LADDERS, SNAKES, squareCenter } from "@/lib/board";
import styles from "./sl.module.css";

// Painted-cloth colours: leaf green, madder red and a dark indigo cobra.
const SNAKE_COLORS = [
  { body: "#4f8a2c", belly: "#b9dc7c" },
  { body: "#b23a2a", belly: "#f3a77f" },
  { body: "#2f3474", belly: "#8f96e0" },
];

/** A wavy path from head to tail: a sine wave along the straight line, smoothed with quadratic curves. */
function snakePath(head: number, tail: number) {
  const a = squareCenter(head);
  const b = squareCenter(tail);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const waves = Math.max(1.5, len / 230);
  const pts: [number, number][] = [];
  const N = 48;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // Wave fades in near the head and out near the tail.
    const amp = 30 * Math.sin(Math.PI * Math.min(1, t * 1.4)) * (1 - t * 0.35);
    const off = amp * Math.sin(t * waves * 2 * Math.PI);
    pts.push([a.x + dx * t + nx * off, a.y + dy * t + ny * off]);
  }
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const angle = Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]);
  return { d, head: a, angle };
}

function Ladder({ from, to }: { from: number; to: number }) {
  const a = squareCenter(from);
  const b = squareCenter(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy * 17;
  const py = ux * 17;
  // Rails start a little before the bottom square and end a little past the top one.
  const s = { x: a.x - ux * 22, y: a.y - uy * 22 };
  const e = { x: b.x + ux * 22, y: b.y + uy * 22 };
  const rungs = Math.floor((len + 44) / 38);
  return (
    <g className={styles.ladder}>
      {Array.from({ length: rungs }, (_, i) => {
        const t = (i + 0.5) / rungs;
        const cx = s.x + (e.x - s.x) * t;
        const cy = s.y + (e.y - s.y) * t;
        return <line key={i} x1={cx + px} y1={cy + py} x2={cx - px} y2={cy - py} className={styles.rung} />;
      })}
      <line x1={s.x + px} y1={s.y + py} x2={e.x + px} y2={e.y + py} className={styles.rail} />
      <line x1={s.x - px} y1={s.y - py} x2={e.x - px} y2={e.y - py} className={styles.rail} />
    </g>
  );
}

function Snake({ head, tail, index }: { head: number; tail: number; index: number }) {
  const { d, head: h, angle } = snakePath(head, tail);
  const c = SNAKE_COLORS[index % SNAKE_COLORS.length];
  const deg = (angle * 180) / Math.PI;
  return (
    <g className={styles.snake}>
      <path d={d} stroke="rgba(23,26,69,.28)" strokeWidth={26} transform="translate(4 6)" />
      <path d={d} stroke={c.body} strokeWidth={24} />
      <path d={d} stroke={c.belly} strokeWidth={8} strokeDasharray="3 13" opacity={0.85} />
      <g transform={`translate(${h.x} ${h.y}) rotate(${deg})`}>
        <path d="M -30 0 l -14 -5 m 14 5 l -14 5" stroke="#c8402f" strokeWidth={3} />
        <ellipse rx={24} ry={19} fill={c.body} />
        <circle cx={-8} cy={-9} r={5} fill="#fff" />
        <circle cx={-8} cy={9} r={5} fill="#fff" />
        <circle cx={-9.5} cy={-9} r={2.4} fill="#171a45" />
        <circle cx={-9.5} cy={9} r={2.4} fill="#171a45" />
      </g>
    </g>
  );
}

/** A lotus on square 100: in Moksha Patam, the last square is liberation. */
function Lotus({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} aria-hidden>
      {[-60, -30, 0, 30, 60].map((r) => (
        <path key={r} d="M0 0 C -11 -14 -9 -30 0 -38 C 9 -30 11 -14 0 0 Z" className={styles.lotus} transform={`rotate(${r})`} />
      ))}
      <circle r={7} className={styles.lotusInner} />
    </g>
  );
}

/** The static board: squares, numbers, ladders and snakes. Memoised because it never changes. */
export const BoardArt = memo(function BoardArt() {
  const cells = [];
  const numbers = [];
  for (let n = 1; n <= 100; n++) {
    const { x, y } = squareCenter(n);
    const dark = (Math.floor(x / 100) + Math.floor(y / 100)) % 2 === 1;
    cells.push(
      <rect key={n} x={x - 50} y={y - 50} width={100} height={100} className={dark ? styles.cellDark : styles.cellLight} />,
    );
    numbers.push(
      <text key={n} x={x - 42} y={y - 28} className={n === 100 ? styles.cellFinish : styles.cellNum}>
        {n}
      </text>,
    );
  }
  const top = squareCenter(100);
  return (
    <>
      {cells}
      <Lotus x={top.x + 8} y={top.y + 10} />
      {Object.entries(LADDERS).map(([f, t]) => (
        <Ladder key={f} from={+f} to={t} />
      ))}
      {Object.entries(SNAKES).map(([h, t], i) => (
        <Snake key={h} head={+h} tail={t} index={i} />
      ))}
      {/* Numbers last, with a parchment outline, so snakes and ladders never hide them. */}
      <g className={styles.numbers}>{numbers}</g>
    </>
  );
});

/** The top five rows of the board, used as key art on the menu screens. */
export function BoardPeek() {
  return (
    <svg viewBox="-14 -14 1028 528" className={styles.peek} aria-hidden>
      <rect x="-14" y="-14" width="1028" height="528" className={styles.frame} />
      <BoardArt />
      {/* Cover the edge of the sixth row so the crop ends cleanly. */}
      <rect x="-14" y="500" width="1028" height="28" className={styles.frame} />
    </svg>
  );
}
