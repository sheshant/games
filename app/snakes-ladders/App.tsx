"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { FINISH, applyMove, rollDie, squareCenter } from "@/lib/board";
import { firebase, signInWithGoogle, signOutUser } from "@/lib/firebase";
import {
  RoomError,
  createRoom,
  deleteRoom,
  joinRoom,
  playMove,
  watchRoom,
  type LastMove,
  type Player,
  type Room as RoomData,
} from "@/lib/rooms";
import { BoardArt } from "./Board";
import CodeInput from "./CodeInput";
import Dice, { ROLL_MS } from "./Dice";
import styles from "./sl.module.css";

export const PLAYER_COLORS = [
  { name: "Ember", fill: "#e2553f", light: "#ff9a7d" },
  { name: "Glacier", fill: "#3d8ee8", light: "#9fd0ff" },
] as const;

type View = { kind: "menu" } | { kind: "join" } | { kind: "room"; code: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function errorText(e: unknown) {
  if (e instanceof RoomError) return e.message;
  const code = (e as { code?: string }).code ?? "";
  if (code === "auth/popup-blocked") return "Your browser blocked the sign-in window. Allow pop-ups for this site and try again.";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "";
  if (code === "unavailable") return "You're offline. Check your connection and try again.";
  return "Something went wrong. Try again.";
}

function readCodeFromUrl(): View {
  const c = new URLSearchParams(window.location.search).get("code");
  return c && /^\d{6}$/.test(c) ? { kind: "room", code: c } : { kind: "menu" };
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [view, setView] = useState<View>(readCodeFromUrl);

  useEffect(() => onAuthStateChanged(firebase().auth, setUser), []);

  // Keep the room code in the address bar so a refresh (or a shared link) returns to the game.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (view.kind === "room") url.searchParams.set("code", view.code);
    else url.searchParams.delete("code");
    window.history.replaceState(null, "", url);
  }, [view]);

  return (
    <div className={styles.shell}>
      {user === undefined ? (
        <p className={styles.loading}>Loading…</p>
      ) : user === null ? (
        <SignIn />
      ) : view.kind === "room" ? (
        <Room key={view.code} user={user} code={view.code} onExit={() => setView({ kind: "menu" })} />
      ) : view.kind === "join" ? (
        <Join user={user} onJoined={(code) => setView({ kind: "room", code })} onBack={() => setView({ kind: "menu" })} />
      ) : (
        <Menu user={user} onStarted={(code) => setView({ kind: "room", code })} onJoin={() => setView({ kind: "join" })} />
      )}
    </div>
  );
}

function firstName(user: User) {
  return (user.displayName ?? "").trim().split(/\s+/)[0] || "there";
}

function Intro() {
  return (
    <header className={styles.intro}>
      <h1 className={styles.title}>Snakes &amp; Ladders</h1>
      <p className={styles.lede}>Race a friend from square 1 to 100. Ladders lift you up; snakes send you back down.</p>
    </header>
  );
}

function SignIn() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className={styles.panel}>
      <Intro />
      <button
        className={styles.google}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await signInWithGoogle();
          } catch (e) {
            setError(errorText(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z" />
          <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.8-6.1z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
        </svg>
        {busy ? "Signing in…" : "Sign in with Google"}
      </button>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <p className={styles.fine}>Only your first name and profile photo are shown to the other player.</p>
    </section>
  );
}

function Menu({ user, onStarted, onJoin }: { user: User; onStarted: (code: string) => void; onJoin: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className={styles.panel}>
      <Intro />
      <p className={styles.hello}>Hi {firstName(user)}. Start a new game and share its code, or join a friend&apos;s game.</p>
      <div className={styles.choices}>
        <button
          className={styles.choice}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              onStarted(await createRoom(user));
            } catch (e) {
              setError(errorText(e));
              setBusy(false);
            }
          }}
        >
          <strong>{busy ? "Starting…" : "Start a game"}</strong>
          <span>Get a 6-digit code to send your friend</span>
        </button>
        <button className={styles.choice} onClick={onJoin} disabled={busy}>
          <strong>Join a game</strong>
          <span>Enter the code your friend sent you</span>
        </button>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button className={styles.linkButton} onClick={() => signOutUser()}>
        Sign out
      </button>
    </section>
  );
}

