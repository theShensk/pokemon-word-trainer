import test from "node:test";
import assert from "node:assert/strict";
import { record, status } from "../src/engine.js";
import { fresh, parse } from "../src/storage.js";
import config from "../config/adventure.json" with { type: "json" };
import levels from "../config/words.json" with { type: "json" };

import { prepare, credit, graduate, attack } from "../src/battle.js";
test("five activities per gym, eight badges and five finals", () => {
  const save = prepare(fresh(), config);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 5; j++) {
      const d = String(i);
      assert(credit(save, d, config));
    }
    assert.equal(save.charge, 5);
    graduate(save, config);
    assert.equal(save.charge, 0);
  }
  assert.equal(save.party.length, 6);
  for (let i = 0; i < 5; i++) graduate(save, config);
  assert.equal(save.final, 5);
});
test("critical hits and fainting", () => {
  const s = { party: [100], duel: { chain: 0, hp: 100, active: 0 } };
  for (let i = 0; i < 3; i++) attack(s, true, { scale: 1 }, () => 0.5);
  assert.equal(s.duel.hp, 0);
  for (let i = 0; i < 5; i++) attack(s, false, { scale: 1 }, () => 0.5);
  assert.equal(s.party[0], 0);
});
test("mastery requires distinct days and survives backup", () => {
  const save = fresh();
  for (const d of ["1", "1", "2", "2", "2"]) record(save.listen, "we", true, d);
  assert.equal(status(save.listen.we, config.mastery), "Learning");
  record(save.listen, "we", true, "3");
  assert.equal(
    status(parse(JSON.stringify(save)).listen.we, config.mastery),
    "Mastered",
  );
  assert.throws(() => parse("{}"));
});

test("all school words have valid non-silent PCM recordings", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const word of levels.flat()) {
    const data = await readFile(
      new URL("../assets/voice/" + word + ".wav", import.meta.url),
    );
    assert.equal(data.toString("ascii", 0, 4), "RIFF");
    assert.equal(data.toString("ascii", 8, 12), "WAVE");
    assert.equal(data.readUInt32LE(24), 48000);
    assert.equal(data.readUInt32LE(40), data.length - 44);
    assert(data.length > 24044);
    assert(data.subarray(44).some((b) => b !== 0));
  }
});

test("trainer wins on third knockout even with only one partner", async () => {
  const { trainerPoint } = await import("../src/battle.js");
  const s = { party: [100], duel: { active: 0, chosen: [0], them: 0, you: 0 } };
  for (let i = 1; i <= 3; i++) {
    s.party[0] = 0;
    assert.equal(trainerPoint(s, false), i === 3 ? "lost" : "continue");
    assert.equal(s.party[0], i === 3 ? 0 : 100);
    assert.equal(s.duel.them, i);
  }
});
test("saved spelling and trainer matches survive backup validation", async () => {
  const { validate, spelling } = await import("../src/battle.js");
  const s = prepare(fresh(), config);
  s.duel = {
    mode: "rocket",
    chosen: [0],
    active: 0,
    opponents: [23, 109],
    hp: 100,
    chain: 0,
    prompt: spelling(levels[0], {}, null),
  };
  assert.deepEqual(validate(parse(JSON.stringify(s)), config, levels), s);
  Object.assign(s.duel, {
    mode: "trainer",
    opponents: [21, 27],
    you: 1,
    them: 2,
    prompt: null,
  });
  assert.deepEqual(validate(parse(JSON.stringify(s)), config, levels), s);
});

import { matchup, rollDamage } from "../src/damage.js";
import dex from "../config/dex.json" with { type: "json" };
import types from "../config/types.json" with { type: "json" };
test("all Kanto matchups allow progress, including immunities", () => {
  for (const a of dex.slice(1))
    for (const d of dex.slice(1)) {
      const match = matchup(types[a], types[d]);
      assert(rollDamage(25, match, () => 0) > 0);
    }
  assert.equal(matchup(types.Pikachu, types.Pidgey).scale, 1.3);
  assert.equal(matchup(types.Pikachu, types.Gyarados).scale, 1.55);
  assert.equal(matchup(types.Pikachu, types.Onix).type, "Fallback");
  assert.equal(matchup(types.Bulbasaur, types.Charizard).scale, 0.6);
  assert.equal(matchup(types.Squirtle, types.Charizard).scale, 1.3);
});
test("variable damage gives a last catch window", () => {
  const s = {
    party: [100],
    duel: { mode: "wild", active: 0, chain: 0, hp: 100 },
  };
  const match = { scale: 1 };
  assert.equal(attack(s, true, match, () => 0).damage, 21);
  assert.equal(attack(s, true, match, () => 0.999).damage, 29);
  s.duel.hp = 31;
  attack(s, true, { scale: 1.55 }, () => 0.99);
  assert.equal(s.duel.hp, 1);
  attack(s, true, match);
  assert.equal(s.duel.hp, 0);
});

