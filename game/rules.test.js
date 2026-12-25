// Run with: node --test
import test from "node:test";
import assert from "node:assert/strict";
import { advance, expectedCylinder, newGame, press, rpm } from "./rules.js";

const until = (game, off) => { while (game.degrees < game.next * 180 + off) if (advance(game, 0.002)) return; };

test("firing at the right moment follows 1-3-4-2 and reaches the redline", () => {
  const game = newGame();
  const seen = [];
  let seconds = 0;
  while (!game.over) {
    while (game.degrees < game.next * 180) { advance(game, 0.002); seconds += 0.002; }
    seen.push(expectedCylinder(game) + 1);
    assert.equal(press(game, expectedCylinder(game)).perfect, true);
  }
  assert.deepEqual(seen.slice(0, 5), [1, 3, 4, 2, 1]);
  assert.equal(game.won, true);
  assert.equal(game.lives, 3);
  assert.equal(rpm(game.peak), 7000);
  assert.ok(seconds > 35 && seconds < 90, `a perfect run takes ${seconds} s`);
});
test("early, wrong and late each cost one life, and the third ends the game", () => {
  const game = newGame();
  assert.equal(press(game, 0), null, "before the first cylinder is due, nothing is lost");
  until(game, 0);
  assert.equal(press(game, 0).type, "fire");
  assert.equal(press(game, 0), null, "a double tap is forgiven");
  assert.equal(game.lives, 3);
  assert.equal(press(game, 2).reason, "early");
  assert.equal(game.lives, 2);
  until(game, 0);
  assert.equal(press(game, (expectedCylinder(game) + 1) % 4).reason, "wrong");
  assert.equal(game.lives, 1);
  let last;
  while (!game.over) last = advance(game, 0.01) ?? last;
  assert.equal(last.reason, "late");
  assert.equal(game.won, false);
  assert.equal(press(game, 0), null);
});
test("after a misfire there is time for the next cylinder", () => {
  const game = newGame();
  until(game, 0);
  press(game, 1);
  assert.ok(game.next * 180 - game.degrees > 180);
  until(game, 0);
  assert.equal(press(game, expectedCylinder(game)).type, "fire");
  assert.equal(game.lives, 2);
});