function Join({ user, onJoined, onBack }: { user: User; onJoined: (code: string) => void; onBack: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const join = async (c: string) => {
    if (busy || c.length !== 6) return;
    setBusy(true);
    setError("");
    try {
      await joinRoom(user, c);
      onJoined(c);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <section className={styles.panel}>
      <h1 className={styles.title}>Join a game</h1>
      <p className={styles.hello}>Enter the 6-digit code from your friend.</p>
      <form
        className={styles.joinForm}
        onSubmit={(e) => {
          e.preventDefault();
          join(code);
        }}
      >
        <CodeInput value={code} onChange={(v) => { setCode(v); setError(""); }} onComplete={join} />
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.row}>
          <button type="submit" className={styles.primary} disabled={busy || code.length !== 6}>
            {busy ? "Joining…" : "Join game"}
          </button>
          <button type="button" className={styles.secondary} onClick={onBack}>
            Back
          </button>
        </div>
      </form>
    </section>
  );
}

function describeMove(lm: LastMove, who: string): string {
  const { landing, via } = applyMove(lm.from, lm.roll);
  if (via === "overshoot")
    return `${who} rolled ${lm.roll} but ${who === "You" ? "need" : "needs"} exactly ${FINISH - lm.from} to finish.`;
  if (lm.to === FINISH) return `${who} rolled ${lm.roll} and reached 100!`;
  if (via === "ladder") return `${who} rolled ${lm.roll} and climbed a ladder from ${landing} to ${lm.to}.`;
  if (via === "snake") return `${who} rolled ${lm.roll} and slid down a snake from ${landing} to ${lm.to}.`;
  return `${who} rolled ${lm.roll} and moved to ${lm.to}.`;
}

function Room({ user, code, onExit }: { user: User; code: string; onExit: () => void }) {
  const me = user.uid;
  const [room, setRoom] = useState<RoomData | null | undefined>(undefined);
  const [ended, setEnded] = useState("");
  const [error, setError] = useState("");
  const [disp, setDisp] = useState<Record<string, number>>({});
  const [slide, setSlide] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [diceValue, setDiceValue] = useState(1);
  const [throwKey, setThrowKey] = useState(0);
  const [message, setMessage] = useState("");
  const [winner, setWinner] = useState<Player | null>(null);
  const [copied, setCopied] = useState(false);
  /** Player whose move is animating, so the turn highlight moves on only after the token stops. */
  const [mover, setMover] = useState<string | null>(null);

  const animated = useRef<number | null>(null);
  const pending = useRef<{ moveCount: number; startedAt: number } | null>(null);
  const lastRoom = useRef<RoomData | null>(null);
  const joining = useRef(false);
  const leaving = useRef(false);

  const nameOf = useCallback(
    (uid: string, r: RoomData | null) => (uid === me ? "You" : r?.players.find((p) => p.uid === uid)?.name ?? "Your friend"),
    [me],
  );

  const finish = useCallback(
    (r: RoomData) => {
      setWinner(r.players.find((p) => p.uid === r.winnerUid) ?? null);
      // Game over: remove its data from Firebase. Both players try; the second delete is a no-op.
      setTimeout(() => deleteRoom(code), 3000);
    },
    [code],
  );

  const animate = useCallback(
    async (lm: LastMove, r: RoomData) => {
      setBusy(true);
      setMover(lm.uid);
      const quick = reducedMotion();
      const p = pending.current;
      if (lm.uid === me && p && p.moveCount === r.moveCount) {
        // Our own roll: the dice is already spinning, just wait for it to land.
        await sleep(Math.max(0, ROLL_MS - (Date.now() - p.startedAt)));
        pending.current = null;
      } else {
        setDiceValue(lm.roll);
        setThrowKey((k) => k + 1);
        await sleep(ROLL_MS);
      }
      const { landing, via } = applyMove(lm.from, lm.roll);
      if (via !== "overshoot") {
        for (let s = lm.from + 1; s <= landing; s++) {
          setDisp((d) => ({ ...d, [lm.uid]: s }));
          await sleep(quick ? 0 : 230);
        }
        if (lm.to !== landing) {
          await sleep(quick ? 0 : 250);
          setSlide(lm.uid);
          setDisp((d) => ({ ...d, [lm.uid]: lm.to }));
          await sleep(quick ? 0 : 800);
          setSlide(null);
        }
      }
      setDisp((d) => ({ ...d, [lm.uid]: lm.to }));
      setMessage(describeMove(lm, nameOf(lm.uid, r)));
      setMover(null);
      setBusy(false);
      if (r.status === "finished") finish(r);
    },
    [me, nameOf, finish],
  );

  useEffect(() => {
    return watchRoom(
      code,
      (r) => {
        const prev = lastRoom.current;
        if (!r) {
          if (leaving.current) return;
          if (prev?.status === "finished") return; // deleted after the game ended: keep the win screen
          if (!prev) setEnded("No game with that code. Check the digits and try again.");
          else if (prev.status === "waiting") setEnded("This game was cancelled.");
          else {
            const other = prev.players.find((p) => p.uid !== me);
            setEnded(`${other?.name ?? "The other player"} left the game.`);
          }
          return;
        }
        lastRoom.current = r;
        setRoom(r);

        const isMember = r.players.some((p) => p.uid === me);
        if (!isMember) {
          if (r.status === "waiting" && !joining.current) {
            joining.current = true;
            joinRoom(user, code).catch((e) => setEnded(errorText(e)));
          } else if (r.status !== "waiting") setEnded("This game already has two players.");
          return;
        }

        // Add any player that just joined at their current square.
        setDisp((d) => {
          const next = { ...d };
          for (const [uid, pos] of Object.entries(r.positions)) if (!(uid in next)) next[uid] = pos;
          return next;
        });

        if (animated.current === null) {
          // First load (or refresh): show the board as it is, no replay.
          animated.current = r.moveCount;
          setDisp(r.positions);
          if (r.lastMove) {
            setDiceValue(r.lastMove.roll);
            setMessage(describeMove(r.lastMove, nameOf(r.lastMove.uid, r)));
          }
          if (r.status === "finished") finish(r);
          return;
        }
        if (r.moveCount > animated.current) {
          const jumped = r.moveCount - animated.current > 1;
          animated.current = r.moveCount;
          if (jumped || !r.lastMove) {
            setDisp(r.positions);
            if (r.status === "finished") finish(r);
          } else animate(r.lastMove, r);
        }
      },
      (e) => setError(errorText(e)),
    );
  }, [code, me, user, animate, finish, nameOf]);

  const leave = async (confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    leaving.current = true;
    await deleteRoom(code);
    onExit();
  };

  const onRoll = async () => {
    if (!room || busy || room.status !== "playing" || room.players[room.turn]?.uid !== me) return;
    const roll = rollDie();
    pending.current = { moveCount: room.moveCount + 1, startedAt: Date.now() };
    setBusy(true);
    setError("");
    setDiceValue(roll);
    setThrowKey((k) => k + 1);
    try {
      await playMove(user, code, roll);
    } catch (e) {
      pending.current = null;
      setBusy(false);
      setError(errorText(e));
    }
  };

  if (ended)
    return (
      <section className={styles.panel}>
        <h1 className={styles.title}>Game over</h1>
        <p className={styles.hello}>{ended}</p>
        <button className={styles.primary} onClick={onExit}>
          Back to start
        </button>
      </section>
    );

  if (!room) return <p className={styles.loading}>{error || "Opening the game…"}</p>;

  if (room.status === "waiting")
    return (
      <section className={styles.panel}>
        <h1 className={styles.title}>Your game code</h1>
        <p className={styles.hello}>Send this code to your friend. The game starts as soon as they join.</p>
        <p className={styles.bigCode} aria-label={`Game code ${code.split("").join(" ")}`}>
          {code.slice(0, 3)}
          <span>{code.slice(3)}</span>
        </p>
        <div className={styles.row}>
          <button
            className={styles.primary}
            onClick={async () => {
              await navigator.clipboard.writeText(code).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "Copied" : "Copy code"}
          </button>
          <button className={styles.secondary} onClick={() => leave()}>
            Cancel game
          </button>
        </div>
        <p className={styles.waiting}>
          <span className={styles.pulse} aria-hidden /> Waiting for the other player…
        </p>
      </section>
    );

  const myTurn = room.status === "playing" && room.players[room.turn]?.uid === me;
  const current = room.players[room.turn];
  const canRoll = myTurn && !busy;
  const label = winner
    ? ""
    : busy
      ? mover && mover !== me
        ? `${room.players.find((p) => p.uid === mover)?.name ?? "They"} is rolling…`
        : "Rolling…"
      : myTurn
        ? "Your roll"
        : `Waiting for ${current?.name ?? "the other player"}…`;

  // Tokens on the same square sit side by side.
  const tokenPos = (uid: string) => {
    const pos = disp[uid] ?? 0;
    const c = squareCenter(pos);
    const shared = room.players.filter((p) => (disp[p.uid] ?? 0) === pos);
    if (shared.length < 2) return c;
    const idx = shared.findIndex((p) => p.uid === uid);
    return { x: c.x + (idx === 0 ? -18 : 18), y: c.y + 8 };
  };

  return (
    <section className={styles.game}>
      <div className={styles.boardWrap}>
        <svg viewBox="0 0 1000 1090" className={styles.board} role="img" aria-label="Game board">
          <defs>
            {PLAYER_COLORS.map((c, i) => (
              <radialGradient id={`tok${i}`} key={i} cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor={c.light} />
                <stop offset="70%" stopColor={c.fill} />
              </radialGradient>
            ))}
          </defs>
          <BoardArt />
          <rect x="0" y="1000" width="1000" height="90" className={styles.startStrip} />
          <text x="110" y="1056" className={styles.startText}>
            Start
          </text>
          {room.players.map((p) => {
            const { x, y } = tokenPos(p.uid);
            return (
              <g
                key={p.uid}
                className={`${styles.token} ${slide === p.uid ? styles.tokenSlide : ""}`}
                style={{ transform: `translate(${x}px, ${y}px)` }}
              >
                <circle r="30" fill="rgba(10,30,51,.35)" cx="3" cy="5" />
                <circle r="28" fill={`url(#tok${p.color})`} stroke="#fff" strokeWidth="4" />
                <text className={styles.tokenText} dy="9">
                  {p.name[0]?.toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <aside className={styles.side}>
        <ul className={styles.players}>
          {room.players.map((p, i) => (
            <li
              key={p.uid}
              className={
                (mover ? mover === p.uid : room.turn === i && room.status === "playing") ? styles.activePlayer : undefined
              }
            >
              <span className={styles.swatch} style={{ background: PLAYER_COLORS[p.color].fill }} />
              {p.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.photo} alt="" width={36} height={36} referrerPolicy="no-referrer" className={styles.avatar} />
              ) : null}
              <span className={styles.pname}>
                {p.name}
                {p.uid === me && <em> (you)</em>}
              </span>
              <span className={styles.square}>{(disp[p.uid] ?? 0) === 0 ? "Start" : `Square ${disp[p.uid]}`}</span>
            </li>
          ))}
        </ul>

        <Dice value={diceValue} throwKey={throwKey} canRoll={canRoll} onRoll={onRoll} label={label} />

        <p className={styles.message} aria-live="polite">
          {message || "First to square 100 wins. You need the exact roll to finish."}
        </p>
        {error && <p className={styles.error} role="alert">{error}</p>}

        <button className={styles.linkButton} onClick={() => leave("Leave this game? It will end for both players.")}>
          Leave game
        </button>
      </aside>

      {winner && (
        <div className={styles.overlay} role="dialog" aria-labelledby="win-title">
          <div className={styles.overlayCard}>
            <h2 id="win-title">{winner.uid === me ? "You won!" : `${winner.name} won`}</h2>
            <p>{winner.uid === me ? "First to 100. Nicely played." : "So close. Fancy a rematch?"}</p>
            <button className={styles.primary} onClick={onExit} autoFocus>
              Play again
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
