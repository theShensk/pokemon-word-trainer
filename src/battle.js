import { rollDamage } from "./damage.js";
import { shuffle } from "./engine.js";
export function prepare(save, config) {
  if (!save.party) {
    save.badges = Math.min(8, Math.floor(save.day / config.daysPerGym));
    save.charge = save.day % config.daysPerGym;
    save.final = Math.min(5, Math.max(0, save.day - 24));
    save.party = config.unlock[save.badges].map(() => 100);
    save.caught = [];
    save.potions = 3;
    save.session = null;
  }
  save.balls ??= 10;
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
  if (
    save.last === date ||
    save.charge >= config.daysPerGym ||
    save.badges >= 8
  )
    return false;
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
  while (save.party.length < config.unlock[save.badges].length)
    save.party.push(100);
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
    !valid(save.final, 5) ||
    !valid(save.charge, config.daysPerGym) ||
    !valid(save.balls, 999) ||
    !valid(save.potions, 9) ||
    !Array.isArray(save.party) ||
    save.party.length !== config.unlock[save.badges].length ||
    !save.party.every((h) => valid(h, 100)) ||
    !Array.isArray(save.caught) ||
    !save.caught.every(species)
  )
    throw Error("Invalid team");
  const b = save.duel;
  if (
    b &&
    (!["wild", "trainer", "gym", "rocket"].includes(b.mode) ||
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
