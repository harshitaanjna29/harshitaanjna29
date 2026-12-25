// The rules of the game, without any drawing, so that they can be tested alone.
export const ORDER = [0, 2, 3, 1]; // cylinders 1-3-4-2, half a crank turn apart
export const RPM_PER_DPS = 7; // the picture is slowed down so that people can follow it
export const START_DPS = 130;
export const TOP_DPS = 1000; // 7,000 rpm
const WINDOW = 75; // degrees around the right moment
const PERFECT = 24;

export function newGame() {
  // The first cylinder fires 2.6 seconds after the start.
  return { degrees: -START_DPS * 2.6, dps: START_DPS, next: 0, lives: 3, fires: 0, peak: START_DPS, over: false, won: false };
}

const cylinder = (n) => ORDER[((n % 4) + 4) % 4];

function misfire(game, reason) {
  const expected = cylinder(game.next);
  game.lives -= 1;
  game.dps = Math.max(START_DPS, game.dps * 0.86);
  // One mistake counts once: the next firing is always more than half a turn away.
  game.next = Math.max(game.next + 1, Math.ceil((game.degrees + 200) / 180));
  if (game.lives === 0) game.over = true;
  return { type: "misfire", reason, expected };
}

/** Moves the crank. Returns a misfire when a cylinder was not fired in time. */
export function advance(game, seconds) {
  if (game.over) return null;
  game.degrees += game.dps * seconds;
  return game.degrees - game.next * 180 > WINDOW ? misfire(game, "late") : null;
}

export function press(game, pressed) {
  if (game.over) return null;
  const expected = cylinder(game.next);
  const off = game.degrees - game.next * 180;
  // Forgiven: a double tap on the cylinder that has just fired, and trying the buttons before the first one is due.
  if (pressed === cylinder(game.next - 1) && off < -90 && game.fires > 0) return null;
  if (game.fires === 0 && game.next === 0 && off < -WINDOW) return null;
  if (pressed !== expected) return misfire(game, "wrong");
  if (off < -WINDOW) return misfire(game, "early");
  const perfect = Math.abs(off) <= PERFECT;
  game.fires += 1;
  game.next += 1;
  game.dps = Math.min(TOP_DPS, game.dps * (perfect ? 1.03 : 1.022));
  game.peak = Math.max(game.peak, game.dps);
  if (game.dps >= TOP_DPS) game.over = game.won = true;
  return { type: "fire", cylinder: pressed, perfect };
}

export const expectedCylinder = (game) => cylinder(game.next);
export const rpm = (dps) => Math.round((dps * RPM_PER_DPS) / 10) * 10;
