import { rollDamage } from "./damage.js";
import { shuffle } from "./engine.js";
export const ballLimit = 100;

export function earnBalls(save, amount) {
  const earned = Math.min(amount, ballLimit - save.balls);
  save.balls += earned;
  return earned;
}

export function prepare(save, config) {
  if (!save.party) {
    save.badges = Math.min(8, Math.floor(save.day / 3));
    save.charge = save.day % 3;
    save.final = Math.min(5, Math.max(0, save.day - 24));
    save.party = config.unlock[save.badges].map(() => 100);
    save.caught = [];
    save.potions = 3;
    save.session = null;
  }
  if (!save.lineup) {
    save.lineup = [...config.unlock[save.badges]];
    if (save.charge === 3) save.charge = config.activitiesPerGym;
  }
  save.reserveHP ??= {};
  save.wild ??= save.duel?.mode === "wild" ? save.duel.opponents[0] : 16;
  wildTarget(save);
  save.balls ??= 10;
  if (Number.isInteger(save.balls) && save.balls <= 999)
    save.balls = Math.min(save.balls, ballLimit);
  save.spelling ??= {};
  const b = save.duel;
  if (b?.mode === "trainer" && b.you === undefined) {
    b.you = 2 - b.opponents.length;
    b.them = 0;
    b.opponents.push(b.opponents.includes(13) ? 15 : 23);
  }
  return save;
}
export function credit(save, date, config) {
  if (save.charge >= config.activitiesPerGym || save.badges >= 8) return false;
  save.last = date;
  save.day++;
  save.charge++;
  return true;
}
export function graduate(save, config) {
  if (save.badges === 8) {
    save.final++;
    return;
  }
  save.badges++;
  save.charge = 0;
  const previous = config.unlock[save.badges - 1];
  const partners = config.unlock[save.badges];
  const index = partners.findIndex((id, i) => id !== previous[i]);
  if (index < 0) return;
  const id = partners[index],
    old = previous[index];
  const change = { id, old };
  if (old) {
    const slot = save.lineup.indexOf(old);
    const hp = slot < 0 ? (save.reserveHP[old] ?? 100) : save.party[slot];
    if (!save.lineup.includes(id)) {
      save.reserveHP[id] ??= hp;
      if (slot >= 0) recruit(save, id, slot);
    } else if (slot >= 0 && !save.caught.includes(old))
      benchPartner(save, slot);
    if (!save.caught.includes(old)) delete save.reserveHP[old];
  } else if (!save.lineup.includes(id)) {
    // Prefer the last catch so the lead partner stays in place.
    const slot =
      save.lineup.length < 6
        ? save.lineup.length
        : save.lineup.findLastIndex((member) => !partners.includes(member));
    change.out = save.lineup[slot];
    recruit(save, id, slot);
  } else change.alreadyActive = true;
  return change;
}

export function benchPartner(save, slot) {
  if (save.lineup.length <= 1 || !save.lineup[slot]) return;
  const [id] = save.lineup.splice(slot, 1);
  const [hp] = save.party.splice(slot, 1);
  save.reserveHP[id] = hp;
}

const speciesList = Array.from({ length: 151 }, (_, i) => i + 1);

export function wildTarget(save, rotate = false) {
  const missing = speciesList.filter((id) => !save.caught.includes(id));
  const pool = missing.length ? missing : speciesList;
  if (rotate || !pool.includes(save.wild)) {
    save.wild = shuffle(pool.filter((id) => id !== save.wild))[0] ?? pool[0];
  }
  return save.wild;
}

export function trainerTeam(previous = []) {
  return shuffle(speciesList.filter((id) => !previous.includes(id))).slice(
    0,
    3,
  );
}

// Call with a captured or story partner. Switching never restores HP.
export function recruit(save, id, slot = save.lineup.length) {
  if (save.lineup.includes(id) || slot >= 6) return;
  const old = save.lineup[slot];
  if (old) save.reserveHP[old] = save.party[slot];
  save.lineup[slot] = id;
  save.party[slot] = save.reserveHP[id] ?? 100;
  delete save.reserveHP[id];
}
export function question(pool, log, last) {
  const weight = (w) => (log[w] ? log[w].correct / log[w].attempts : 0.45);
  const candidates = shuffle(pool.filter((w) => w !== last)).sort(
    (a, b) => weight(a) - weight(b),
  );
  const word =
    candidates[Math.floor(Math.random() * Math.min(5, candidates.length))];
  return {
    word,
    choices: shuffle([
      word,
      ...shuffle(pool.filter((w) => w !== word)).slice(0, 3),
    ]),
  };
}
export function attack(
  save,
  correct,
  match = { scale: 1 },
  random = Math.random,
) {
  const b = save.duel;
  b.chain = correct ? b.chain + 1 : 0;
  const wild = b.mode === "wild";
  const critical = correct && !wild && b.chain % 3 === 0;
  const base = !correct ? 20 : wild ? 25 : critical ? 45 : 30;
  const hp = correct ? b.hp : save.party[b.active];
  const floor = correct && wild && hp > 30 ? 1 : 0;
  const damage = Math.min(hp - floor, rollDamage(base, match, random));
  if (correct) b.hp -= damage;
  else save.party[b.active] -= damage;
  return { damage, critical };
}