import { recruit, trainerTeam, wildTarget, validate } from "../src/battle.js";
test("trainer teams rotate and wild encounters persist through the last catch", () => {
  const a = trainerTeam();
  assert.equal(new Set([...a, ...trainerTeam(a)]).size, 6);
  const s = prepare(fresh(), config);
  const next = wildTarget(s, true);
  assert.notEqual(next, 16);
  assert.equal(prepare(parse(JSON.stringify(s)), config).wild, next);
  s.caught = Array.from({ length: 150 }, (_, i) => i + 1);
  assert.equal(wildTarget(s, true), 151);
  assert.equal(wildTarget(s, true), 151);
  s.caught.push(151);
  assert.notEqual(wildTarget(s, true), 151);
});
test("full team swaps preserve HP and legacy gym access", () => {
  const s = prepare(
    {
      ...fresh(),
      charge: 3,
      party: [37],
      badges: 0,
      final: 0,
      caught: [2, 3, 4, 5, 6, 7],
      potions: 3,
    },
    config,
  );
  assert.equal(s.charge, 5);
  for (const id of s.caught) recruit(s, id);
  assert.equal(s.lineup.length, 6);
  recruit(s, 7, 0);
  recruit(s, 25, 0);
  assert.equal(s.party[0], 37);
  for (let i = 0; i < 8; i++) {
    graduate(s, config);
    validate(s, config, levels);
  }
});

import { benchPartner } from "../src/battle.js";
test("original lesson and pre-lineup exports migrate and round trip", () => {
  const original = {
    version: 1,
    day: 7,
    listen: {},
    reading: {},
    extra: ["dean"],
    last: "",
    session: null,
  };
  record(original.listen, "at", true, "2026-12-01");
  const restore = (s) =>
    validate(prepare(parse(JSON.stringify(s)), config), config, levels);
  const migrated = restore(original);
  assert.deepEqual(migrated.lineup, [25, 1, 4]);
  assert.equal(migrated.listen.at.correct, 1);
  assert.equal(migrated.charge, 1);
  const prior = restore({
    ...original,
    party: [12, 0],
    caught: [16],
    badges: 1,
    charge: 3,
    final: 0,
    potions: 1,
  });
  assert.equal(prior.charge, 5);
  assert.deepEqual(prior.party, [12, 0]);
  prior.wordLevel = 2;
  recruit(prior, 16);
  benchPartner(prior, 0);
  assert.deepEqual(restore(prior), prior);
});
test("gym partners take the last catch slot, preserve HP and evolve on the bench", () => {
  const s = prepare(fresh(), config);
  s.caught = [10, 11, 12, 13, 14];
  for (const id of s.caught) recruit(s, id);
  s.party[5] = 27;
  const change = graduate(s, config);
  assert.equal(change.out, 14);
  assert.equal(change.id, 1);
  assert.equal(s.reserveHP[14], 27);
  assert.deepEqual(s.lineup, [25, 10, 11, 12, 13, 1]);
  graduate(s, config);
  const slot = s.lineup.indexOf(4);
  s.party[slot] = 41;
  benchPartner(s, slot);
  graduate(s, config);
  graduate(s, config);
  const evolution = graduate(s, config);
  assert.equal(evolution.old, 4);
  assert.equal(evolution.id, 5);
  assert.equal(s.reserveHP[5], 41);
  assert(!s.lineup.includes(5));
  recruit(s, 5, 1);
  assert.equal(s.party[1], 41);
  validate(s, config, levels);
});

test("Poké Balls cap at 100 and empty bags survive import", async () => {
  const { earnBalls } = await import("../src/battle.js");
  const s = prepare({ ...fresh(), balls: 999 }, config);
  assert.equal(validate(s, config, levels).balls, 100);
  s.balls = 99;
  assert.equal(earnBalls(s, 10), 1);
  assert.equal(earnBalls(s, 2), 0);
  assert.equal(s.balls, 100);
  s.balls = 0;
  assert.equal(prepare(parse(JSON.stringify(s)), config).balls, 0);
});
