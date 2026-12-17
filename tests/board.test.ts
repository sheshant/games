// Run with: npm run test:board
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { FINISH, JUMPS, LADDERS, SNAKES, applyMove, squareCenter } from "../lib/board.ts";

test("firestore.rules uses exactly the same snakes and ladders as the game", () => {
  const rules = readFileSync("firestore.rules", "utf8");
  const block = rules.match(/function jumps\(\) \{\s*return \{([\s\S]*?)\};/);
  assert.ok(block, "jumps() not found in firestore.rules");
  const fromRules = Object.fromEntries(
    [...block[1].matchAll(/'(\d+)':\s*(\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]),
  );
  assert.deepEqual(fromRules, JUMPS);
});

test("ladders go up, snakes go down, and nothing chains or touches 100", () => {
  for (const [f, t] of Object.entries(LADDERS)) assert.ok(t > +f);
  for (const [h, t] of Object.entries(SNAKES)) assert.ok(t < +h);
  const starts = new Set(Object.keys(JUMPS).map(Number));
  for (const end of Object.values(JUMPS)) assert.ok(!starts.has(end), `${end} is both an end and a start`);
  assert.ok(!starts.has(FINISH) && !starts.has(1));
});

test("moves", () => {
  assert.deepEqual(applyMove(0, 3), { landing: 3, to: 3, via: null });
  assert.deepEqual(applyMove(0, 4), { landing: 4, to: 25, via: "ladder" });
  assert.deepEqual(applyMove(95, 4), { landing: 99, to: 41, via: "snake" });
  assert.deepEqual(applyMove(97, 5), { landing: 97, to: 97, via: "overshoot" });
  assert.deepEqual(applyMove(94, 6), { landing: 100, to: 100, via: null });
});

test("board squares zig-zag from the bottom left", () => {
  assert.deepEqual(squareCenter(1), { x: 50, y: 950 });
  assert.deepEqual(squareCenter(10), { x: 950, y: 950 });
  assert.deepEqual(squareCenter(11), { x: 950, y: 850 });
  assert.deepEqual(squareCenter(100), { x: 50, y: 50 });
});