// Only restore playable, bounded state. Never put arbitrary backup values into the UI.
export function validate(save, config, words) {
  const valid = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  const species = (id) => valid(id, 151) && id > 0;
  const partySlot = (i) => valid(i, save.party.length - 1);
  if (
    !valid(save.badges, 8) ||
    !valid(save.wordLevel ?? 0, words.length) ||
    !valid(save.final, 5) ||
    !valid(save.charge, config.activitiesPerGym) ||
    !valid(save.balls, ballLimit) ||
    !valid(save.potions, 9) ||
    !Array.isArray(save.party) ||
    !Array.isArray(save.lineup) ||
    !save.lineup.length ||
    save.lineup.length > 6 ||
    save.party.length !== save.lineup.length ||
    new Set(save.lineup).size !== save.lineup.length ||
    typeof save.reserveHP !== "object" ||
    Array.isArray(save.reserveHP) ||
    (save.trainerIndex !== undefined && !valid(save.trainerIndex, 4)) ||
    !Object.values(save.reserveHP).every((h) => valid(h, 100)) ||
    (save.lastTeam &&
      (!Array.isArray(save.lastTeam) || !save.lastTeam.every(species))) ||
    !save.party.every((h) => valid(h, 100)) ||
    !Array.isArray(save.caught) ||
    !save.caught.every(species) ||
    !save.lineup.every(
      (id) =>
        save.caught.includes(id) || config.unlock[save.badges].includes(id),
    )
  )
    throw Error("Invalid team");
  const b = save.duel;
  if (
    b &&
    (!["wild", "trainer", "gym", "rocket", "replay"].includes(b.mode) ||
      (b.mode === "replay" && !valid(b.replayIndex, save.badges - 1)) ||
      !Array.isArray(b.chosen) ||
      !b.chosen.every(partySlot) ||
      !b.chosen.includes(b.active) ||
      !Array.isArray(b.opponents) ||
      !b.opponents.length ||
      !b.opponents.every(species) ||
      (b.mode === "trainer" &&
        (!valid(b.you, 2) ||
          !valid(b.them, 2) ||
          b.opponents.length !== 3 - b.you)) ||
      !valid(b.hp, 100) ||
      !valid(b.chain, 1000) ||
      (b.prompt &&
        (!words.flat().includes(b.prompt.word) ||
          !Array.isArray(b.prompt.choices) ||
          (b.mode === "rocket"
            ? !/^[a-z]*_[a-z]*$/.test(b.prompt.mask) ||
              !/^[a-z]$/.test(b.prompt.answer) ||
              b.prompt.mask.replace("_", b.prompt.answer) !== b.prompt.word ||
              !b.prompt.choices.includes(b.prompt.answer)
            : !b.prompt.choices.includes(b.prompt.word)) ||
          !b.prompt.choices.every((w) =>
            b.mode === "rocket" ? /^[a-z]$/.test(w) : words.flat().includes(w),
          ))))
  )
    throw Error("Invalid duel");
  return save;
}

export function catchChance(hp) {
  return hp <= 0 ? 0 : hp <= 30 ? 0.95 : hp <= 50 ? 0.6 : hp <= 70 ? 0.3 : 0.1;
}
export function spelling(pool, log, last) {
  const { word } = question(
    pool.filter((w) => w.length > 1),
    log,
    last,
  );
  const index = Math.floor(Math.random() * word.length);
  const answer = word[index];
  return {
    word,
    answer,
    mask: word.slice(0, index) + "_" + word.slice(index + 1),
    choices: shuffle([
      answer,
      ...shuffle(
        [..."abcdefghijklmnopqrstuvwxyz"].filter((c) => c !== answer),
      ).slice(0, 3),
    ]),
  };
}
export function trainerPoint(save, playerScored) {
  const b = save.duel;
  if (playerScored) {
    b.you++;
    b.opponents.shift();
    if (b.you === 3) return "won";
    b.hp = 100;
  } else {
    b.them++;
    if (b.them === 3) return "lost";
    const next = b.chosen.find((i) => save.party[i] > 0);
    if (next === undefined) save.party[b.active] = 100;
    else b.active = next;
  }
  b.chain = 0;
  return "continue";
}
