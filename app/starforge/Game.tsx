"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  STAGES,
  WIN_TIER,
  canMove,
  move,
  newBoard,
  spawn,
  type Direction,
  type Tile,
} from "@/lib/starforge";
import styles from "./starforge.module.css";

type Status = "playing" | "won" | "over";

const KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
};

const BEST_KEY = "starforge:best";
const FOUND_KEY = "starforge:found";

function orbStyle(tier: number): React.CSSProperties {
  const s = STAGES[tier];
  return {
    "--hue": s.hue,
    "--glow": s.glow,
    "--ink": s.ink,
  } as React.CSSProperties;
}

export default function Game() {
  // This component only renders in the browser (see ClientGame), so storage is safe to read here.
  const [tiles, setTiles] = useState<Tile[]>(newBoard);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => Number(localStorage.getItem(BEST_KEY)) || 0);
  const [found, setFound] = useState(() => Number(localStorage.getItem(FOUND_KEY)) || 0);
  const [status, setStatus] = useState<Status>("playing");
  const [keepGoing, setKeepGoing] = useState(false);
  const [announce, setAnnounce] = useState("");
  const start = useRef<{ x: number; y: number } | null>(null);

  const restart = useCallback(() => {
    setTiles(newBoard());
    setScore(0);
    setStatus("playing");
    setKeepGoing(false);
    setAnnounce("New game started.");
  }, []);

  const play = useCallback(
    (dir: Direction) => {
      if (status === "over" || (status === "won" && !keepGoing)) return;
      const result = move(tiles, dir);
      if (!result.moved) return;

      const next = spawn(result.tiles);
      const top = Math.max(...next.map((t) => t.tier));
      const newScore = score + result.gained;

      setTiles(next);
      setScore(newScore);
      if (newScore > best) {
        setBest(newScore);
        localStorage.setItem(BEST_KEY, String(newScore));
      }
      if (top > found) {
        setFound(top);
        localStorage.setItem(FOUND_KEY, String(top));
        setAnnounce(`New stage discovered: ${STAGES[top].name}.`);
      }
      if (top === WIN_TIER && !keepGoing) setStatus("won");
      else if (!canMove(next)) setStatus("over");
    },
    [tiles, score, best, found, status, keepGoing],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEYS[e.key] ?? KEYS[e.key.toLowerCase()];
      if (!dir || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      play(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [play]);

  const onPointerDown = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    start.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    play(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
  };

  return (
    <div className={styles.game}>
      <header className={styles.side}>
        <h1 className={styles.title}>Starforge</h1>
        <p className={styles.lede}>
          Slide the board to fuse matching matter. Dust becomes a spark, sparks become
          embers, and eleven fusions later you hold a galaxy.
        </p>

        <dl className={styles.scores}>
          <div>
            <dt>Score</dt>
            <dd>{score.toLocaleString()}</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{best.toLocaleString()}</dd>
          </div>
        </dl>

        <button className={styles.button} onClick={restart}>
          New game
        </button>
        <p className={styles.hint}>Arrow keys or WASD on a keyboard. Swipe on a phone.</p>
      </header>

      <section className={styles.boardWrap} aria-label="Game board">
        <div
          className={styles.board}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (start.current = null)}
        >
          {Array.from({ length: 16 }, (_, i) => (
            <div key={i} className={styles.cell} aria-hidden />
          ))}
          {tiles.map((t) => (
            <div
              key={t.id}
              className={`${styles.tile} ${t.isNew ? styles.born : ""} ${t.merged ? styles.fused : ""}`}
              style={{ ...orbStyle(t.tier), "--r": t.row, "--c": t.col } as React.CSSProperties}
            >
              <span className={styles.orb}>
                <span className={styles.name}>{STAGES[t.tier].name}</span>
              </span>
            </div>
          ))}

          {(status === "over" || (status === "won" && !keepGoing)) && (
            <div className={styles.overlay} role="dialog" aria-labelledby="end-title">
              <h2 id="end-title">{status === "won" ? "You forged a galaxy" : "No moves left"}</h2>
              <p>
                {status === "won"
                  ? `Final score so far: ${score.toLocaleString()}. Keep going to push your best.`
                  : `You scored ${score.toLocaleString()}. Start a new game to try again.`}
              </p>
              <div className={styles.overlayActions}>
                {status === "won" && (
                  <button
                    className={styles.button}
                    onClick={() => {
                      setKeepGoing(true);
                      setStatus("playing");
                    }}
                  >
                    Keep playing
                  </button>
                )}
                <button
                  className={status === "won" ? styles.ghost : styles.button}
                  onClick={restart}
                  autoFocus={status === "over"}
                >
                  New game
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className={styles.chain} aria-labelledby="chain-title">
        <h2 id="chain-title" className={styles.chainTitle}>
          Fusion chain
        </h2>
        <ol className={styles.stages}>
          {STAGES.map((s, i) => {
            const known = i <= Math.max(found, 1);
            return (
              <li key={s.name} className={known ? styles.known : styles.unknown}>
                <span className={styles.dot} style={known ? orbStyle(i) : undefined} />
                <span>{known ? s.name : "Unknown"}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
