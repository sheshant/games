"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { FINISH, applyMove, rollDie, squareCenter } from "@/lib/board";
import { Share } from "@capacitor/share";
import { firebase, isNativeApp, signInWithGoogle, signOutUser } from "@/lib/firebase";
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
import { BoardArt, BoardPeek } from "./Board";
import CodeInput from "./CodeInput";
import Dice, { ROLL_MS } from "./Dice";
import styles from "./sl.module.css";

export const PLAYER_COLORS = [
  { name: "Kumkum", fill: "#df3462", light: "#ff8fab" },
  { name: "Neel", fill: "#2f7be8", light: "#9cc3ff" },
] as const;

/** Public address of the game, used in invite links from both the website and the apps. */
const SITE_URL = "https://sheshant.github.io/games/snakes-ladders";

type View = { kind: "menu" } | { kind: "join" } | { kind: "room"; code: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function errorText(e: unknown) {
  if (e instanceof RoomError) return e.message;
  const code = (e as { code?: string }).code ?? "";
  if (code === "auth/popup-blocked") return "Your browser blocked the sign-in window. Allow pop-ups for this site and try again.";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "";
  if (code === "app/no-google-account") return "There's no Google account on this phone. Add one in Settings, then try again.";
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

/** Two-column screen: words and actions on the left, a corner of the board as key art on the right. */
function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.screen}>
      <section className={styles.panel}>{children}</section>
      <div className={styles.peekWrap}>
        <BoardPeek />
      </div>
    </div>
  );
}

function Intro() {
  return (
    <header className={styles.panel}>
      <h1 className={styles.title}>Snakes &amp; Ladders</h1>
      <p className={styles.lede}>
        Race a friend from square 1 to 100. <strong>Ladders</strong> lift you up; <strong>snakes</strong> send you back down.
      </p>
    </header>
  );
}

function SignIn() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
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
    </Screen>
  );
}

const ICON = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Menu({ user, onStarted, onJoin }: { user: User; onStarted: (code: string) => void; onJoin: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <Intro />
      <p className={styles.hello}>Hi {firstName(user)}, ready to play?</p>
      <div className={styles.choices}>
        <button
          className={`${styles.choice} ${styles.choiceMain}`}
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
          <span className={styles.choiceIcon} aria-hidden>
            <svg viewBox="0 0 24 24" width="24" height="24" {...ICON}>
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
          <strong>{busy ? "Starting…" : "Start a game"}</strong>
          <span>Get a 6-digit code to send your friend</span>
        </button>
        <button className={styles.choice} onClick={onJoin} disabled={busy}>
          <span className={styles.choiceIcon} aria-hidden>
            <svg viewBox="0 0 24 24" width="24" height="24" {...ICON}>
              <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M4 12h11M11 8l4 4-4 4" />
            </svg>
          </span>
          <strong>Join a game</strong>
          <span>Enter the code your friend sent you</span>
        </button>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button className={styles.linkButton} onClick={() => signOutUser()}>
        Sign out
      </button>
    </Screen>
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
    <Screen>
      <h1 className={styles.title}>Join a game</h1>
      <p className={styles.lede}>Enter the 6-digit code from your friend.</p>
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
    </Screen>
  );
}

const CONFETTI_COLORS = ["#f4a51c", "#df3462", "#2f7be8", "#4f8a2c", "#f6e7c4"];

