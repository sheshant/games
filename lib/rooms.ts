import {
  Timestamp,
  deleteDoc,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  type Unsubscribe,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { FINISH, applyMove } from "./board";
import { firebase } from "./firebase";

export type Player = {
  uid: string;
  name: string;
  photo: string;
  color: 0 | 1;
};

export type LastMove = {
  uid: string;
  roll: number;
  from: number;
  to: number;
};

export type Room = {
  code: string;
  status: "waiting" | "playing" | "finished";
  hostUid: string;
  players: Player[];
  turn: 0 | 1;
  positions: Record<string, number>;
  moveCount: number;
  lastMove: LastMove | null;
  winnerUid: string | null;
};

const ROOM_HOURS = 24;

/** Only a first name and photo leave the browser. The email is never read or stored. */
function toPlayer(user: User, color: 0 | 1): Player {
  const first = (user.displayName ?? "").trim().split(/\s+/)[0] || "Player";
  return { uid: user.uid, name: first.slice(0, 24), photo: user.photoURL ?? "", color };
}

const roomRef = (code: string) => doc(firebase().db, "rooms", code);

function randomCode() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 1_000_000).padStart(6, "0");
}

export class RoomError extends Error {}

export async function createRoom(user: User): Promise<string> {
  const { db } = firebase();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    const ref = roomRef(code);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists()) throw new RoomError("taken");
        tx.set(ref, {
          status: "waiting",
          hostUid: user.uid,
          players: [toPlayer(user, 0)],
          turn: 0,
          positions: { [user.uid]: 0 },
          moveCount: 0,
          lastMove: null,
          winnerUid: null,
          createdAt: serverTimestamp(),
          expiresAt: Timestamp.fromMillis(Date.now() + ROOM_HOURS * 3600_000),
        });
      });
      return code;
    } catch (e) {
      // A taken code (or a code whose leftover room we can't read) just means: try another one.
      if (e instanceof RoomError || (e as { code?: string }).code === "permission-denied") continue;
      throw e;
    }
  }
  throw new RoomError("Couldn't create a game right now. Try again.");
}

export async function joinRoom(user: User, code: string): Promise<void> {
  const ref = roomRef(code);
  await runTransaction(firebase().db, async (tx) => {
    const snap = await tx.get(ref).catch(() => null);
    if (!snap || !snap.exists()) throw new RoomError("No game with that code. Check the digits and try again.");
    const room = snap.data() as Omit<Room, "code">;
    if (room.players.some((p) => p.uid === user.uid)) return; // rejoining after a refresh
    if (room.players.length >= 2 || room.status !== "waiting")
      throw new RoomError("This game already has two players.");
    tx.update(ref, {
      players: [...room.players, toPlayer(user, 1)],
      positions: { ...room.positions, [user.uid]: 0 },
      status: "playing",
    });
  });
}

/** Writes one move. The roll is decided by the caller so the dice can start spinning at once. */
export async function playMove(user: User, code: string, roll: number): Promise<void> {
  const ref = roomRef(code);
  await runTransaction(firebase().db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new RoomError("This game has ended.");
    const room = snap.data() as Omit<Room, "code">;
    if (room.status !== "playing" || room.players[room.turn]?.uid !== user.uid)
      throw new RoomError("It isn't your turn.");
    const from = room.positions[user.uid];
    const { to } = applyMove(from, roll);
    const won = to === FINISH;
    tx.update(ref, {
      [`positions.${user.uid}`]: to,
      lastMove: { uid: user.uid, roll, from, to },
      moveCount: room.moveCount + 1,
      turn: won ? room.turn : room.turn === 0 ? 1 : 0,
      status: won ? "finished" : "playing",
      winnerUid: won ? user.uid : null,
    });
  });
}

/** Deletes the room: used when a game ends, when the starter cancels, or when a player leaves. */
export async function deleteRoom(code: string): Promise<void> {
  await deleteDoc(roomRef(code)).catch(() => {
    /* already gone: nothing to do */
  });
}

export function watchRoom(
  code: string,
  onRoom: (room: Room | null) => void,
  onError: (e: Error) => void,
): Unsubscribe {
  return onSnapshot(
    roomRef(code),
    (snap) => onRoom(snap.exists() ? ({ code, ...(snap.data() as Omit<Room, "code">) } as Room) : null),
    onError,
  );
}
