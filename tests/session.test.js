import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { load } from "../src/storage.js";
test("wild encounter, replay, parent heal, capture, centre", async (t) => {
  const data = new Map();
  globalThis.localStorage = {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  };
  globalThis.fetch = async (path) => ({
    json: async () => JSON.parse(await readFile(path, "utf8")),
  });
  let ids = {},
    spoken;
  const impacts = [];
  const app = {
    set innerHTML(html) {
      if (ids.impact?.textContent) impacts.push(ids.impact.textContent);
      this.rendered = html;
      ids = {};
      for (const match of html.matchAll(/id="([^"]+)"/g)) ids[match[1]] = {};
    },
    querySelectorAll: () => [],
    querySelector: () => ({ style: {}, classList: { add() {} } }),
  };
  globalThis.document = {
    querySelector: () => app,
    getElementById: (k) => ids[k],
  };
  globalThis.window = globalThis;
  globalThis.scrollTo = () => {};
  globalThis.Audio = class {
    pause() {}
    async play() {
      spoken = this.src;
    }
  };
  t.mock.method(globalThis, "setTimeout", (f) => f());
  await import("../src/app.js");
  const click = (id) => ids[id].onclick();
  const answer = (correct) => {
    const prompt = load().duel.prompt;
    assert(spoken.endsWith("/" + prompt.word + ".wav?v=17"));
    click(
      "answer" +
        prompt.choices.findIndex(
          (w) => (w === (prompt.answer ?? prompt.word)) === correct,
        ),
    );
  };
  click("dex");
  click("back");
  click("party");
  assert(ids.preview);
  assert.equal(app.rendered.match(/class="mystery"/g).length, 5);
  assert(!app.rendered.includes("Bulbasaur"));
  click("back");
  click("wild");
  click("pick0");
  click("begin");
  click("fight");
  click("hear");
  const roll = t.mock.method(Math, "random", () => 0.5);
  answer(false);
  assert.equal(load().party[0], 84);
  const before = load();
  click("parent");
  click("heal");
  assert.equal(load().party[0], 100);
  assert.deepEqual(before.listen, load().listen);
  assert.equal(load().charge, 0);
  click("parent");
  click("resume");
  click("fight");
  for (let i = 0; i < 3; i++) answer(true);
  assert.equal(load().duel.hp, 1);
  assert(impacts.includes("It’s super effective!"));
  answer(true);
  assert.deepEqual(load().caught, []);
  assert.notEqual(load().wild, 16);
  click("retry");
  click("begin");
  assert.deepEqual(load().duel.opponents, [16]);
  assert.equal(load().duel.hp, 100);
  roll.mock.restore();
  const rng = t.mock.method(Math, "random", () => 0.99);
  click("throw");
  assert.equal(load().balls, 9);
  click("fight");
  const pending = load().duel.prompt;
  click("menu");
  click("fight");
  assert.deepEqual(load().duel.prompt, pending);
  answer(true);
  rng.mock.mockImplementation(() => 0);
  click("throw");
  rng.mock.restore();
  assert(!ids.manage);
  assert.deepEqual(load().caught, [16]);
  assert.equal(load().charge, 2);
  click("home2");
  const beforeReading = load().wild;
  click("party");
  click("back");
  click("dex");
  click("back");
  assert.equal(load().wild, beforeReading);
  click("centre");
  click("read5");
  for (let i = 0; i < 5; i++) click("yes");
  assert(app.rendered.includes("Everyone’s at full HP!"));
  click("camp");
  assert.equal(load().charge, 3);
  assert.notEqual(load().wild, beforeReading);

  t.mock.method(Math, "random", () => 0.5);
  click("trainer");
  click("pick0");
  click("begin");
  assert.equal(load().duel.opponents.length, 3);
  assert(!ids.throw);
  click("fight");
  for (let i = 0; i < 12 && !load().duel.them; i++) answer(false);
  assert.equal(load().duel.them, 1);
  for (let i = 0; i < 3; i++) {
    click("fight");
    for (let j = 0; j < 8 && load().duel?.you === i; j++) answer(true);
  }
  assert.equal(load().duel, null);
  click("home2");
  click("rocket");
  click("pick0");
  click("begin");
  assert.deepEqual(load().duel.opponents, [23, 109]);
  for (let i = 0; i < 2; i++) {
    click("fight");
    for (let j = 0; j < 3; j++) {
      const q = load().duel.prompt;
      assert.equal(q.mask.replace("_", q.answer), q.word);
      answer(true);
    }
  }
  assert.equal(
    Object.values(load().spelling).reduce((sum, v) => sum + v.correct, 0),
    6,
  );
  assert.equal(load().charge, 5);
  click("home2");
  click("party");
  click("add16");
  assert.deepEqual(load().lineup, [25, 16]);
  click("back");
  const target = load().wild;
  click("wild");
  click("pick1");
  click("begin");
  assert.equal(load().duel.opponents[0], target);
  assert(app.rendered.includes('src="assets/back/16.png"'));
  assert(!app.rendered.includes("scaleX(-1)"));
  click("run");
  assert.notEqual(load().wild, target);
  for (const mode of ["gym", "replay"]) {
    const beforeGym = load().wild;
    click(mode);
    if (mode === "replay") click("again0");
    click("pick0");
    click("begin");
    assert.deepEqual(load().duel.opponents, [74, 95]);
    for (let i = 2; i > 0; i--) {
      click("fight");
      for (let j = 0; j < 10 && load().duel?.opponents.length === i; j++)
        answer(true);
    }
    assert.notEqual(load().wild, beforeGym);
    assert.equal(load().badges, 1);
    assert.equal(load().charge, 0);
    click("home2");
  }

  click("party");
  assert.equal(app.rendered.match(/class="mystery"/g).length, 4);
  assert(app.rendered.includes("Bulbasaur"));
  assert(app.rendered.includes('<span class="team-action">Remove</span>'));
  click("slot0");
  assert.deepEqual(load().lineup, [16, 1]);
  click("add25");
  assert.deepEqual(load().lineup, [16, 1, 25]);
  click("parent");
  ids.wordLevel.onchange({ target: { value: "2" } });
  click("parent");
  click("centre");
  assert(ids.read8 && !ids.read10);
  click("back");
  click("trainer");
  assert(app.rendered.includes("v17"));
  click("pick2");
  click("pick0");
  click("pick1");
  assert.equal(app.rendered.match(/aria-pressed="true"/g).length, 3);
  click("pick0");
  assert(app.rendered.includes('id="pick0" aria-pressed="false"'));
  assert.equal(app.rendered.match(/class="pick-order"/g).length, 2);
  click("begin");
  assert.deepEqual(load().duel.chosen, [2, 1]);
  assert.equal(load().duel.active, 2);
  click("swap");
  assert(app.rendered.includes("assets/front/25.png"));
  assert(app.rendered.includes("assets/front/1.png"));
  click("swap1");
  assert.equal(load().duel.active, 1);
  click("fight");
  const levels = JSON.parse(await readFile("./config/words.json", "utf8"));
  assert(load().duel.prompt.choices.every((w) => levels[1].includes(w)));

  click("menu");
  click("run");
  click("wild");
  click("pick0");
  click("begin");
  click("fight");
  answer(false);
  click("menu");
  const injured = load().party[0];
  assert(injured < 100);
  const count = load().balls;
  for (let i = 0; i < count; i++) click("throw");
  assert.equal(load().balls, 0);
  assert(!ids.throw);
  click("refill");
  click("read5");
  for (let i = 0; i < 5; i++) click("yes");
  assert.equal(load().balls, 2);
  assert(app.rendered.includes("Pokémon healed!"));
  assert(app.rendered.includes("--start:" + injured + "%;width:100%"));
  assert.equal(app.rendered.match(/class="patient"/g).length, 3);
  assert.equal(load().party[0], 100);
  click("resume");
  assert(ids.throw);
});
