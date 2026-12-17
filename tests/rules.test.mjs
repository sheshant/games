// Run with: npm run test:rules  (starts the Firestore emulator and runs these tests)
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  collection,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";

let env;
const A = "alice";
const B = "bob";
const C = "carol";
const CODE = "123456";

const player = (uid, color, name = uid) => ({ uid, name, photo: "", color });
const db = (uid) => env.authenticatedContext(uid).firestore();
const later = () => Timestamp.fromMillis(Date.now() + 23 * 3600_000);

function newRoom(uid = A) {
  return {
    status: "waiting",
    hostUid: uid,
    players: [player(uid, 0)],
    turn: 0,
    positions: { [uid]: 0 },
    moveCount: 0,
    lastMove: null,
    winnerUid: null,
    createdAt: serverTimestamp(),
    expiresAt: later(),
  };
}

/** Seeds a room in any state, bypassing rules. */
async function seed(data) {
  await env.withSecurityRulesDisabled((ctx) =>
    setDoc(doc(ctx.firestore(), "rooms", CODE), {
      status: "playing",
      hostUid: A,
      players: [player(A, 0), player(B, 1)],
      turn: 0,
      positions: { [A]: 0, [B]: 0 },
      moveCount: 0,
      lastMove: null,
      winnerUid: null,
      createdAt: Timestamp.now(),
      expiresAt: later(),
      ...data,
    }),
  );
}

const move = (uid, roll, from, to, extra = {}) => ({
  [`positions.${uid}`]: to,
  lastMove: { uid, roll, from, to },
  moveCount: 1,
  turn: 1,
  status: "playing",
  winnerUid: null,
  ...extra,
});

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-games",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
});
after(() => env.cleanup());
beforeEach(() => env.clearFirestore());

describe("creating rooms", () => {
  test("a signed-in player can create a room", () =>
    assertSucceeds(setDoc(doc(db(A), "rooms", CODE), newRoom())));
  test("signed-out users can't", () =>
    assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), "rooms", CODE), newRoom())));
  test("the code must be 6 digits", () =>
    assertFails(setDoc(doc(db(A), "rooms", "12ab56"), newRoom())));
  test("an email can't be stored", () =>
    assertFails(
      setDoc(doc(db(A), "rooms", CODE), { ...newRoom(), players: [{ ...player(A, 0), email: "a@x.com" }] }),
    ));
  test("can't overwrite an existing room", async () => {
    await seed({});
    await assertFails(setDoc(doc(db(C), "rooms", CODE), newRoom(C)));
  });
});

describe("reading rooms", () => {
  test("anyone signed in can open a room by its code", async () => {
    await seed({});
    await assertSucceeds(getDoc(doc(db(C), "rooms", CODE)));
  });
  test("checking a code that doesn't exist is allowed", () =>
    assertSucceeds(getDoc(doc(db(C), "rooms", "999999"))));
  test("signed-out users can't read", async () => {
    await seed({});
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "rooms", CODE)));
  });
  test("rooms can't be listed", () => assertFails(getDocs(collection(db(A), "rooms"))));
  test("expired rooms can't be read", async () => {
    await seed({ expiresAt: Timestamp.fromMillis(Date.now() - 1000) });
    await assertFails(getDoc(doc(db(A), "rooms", CODE)));
  });
});

describe("joining", () => {
  const join = (uid) => ({
    players: [player(A, 0), player(uid, 1)],
    positions: { [A]: 0, [uid]: 0 },
    status: "playing",
  });
  beforeEach(() => seed({ status: "waiting", players: [player(A, 0)], positions: { [A]: 0 } }));

  test("a second player can join", () => assertSucceeds(updateDoc(doc(db(B), "rooms", CODE), join(B))));
  test("the starter can't join their own room", () =>
    assertFails(updateDoc(doc(db(A), "rooms", CODE), join(A))));
  test("can't join as someone else", () => assertFails(updateDoc(doc(db(C), "rooms", CODE), join(B))));
  test("a third player can't join", async () => {
    await updateDoc(doc(db(B), "rooms", CODE), join(B));
    await assertFails(
      updateDoc(doc(db(C), "rooms", CODE), {
        players: [player(A, 0), player(B, 1), player(C, 1)],
        positions: { [A]: 0, [B]: 0, [C]: 0 },
      }),
    );
  });
});

describe("moves", () => {
  beforeEach(() => seed({}));

  test("the current player can make a normal move", () =>
    assertSucceeds(updateDoc(doc(db(A), "rooms", CODE), move(A, 3, 0, 3))));
  test("landing on a ladder must climb it", async () => {
    await assertFails(updateDoc(doc(db(A), "rooms", CODE), move(A, 4, 0, 4)));
    await assertSucceeds(updateDoc(doc(db(A), "rooms", CODE), move(A, 4, 0, 25)));
  });
  test("landing on a snake must slide down", async () => {
    await seed({ positions: { [A]: 95, [B]: 0 } });
    await assertFails(updateDoc(doc(db(A), "rooms", CODE), move(A, 4, 95, 99)));
    await assertSucceeds(updateDoc(doc(db(A), "rooms", CODE), move(A, 4, 95, 41)));
  });
  test("it must be your turn", () =>
    assertFails(updateDoc(doc(db(B), "rooms", CODE), move(B, 3, 0, 3, { turn: 0 }))));
  test("rolls must be 1 to 6", async () => {
    await assertFails(updateDoc(doc(db(A), "rooms", CODE), move(A, 7, 0, 7)));
    await assertFails(updateDoc(doc(db(A), "rooms", CODE), move(A, 0, 0, 0)));
  });
  test("can't move to a different square than the roll gives", () =>
    assertFails(updateDoc(doc(db(A), "rooms", CODE), move(A, 2, 0, 5))));
  test("can't move the other player's token", () =>
    assertFails(
      updateDoc(doc(db(A), "rooms", CODE), { ...move(A, 3, 0, 3), [`positions.${B}`]: 50 }),
    ));
  test("overshooting 100 stays put", async () => {
    await seed({ positions: { [A]: 97, [B]: 0 } });
    await assertFails(updateDoc(doc(db(A), "rooms", CODE), move(A, 5, 97, 102)));
    await assertSucceeds(updateDoc(doc(db(A), "rooms", CODE), move(A, 5, 97, 97)));
  });
  test("reaching 100 wins and finishes the game", async () => {
    await seed({ positions: { [A]: 97, [B]: 0 } });
    await assertFails(updateDoc(doc(db(A), "rooms", CODE), move(A, 3, 97, 100)));
    await assertSucceeds(
      updateDoc(
        doc(db(A), "rooms", CODE),
        move(A, 3, 97, 100, { status: "finished", winnerUid: A, turn: 0 }),
      ),
    );
  });
  test("can't claim a win without reaching 100", () =>
    assertFails(
      updateDoc(doc(db(A), "rooms", CODE), move(A, 3, 0, 3, { status: "finished", winnerUid: A, turn: 0 })),
    ));
  test("no moves after the game is finished", async () => {
    await seed({ status: "finished", winnerUid: B });
    await assertFails(updateDoc(doc(db(A), "rooms", CODE), move(A, 3, 0, 3)));
  });
});

describe("deleting", () => {
  test("a player can delete the room", async () => {
    await seed({ status: "finished", winnerUid: A });
    await assertSucceeds(deleteDoc(doc(db(B), "rooms", CODE)));
  });
  test("someone outside the game can't", async () => {
    await seed({});
    await assertFails(deleteDoc(doc(db(C), "rooms", CODE)));
  });
});