/** Win screen. Confetti falls only for the winner (and never under reduced motion). */
function WinOverlay({ winner, me, onExit }: { winner: Player; me: string; onExit: () => void }) {
  const [pieces] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.6,
      duration: 1.8 + Math.random() * 1.4,
      spin: `${Math.round(360 + Math.random() * 540) * (i % 2 ? 1 : -1)}deg`,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    })),
  );
  const mine = winner.uid === me;
  const c = PLAYER_COLORS[winner.color];
  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="win-title">
      {mine && pieces.map((p, i) => (
        <span
          key={i}
          className={styles.confetti}
          style={
            {
              left: `${p.left}%`,
              background: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              "--spin": p.spin,
            } as React.CSSProperties
          }
        />
      ))}
      <div className={styles.overlayCard}>
        <span className={styles.winToken} style={{ background: c.fill }} aria-hidden>
          {winner.name[0]?.toUpperCase()}
        </span>
        <h2 id="win-title">{mine ? "You won!" : `${winner.name} won`}</h2>
        <p>{mine ? "First to 100. Nicely played." : "So close. Fancy a rematch?"}</p>
        <button className={styles.primary} onClick={onExit} autoFocus>
          Play again
        </button>
      </div>
    </div>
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
  const [copied, setCopied] = useState<"" | "code" | "link">("");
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
      <Screen>
        <h1 className={styles.title}>Game over</h1>
        <p className={styles.lede}>{ended}</p>
        <button className={styles.primary} onClick={onExit}>
          Back to start
        </button>
      </Screen>
    );

  if (!room) return <p className={styles.loading}>{error || "Opening the game…"}</p>;

  if (room.status === "waiting")
    return (
      <Screen>
        <h1 className={styles.title}>Your game code</h1>
        <p className={styles.lede}>Send this code to your friend. The game starts as soon as they join.</p>
        <p className={styles.codeTiles} aria-label={`Game code ${code.split("").join(" ")}`}>
          {code.split("").map((d, i) => (
            <span key={i} className={styles.codeTile} aria-hidden>
              {d}
            </span>
          ))}
        </p>
        <div className={styles.row}>
          <button
            className={styles.primary}
            onClick={async () => {
              await navigator.clipboard.writeText(code).catch(() => {});
              setCopied("code");
              setTimeout(() => setCopied(""), 2000);
            }}
          >
            {copied === "code" ? "Code copied" : "Copy code"}
          </button>
          <button
            className={styles.secondary}
            onClick={async () => {
              // Always the website's address: inside the phone apps, location.href is an app-internal URL.
              const url = `${SITE_URL}?code=${code}`;
              const text = `Play Snakes & Ladders with me. Game code: ${code}`;
              if (isNativeApp()) {
                await Share.share({ title: "Snakes & Ladders", text, url, dialogTitle: "Invite a friend" }).catch(() => {});
                return;
              }
              if (navigator.share) {
                await navigator.share({ title: "Snakes & Ladders", text, url }).catch(() => {});
                return;
              }
              await navigator.clipboard.writeText(url).catch(() => {});
              setCopied("link");
              setTimeout(() => setCopied(""), 2000);
            }}
          >
            {copied === "link" ? "Link copied" : "Share invite link"}
          </button>
        </div>
        <p className={styles.waiting}>
          <span className={styles.pulse} aria-hidden /> Waiting for the other player…
        </p>
        <button className={styles.linkButton} onClick={() => leave()}>
          Cancel game
        </button>
      </Screen>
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

  // Whoever is moving (or about to roll) lights up in their own colour.
  const activeUid = winner ? null : (mover ?? (room.status === "playing" ? current?.uid : null));
  const activePlayer = room.players.find((p) => p.uid === activeUid);
  const turnColor = activePlayer ? PLAYER_COLORS[activePlayer.color].fill : undefined;

  return (
    <section className={styles.game} style={turnColor ? ({ "--turn": turnColor } as React.CSSProperties) : undefined}>
      <ul className={styles.players}>
        {room.players.map((p) => {
          const pos = disp[p.uid] ?? 0;
          return (
            <li
              key={p.uid}
              className={`${styles.player} ${p.uid === activeUid ? styles.playerActive : ""}`}
              style={{ "--pc": PLAYER_COLORS[p.color].fill } as React.CSSProperties}
            >
              <span className={styles.badge} aria-hidden>
                {p.name[0]?.toUpperCase()}
                {p.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.photo} alt="" width={40} height={40} referrerPolicy="no-referrer" />
                ) : null}
              </span>
              <span className={styles.pname}>
                {p.name}
                {p.uid === me && <em> (you)</em>}
              </span>
              <span className={styles.square}>{pos === 0 ? "Start" : `Square ${pos}`}</span>
            </li>
          );
        })}
      </ul>

      <div className={styles.boardWrap}>
        <svg viewBox="-16 -16 1032 1122" className={styles.board} role="img" aria-label="Game board">
          <defs>
            {PLAYER_COLORS.map((c, i) => (
              <radialGradient id={`tok${i}`} key={i} cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor={c.light} />
                <stop offset="70%" stopColor={c.fill} />
              </radialGradient>
            ))}
            <clipPath id="boardClip">
              <rect x="0" y="0" width="1000" height="1090" rx="14" />
            </clipPath>
          </defs>
          <rect x="-16" y="-16" width="1032" height="1122" rx="28" className={styles.frame} />
          <rect x="-7" y="-7" width="1014" height="1104" rx="20" className={styles.frameLine} />
          <g clipPath="url(#boardClip)">
            <BoardArt />
            <rect x="0" y="1000" width="1000" height="90" className={styles.startStrip} />
          </g>
          <text x="110" y="1058" className={styles.startText}>
            Start
          </text>
          {room.players.map((p) => {
            const { x, y } = tokenPos(p.uid);
            const c = PLAYER_COLORS[p.color];
            const hopping = mover === p.uid && slide !== p.uid;
            return (
              <g
                key={p.uid}
                className={`${styles.token} ${slide === p.uid ? styles.tokenSlide : ""} ${p.uid === activeUid && !mover ? styles.tokenActive : ""}`}
                style={{ transform: `translate(${x}px, ${y}px)` }}
              >
                <circle r="30" className={styles.tokenRing} stroke={c.fill} />
                {/* Remounts on every square so the hop replays step by step. */}
                <g key={hopping ? (disp[p.uid] ?? 0) : "still"} className={hopping ? styles.hop : undefined}>
                  <circle r="30" fill="rgba(12,33,22,.3)" cx="3" cy="6" />
                  <circle r="28" fill={`url(#tok${p.color})`} stroke="#fff" strokeWidth="4" />
                  <text className={styles.tokenText} dy="10">
                    {p.name[0]?.toUpperCase()}
                  </text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>

      <div className={styles.tray}>
        <Dice value={diceValue} throwKey={throwKey} canRoll={canRoll} onRoll={onRoll} label={label} mine={canRoll} />
        <p className={styles.message} aria-live="polite">
          {message || "First to square 100 wins. You need the exact roll to finish."}
        </p>
        {error && <p className={styles.error} role="alert">{error}</p>}
      </div>

      <button
        className={`${styles.linkButton} ${styles.leave}`}
        onClick={() => leave("Leave this game? It will end for both players.")}
      >
        Leave game
      </button>

      {winner && <WinOverlay winner={winner} me={me} onExit={onExit} />}
    </section>
  );
}
