import { matchup } from "./damage.js";
import { animate } from "./evolution.js";
import { playWord, stopVoice } from "./voice.js?v=16";
import { record, status, shuffle } from "./engine.js";
import {
  prepare,
  ballLimit,
  earnBalls,
  recruit,
  benchPartner,
  trainerTeam,
  wildTarget,
  catchChance,
  spelling,
  trainerPoint,
  credit,
  graduate,
  question,
  attack,
  validate,
} from "./battle.js";
import { load, persist, parse } from "./storage.js";
const app = document.querySelector("main");
const [config, words, dex, feet, types] = await Promise.all(
  ["adventure", "words", "dex", "feet", "types"].map(async (n) =>
    (await fetch("./config/" + n + ".json")).json(),
  ),
);
let save = load();
const migrating = !save.lineup || save.balls > ballLimit;
prepare(save, config);
const today = () => new Date().toLocaleDateString("sv-SE");
const levels = () => [[...words[0], ...save.extra], ...words.slice(1)];
if (migrating) persist(save);
const selectedWords = () => words[save.wordLevel - 1];
const team = () => save.lineup;
const gym = () => config.gyms[save.badges];
const leader = () => gym()?.leader || config.finals[save.final];
const escapeText = (w) =>
  String(w)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const $ = (id) => document.getElementById(id);
const on = (id, f) => {
  if ($(id)) $(id).onclick = f;
};
const img = (path, alt = "") => `<img alt="${alt}" src="assets/${path}.png">`;
const button = (id, label, disabled = false) =>
  `<button id="${id}" ${disabled ? "disabled" : ""}>${label}</button>`;
let timer;
function show(html, parent = false, back = home) {
  clearTimeout(timer);
  stopVoice();
  app.innerHTML = `<header>${back ? button("back", "‹ Back") : ""}${button("home", img("items/poke-ball") + ' Word Trainer <small class="version">v16</small>')}${button("parent", parent ? "Back to game" : "Parents")}</header>${html}`;
  on("home", home);
  on("back", back);
  on("parent", parent ? home : dashboard);
  window.scrollTo(0, 0);
}
const typing = (id) => types[dex[id]];
function home() {
  const ready = !gym() || save.charge >= config.activitiesPerGym;
  const busy = !!save.duel;
  const destination = gym()?.name || leader() || "Hall of Fame";
  const wild = save.wild;
  const trainer =
    ["youngster", "lass", "ace-trainer", "bug-catcher", "hiker"][
      save.trainerIndex ?? 0
    ] || "youngster";
  const face = leader()?.toLowerCase().replace(". ", "-");
  const cards = [
    ["wild", "Wild encounter", "Catch a Pokémon", "front/" + wild],
    [
      "trainer",
      "Trainer battle",
      "3 Pokémon · First to 3",
      "trainers/" + trainer,
    ],
    ["rocket", "Team Rocket", "Fill in the missing letter", "trainers/jessie"],
    ["centre", "Pokémon Centre", "Read aloud & heal", "characters/nurse-joy"],
    [
      "gym",
      gym() ? "Gym battle" : "League battle",
      leader()
        ? ready
          ? "Face " + leader()
          : save.charge + " / " + config.activitiesPerGym + " activities"
        : "Champion!",
      face ? "trainers/" + face : "characters/oak",
    ],
    [
      "replay",
      "Replay Gym",
      save.badges ? "Choose a leader" : "Win your first badge",
      "badges/" + config.gyms[Math.max(0, save.badges - 1)].badge,
    ],
  ];
  show(
    `<section class="map"><div class="location"><small>${gym() ? "GYM " + (save.badges + 1) + " / 8" : "POKÉMON LEAGUE"}</small><h1>${destination}</h1></div><div class="travellers">${img("characters/ash")}${img("front/25")}</div></section>
 <div class="case"><strong>Badges · ${save.badges}/8</strong><div class="badges">${config.gyms.map((g, i) => `<span class="${i >= save.badges ? "locked" : ""}">${img("badges/" + g.badge, g.badge)}</span>`).join("")}</div></div>
 ${busy ? button("resume", "Resume battle") : ""}
 <div class="activities">${cards.map(([id, name, desc, path]) => button(id, (id === "rocket" ? '<span class="duo">' + img(path) + img("trainers/james") + "</span>" : img(path)) + `<div>${name}<small>${desc}</small></div>`, id !== "centre" && (busy || (id === "replay" && !save.badges) || (id === "gym" && (!ready || !leader()))))).join("")}</div>
 <details class="stock"><summary>${img("items/poke-ball")} Poké Balls ${save.balls}/${ballLimit} · How to earn more</summary>
 <p>Finish a Centre session +2 · Win a trainer battle +3 · Beat Team Rocket +5 · Win a gym or League battle +10</p>
 <p>Your last ball always refills for free.</p></details>
 <div class="tools">${button("party", "My team")}${button("dex", "Pokédex  " + save.caught.length + "/151")}</div>
 <p>${busy ? "Resume your battle to fight or run." : !gym() ? "Keep practising anytime!" : ready ? "Gym ready!" : "Finish " + config.activitiesPerGym + " activities to unlock the gym. Repeats count!"}</p>`,
    false,
    null,
  );
  on("wild", () => select("wild", [wild]));
  on("trainer", () => select("trainer", trainerTeam(save.lastTeam)));
  on("rocket", () => select("rocket", [23, 109]));
  on("centre", centre);
  on("gym", () => select("gym", gym()?.team || config.finalTeams[save.final]));
  on("resume", () => battle(false));
  on("party", () => roster());
  on("replay", () => {
    const gyms = config.gyms.slice(0, save.badges);
    show(
      '<h1>Replay Gym</h1><p>Practice only · No new badges or prizes</p><div class="activities">' +
        gyms
          .map((g, i) =>
            button(
              "again" + i,
              img("badges/" + g.badge) +
                "<div>" +
                g.leader +
                "<small>" +
                g.name +
                "</small></div>",
            ),
          )
          .join("") +
        "</div>",
    );
    gyms.forEach((g, i) =>
      on("again" + i, () => select("replay", g.team, [], i)),
    );
  });
  on("dex", () => {
    show(
      `<h1>Pokédex</h1><div class="dex">${dex.map((n, i) => (i ? `<div>${save.caught.includes(i) ? img("front/" + i, n) + n : "#" + i + " ?"}</div>` : "")).join("")}</div>`,
    );
  });
}
function roster(incoming) {
  const partners = config.unlock[save.badges];
  const bench = save.caught.filter(
    (id) => !partners.includes(id) && !team().includes(id),
  );
  const originals = config.unlock
    .at(-1)
    .map((_, i) => {
      const badge = config.unlock.findIndex((row) => row[i]);
      const id = partners[i] ?? config.unlock[badge][i];
      const active = team().includes(id);
      const label = !partners[i] ? "Gym " + badge : active ? "On team" : "Add";
      return button(
        partners[i] && !active ? "add" + id : "original" + i,
        (partners[i]
          ? img("front/" + id) + dex[id]
          : `<img class="mystery" alt="Mystery partner" src="assets/front/${id}.png">???`) +
          "<small>" +
          label +
          "</small>",
        !partners[i] || active || !!save.duel,
      );
    })
    .join("");
  const card = (id, hp, action = "") =>
    img("front/" + id) +
    `<div>${dex[id]}<small>${typing(id).join(" / ")} · ${hp} HP</small>${action ? `<span class="team-action">${action}</span>` : ""}</div>`;
  show(
    `<h1>${incoming ? "Who should " + dex[incoming] + " replace?" : "My team · " + team().length + "/6"}</h1>
    ${incoming ? "" : `<h2>Original six</h2><div class="originals">${originals}</div><h2>Active team</h2>`}
    <div class="activities">${team()
      .map((id, i) =>
        button(
          "slot" + i,
          card(
            id,
            save.party[i],
            incoming ? "Swap" : team().length > 1 && !save.duel ? "Remove" : "",
          ),
          !!save.duel || (!incoming && team().length === 1),
        ),
      )
      .join("")}</div>
    ${incoming ? button("cancel", "Cancel") : save.duel ? "<p>Finish the battle to change your team.</p>" : bench.length ? `<h2>${team().length === 6 ? "Pokédex · Tap to swap" : "Pokédex · Tap to add"}</h2><div class="activities">${bench.map((id) => button("add" + id, card(id, save.reserveHP[id] ?? 100))).join("")}</div>` : "<p>Catch Pokémon to grow your team!</p>"}
    ${button("preview", "Preview evolution")}`,
    false,
    incoming ? () => roster() : home,
  );
  function add(id, slot) {
    recruit(save, id, slot);
    persist(save);
    roster();
  }
  on("cancel", () => roster());
  on("preview", () => evolution(4, 5, () => roster()));
  if (incoming)
    team().forEach((_, i) => on("slot" + i, () => add(incoming, i)));
  else {
    team().forEach((_, i) =>
      on("slot" + i, () => {
        if (save.duel) return;
        benchPartner(save, i);
        persist(save);
        roster();
      }),
    );
    [...partners, ...bench].forEach((id) =>
      on("add" + id, () => (team().length === 6 ? roster(id) : add(id))),
    );
  }
}

function select(mode, opponents, chosen = [], replayIndex) {
  const max =
    mode === "gym" || mode === "replay" || mode === "trainer"
      ? Math.min(3, team().length)
      : 1;
  const full = max > 1 && chosen.length === max;
  show(`<h1>Choose up to ${max}</h1>
  <p>${full ? "Tap a pick to remove it before adding another." : max > 1 ? "Your first pick starts the battle." : "Tap a partner to choose."}</p>
  <div class="activities picks">${team()
    .map((id, i) => {
      const order = chosen.indexOf(i) + 1;
      const disabled = !save.party[i] || (full && !order);
      return `<button id="pick${i}" aria-pressed="${order > 0}" ${disabled ? "disabled" : ""}>
      ${img("front/" + id)}
      <div>${dex[id]}<small>${typing(id).join(" / ")} · ${save.party[i] ? save.party[i] + " HP" : "Fainted"}</small>
      ${order ? `<span class="pick-order">✓ ${order}${order === 1 ? " · Lead" : ""}</span>` : ""}</div></button>`;
    })
    .join("")}</div>
 ${save.party.every((h) => !h) ? button("revive", "Emergency recovery") : ""}
 ${button("begin", "Start battle", !chosen.length)}`);
  on("revive", () => {
    save.party.fill(40);
    persist(save);
    select(mode, opponents, [], replayIndex);
  });
  team().forEach((_, i) =>
    on("pick" + i, () =>
      select(
        mode,
        opponents,
        chosen.includes(i)
          ? chosen.filter((j) => j !== i)
          : max === 1
            ? [i]
            : full
              ? chosen
              : [...chosen, i],
        replayIndex,
      ),
    ),
  );

  on("begin", () => {
    if (mode === "wild") save.wild = opponents[0];
    if (mode === "trainer") {
      save.lastTeam = [...opponents];
      save.trainerIndex = ((save.trainerIndex ?? 0) + 1) % 5;
    }
    save.duel = {
      mode,
      replayIndex,
      opponents: [...opponents],
      chosen,
      active: chosen[0],
      hp: 100,
      chain: 0,
      you: 0,
      them: 0,
    };
    persist(save);
    battle(false);
  });
}
function panel(id, hp, side) {
  return `<div class="hud ${side}"><div>${dex[id]} <small class="types">${typing(id).join(" / ")}</small></div><div class="track">HP <i><b style="width:${hp}%;background:${hp <= 30 ? "#e55551" : hp <= 50 ? "#f6bd43" : "#42cd92"}"></b></i></div><small>${hp} / 100</small></div>`;
}
function fighter(path, side) {
  const mirror = path.startsWith("back/") && feet[path + ".png"] == null;
  if (mirror) path = path.replace("back/", "front/");
  return `<div class="fighter ${side}"><img src="assets/${path}.png" style="transform:${mirror ? "scaleX(-1) " : ""}translateY(${((64 - feet[path + ".png"]) * 100) / 64}%)"></div>`;
}
function battle(fighting, message = "") {
  const b = save.duel;
  const mine = team()[b.active],
    foe = b.opponents[0];
  if (!save.party[b.active]) return swap();
  const wild = b.mode === "wild",
    rocket = b.mode === "rocket";
  const pool =
    selectedWords() ??
    words
      .slice(0, config.gyms[b.replayIndex]?.level || gym()?.level || 5)
      .flat();
  if (fighting && !b.prompt) {
    b.prompt = rocket
      ? spelling(pool, save.spelling, b.last)
      : question(pool, save.listen, b.last);
    persist(save);
  }
  const commands =
    button("fight", "Fight") +
    button("bag", "Potion · " + save.potions) +
    button("swap", "Pokémon") +
    button("run", "Run");
  const objective =
    b.mode === "trainer"
      ? `<div class="score"><b>You · ${b.you}</b> First to 3 <b>Trainer · ${b.them}</b></div>`
      : wild
        ? `<div class="score">Catch ${dex[foe]} before it faints!</div>`
        : rocket
          ? `<div class="score">Team Rocket · ${dex[foe]}</div>`
          : `<div class="score">${b.mode === "replay" ? "Replay · " + config.gyms[b.replayIndex].leader : leader()}</div>`;
  const action = wild
    ? !save.balls
      ? button("refill", "Out of Poké Balls! Read at the Centre for +2")
      : button(
          "throw",
          img("items/poke-ball") + " Throw Poké Ball ×" + save.balls,
        )
    : "";
  const hint =
    wild && save.balls > 0 && b.hp <= 30
      ? "It's weak! Throw now!"
      : fighting
        ? "Which word did you hear?"
        : "What will " + dex[mine] + " do?";
  show(`${objective}<section class="arena ${wild && save.balls > 0 && b.hp <= 30 ? "weak" : ""}"><div id="impact" role="status"></div><span class="ball">${wild ? img("items/poke-ball") : ""}</span>${panel(foe, b.hp, "enemy")}${fighter("front/" + foe, "far")}${fighter("back/" + mine, "near")}${panel(mine, save.party[b.active], "ally")}</section>
 <div class="console"><div class="dialog"><div id="message" role="status">${message || (rocket && fighting ? "Find the missing letter" : hint)}</div>
 ${fighting ? (rocket ? '<div class="mask">' + escapeText(b.prompt.mask) + "</div>" : "") + button("hear", "▶ Hear again") : ""}</div>
 <div class="moves ${fighting ? "words" : ""}">${fighting ? b.prompt.choices.map((w, i) => button("answer" + i, escapeText(w))).join("") : commands}</div></div><div class="actions">${action}${fighting ? button("menu", "‹ Back to battle menu") : ""}</div>`);
  on("refill", centre);
  on("throw", () => {
    if (!save.balls) return;
    stopVoice();
    app.querySelectorAll("button").forEach((el) => (el.disabled = true));
    const caught = Math.random() < catchChance(b.hp);
    save.balls--;
    app.querySelector(".arena").classList.add("throwing");
    $("message").textContent = "Go, Poké Ball!";
    if (caught) return finish(true, foe, true);
    persist(save);
    timer = setTimeout(() => battle(fighting, dex[foe] + " broke free!"), 1700);
  });
  $("back").textContent = fighting ? "‹ Back" : "‹ Camp";
  if (fighting) on("back", () => battle(false));
  on("fight", () => battle(true));
  on("menu", () => battle(false));
  on("swap", swap);
  on("run", () => {
    if (wild) wildTarget(save, true);
    save.duel = null;
    persist(save);
    home();
  });
  on("bag", () => {
    if (!save.potions || save.party[b.active] === 100)
      return battle(
        false,
        save.potions ? "Already at full HP!" : "No potions left.",
      );
    save.party[b.active] = Math.min(100, save.party[b.active] + 40);
    save.potions--;
    persist(save);
    battle(false, "Used a potion!");
  });
  if (!fighting) return;
  const replay = () =>
    playWord(b.prompt.word, () => {
      $("message").textContent = "Tap Hear again.";
    });
  on("hear", replay);
  replay();
  b.prompt.choices.forEach((w, i) =>
    on("answer" + i, () => {
      const correct = w === (rocket ? b.prompt.answer : b.prompt.word);
      stopVoice();
      app.querySelectorAll("button").forEach((el) => (el.disabled = true));
      record(
        rocket ? save.spelling : save.listen,
        b.prompt.word,
        correct,
        today(),
      );
      const match = correct
        ? matchup(typing(mine), typing(foe))
        : matchup(typing(foe), typing(mine));
      const { damage, critical } = attack(save, correct, match);
      const strong = match.scale > 1;
      const pause = strong ? 1850 : correct ? 950 : 1450;
      const impact = $("impact");
      impact.className = strong ? "super" : "normal-hit";
      impact.textContent = strong
        ? "It’s super effective!"
        : critical
          ? "Critical hit!"
          : match.scale < 1
            ? "Not very effective…"
            : correct
              ? "Great hit!"
              : "Try again!";
      $("message").textContent = correct
        ? (critical ? "Critical! " : "") + match.type + " · −" + damage + " HP"
        : "The word was " + b.prompt.word + ". −" + damage + " HP";
      const side = correct ? ".enemy" : ".ally";
      app.querySelector(side + " > small").textContent =
        (correct ? b.hp : save.party[b.active]) + " / 100";
      b.last = b.prompt.word;
      b.prompt = null;
      const target = app.querySelector(correct ? ".far" : ".near");
      target.classList.add("hit");
      app.querySelector(correct ? ".enemy b" : ".ally b").style.width =
        (correct ? b.hp : save.party[b.active]) + "%";
      let next = () => battle(true);
      if (b.mode === "trainer" && (!b.hp || !save.party[b.active])) {
        const scored = !b.hp;
        const result = trainerPoint(save, scored);
        if (result !== "continue")
          return finish(scored, scored ? foe : mine, false, pause);
        next = () =>
          battle(
            false,
            scored
              ? "You scored! Next up: " + dex[b.opponents[0]] + "!"
              : "Trainer scored! Go, " + dex[team()[b.active]] + "!",
          );
      } else if (!b.hp) {
        b.opponents.shift();
        if (!b.opponents.length) return finish(true, foe, false, pause);
        b.hp = 100;
        next = () => battle(false, "Here comes " + dex[b.opponents[0]] + "!");
      } else if (!save.party[b.active]) {
        if (!b.chosen.some((i) => save.party[i]))
          return finish(false, mine, false, pause);
        next = swap;
      }
      persist(save);
      timer = setTimeout(next, pause);
    }),
  );
}
function swap() {
  const b = save.duel;
  show(
    `<h1>${save.party[b.active] ? "Switch Pokémon" : "Your Pokémon fainted!"}</h1><div class="switch-list">${b.chosen.map((i) => button("swap" + i, img("front/" + team()[i]) + `<span>${dex[team()[i]]}${i === b.active && save.party[i] ? " · Active" : ""}<small>${save.party[i] ? save.party[i] + " HP" : "Fainted"}</small></span>`, !save.party[i])).join("")}</div>`,
  );
  if (save.party[b.active]) on("back", () => battle(false));
  b.chosen.forEach((i) =>
    on("swap" + i, () => {
      b.active = i;
      persist(save);
      battle(false);
    }),
  );
}
function evolution(from, to, back) {
  show(
    `<section class="evolve"><canvas id="spark" width="192" height="108"></canvas><h1 id="caption">${dex[from]} is evolving!</h1></section>${button("replay", "Replay")}${button("done", "Done")}`,
    false,
    back,
  );
  on("done", back);
  on("replay", () => evolution(from, to, back));
  animate($("spark"), from, to, () => {
    if (!$("caption")) return;
    $("caption").textContent = dex[from] + " evolved into " + dex[to] + "!";
  });
}
function finish(won, id, caught = false, pause = 680) {
  let change;
  const b = save.duel;
  let title = dex[id] + " fainted!",
    path = "front/" + id;
  const bonus = earnBalls(
    save,
    won ? { trainer: 3, gym: 10, rocket: 5 }[b.mode] || 0 : 0,
  );
  const retry = b.mode === "wild" && won && !caught;
  const replay = b.mode === "replay";
  if (!replay && b.mode !== "gym" && (!caught || b.last))
    credit(save, today(), config);
  if (replay)
    title = config.gyms[b.replayIndex].leader + (won ? " defeated!" : " wins!");
  else if (won) {
    title = "Battle won!";
    if (b.mode === "gym") {
      title = leader() + " defeated!";
      if (gym()) path = "badges/" + gym().badge;
      change = graduate(save, config);
    } else {
      if (retry) title = dex[id] + " fainted!";
      if (caught) {
        title = dex[id] + " caught!";
        if (!save.caught.includes(id)) save.caught.push(id);
      }
    }
    save.potions = Math.min(9, save.potions + 1);
  }
  wildTarget(save, true);
  save.duel = null;
  persist(save);
  let announcement = "";
  if (change) {
    const { id, old, out, alreadyActive } = change;
    const before = old || out;
    const message = old
      ? dex[old] + " evolved into " + dex[id] + "!"
      : alreadyActive
        ? dex[id] + " is now one of your original six!"
        : dex[id] + " joined your team!";
    announcement = `<article class="arrival"><div>${before ? img("front/" + before, dex[before]) + " → " : ""}${img("front/" + id, dex[id])}</div><strong>${message}</strong>${out ? `<p>${dex[out]} moved to the Pokédex. Swap back anytime in My Team.</p>` : ""}</article>`;
  }
  if (b.mode === "trainer")
    title = (won ? "You win! " : "Trainer wins! ") + b.you + " – " + b.them;
  const reward = () =>
    show(
      `<section class="reward">${img(path)}<h1>${title}</h1><p>${replay ? "Practice complete!" : won ? "You earned a potion." + (bonus ? " +" + bonus + (bonus === 1 ? " Poké Ball" : " Poké Balls") : "") : "Visit the Centre to heal. Your charge is safe."}</p>${retry ? button("retry", "Try " + dex[id] + " again") : ""}${announcement}${button("home2", "Back to camp")}</section>`,
    ) ||
    on("home2", home) ||
    on("retry", () => select("wild", [id], [b.active]));
  timer = setTimeout(
    () => (change?.old ? evolution(change.old, change.id, reward) : reward()),
    caught ? 1800 : pause,
  );
}
function centre() {
  const all = selectedWords() ?? levels().flat();
  const sizes = [...new Set([5, 10, all.length])].filter(
    (n) => n <= all.length,
  );
  show(
    `<h1>Read aloud${save.wordLevel ? " · Level " + save.wordLevel : ""}</h1>${sizes.map((n) => button("read" + n, n + " words")).join("")}`,
  );
  for (const n of sizes)
    on("read" + n, () => {
      const pool =
        selectedWords() ??
        (n === 5 ? words.slice(0, gym()?.level || 5).flat() : all);
      read(shuffle(pool).slice(0, n), [...save.party]);
    });
}
function dashboard() {
  const score = (stats) =>
    stats ? stats.correct + " / " + stats.attempts : "·";
  const all = selectedWords() ?? levels().flat();
  const mastery = (w) => status(save.listen[w], config.mastery);
  show(
    `<h1>Reading progress</h1><label>Practice words <select id="wordLevel"><option value="0">Automatic</option>${words.map((_, i) => `<option value="${i + 1}" ${save.wordLevel === i + 1 ? "selected" : ""}>Level ${i + 1} only</option>`).join("")}</select></label><p>Applies to battles, reading and this report. Automatic follows gym progress in battles and five-word sessions.</p><p>${save.day} activities credited • ${all.filter((w) => mastery(w) === "Mastered").length} of ${all.length} mastered by ear</p>
 <article><button id="heal">Heal All to Max</button><button id="read">Check reading aloud</button>
 <button id="export">Export save</button><button id="import">Import save</button><input type="file" hidden id="file" accept=".json">
 <p>Extra words appear in Automatic reading sessions of 10 or more and parent checks.</p><form><input required pattern="[A-Za-z]+" maxlength="24" placeholder="Read-aloud word" aria-label="New word"><button>Add word</button></form></article>
 <article><table><thead><tr><th>Word</th><th>Listening</th><th>Reading</th><th>Spelling</th><th>By ear</th></tr></thead><tbody>
 ${all.map((w) => `<tr><td>${words.flat().includes(w) ? `<button class="sample" data-word="${escapeText(w)}">▶ ${escapeText(w)}</button>` : escapeText(w)}</td><td>${score(save.listen[w])}</td><td>${score(save.reading[w])}</td><td>${score(save.spelling[w])}</td><td>${mastery(w)}</td></tr>`).join("")}</tbody></table></article>`,
    true,
  );
  $("wordLevel").onchange = (e) => {
    save.wordLevel = Number(e.target.value);
    if (save.duel) {
      save.duel.prompt = null;
    }
    persist(save);
    dashboard();
  };
  on("heal", () => {
    save.party.fill(100);
    save.reserveHP = {};
    persist(save);
    $("heal").textContent = "All healed · 100 HP";
  });
  app.querySelectorAll("[data-word]").forEach((button) => {
    button.onclick = () =>
      playWord(button.dataset.word, () =>
        alert("Unable to play this word. Try refreshing the page."),
      );
  });
  app.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const word = e.target.elements[0].value;
    if (
      levels()
        .flat()
        .some((w) => w.toLowerCase() === word.toLowerCase()) ||
      word in Object.prototype
    )
      return alert("Choose a different word");
    save.extra.push(word);
    persist(save);
    dashboard();
  };
  on("read", () => read(shuffle(all)));
  on("export", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(save, null, 2)], { type: "application/json" }),
    );
    a.download = "trainer-" + today() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  const file = document.querySelector("#file");
  on("import", () => file.click());
  file.onchange = async () => {
    try {
      const backup = validate(
        prepare(parse(await file.files[0].text()), config),
        config,
        words,
      );
      if (confirm("Replace current progress with this backup?")) {
        save = backup;
        persist(save);
        dashboard();
      }
    } catch {
      alert("Could not open this backup.");
    }
  };
}
function healingSummary(before, balls) {
  const gained = save.party.some((hp, i) => hp > before[i]);
  const title = gained
    ? "Pokémon healed!"
    : save.party.every((hp) => hp === 100)
      ? "Everyone’s at full HP!"
      : "Practice complete!";
  const cards = team()
    .map((id, i) => {
      const hp = save.party[i];
      const gain = hp - before[i];
      const note = gain
        ? "+" + gain + " HP"
        : hp === 100
          ? "Full HP"
          : "No change";
      return `<div class="patient" style="--delay:${i * 100}ms">
      ${img("front/" + id)}
      <div><strong>${dex[id]}</strong>
        <div class="recovery"><span style="--start:${before[i]}%;width:${hp}%"></span></div>
        <div class="hp-result"><span>${hp} / 100 HP</span><b>${note}</b></div>
      </div>
    </div>`;
    })
    .join("");
  show(`<section class="healing">
    <div class="joy">${img("characters/nurse-joy")}<h1>${title}</h1></div>
    <div class="patients">${cards}</div>
    <p>${img("items/poke-ball")} ${balls ? "+" + balls + (balls === 1 ? " Poké Ball" : " Poké Balls") : "Bag full"} · ${save.balls}/${ballLimit}</p>
    ${save.duel ? button("resume", "Resume battle") : ""} ${button("camp", "Back to camp")}
  </section>`);
  on("camp", home);
  on("resume", () => battle(false));
}

function read(queue, startingHP = null) {
  const atCentre = startingHP !== null;
  if (!queue.length && atCentre) {
    wildTarget(save, true);
    const balls = earnBalls(save, 2);
    credit(save, today(), config);
    persist(save);
    return healingSummary(startingHP, balls);
  }
  if (!queue.length) return dashboard();
  const word = queue.pop();
  show(
    `<p>Have your child read this word aloud.</p><article class="flash">${escapeText(word)}</article><button id="yes">Correct</button> <button id="no">Needs practice</button> <button id="stop">Done</button>`,
    !atCentre,
    atCentre ? centre : dashboard,
  );
  for (const id of ["yes", "no"])
    on(id, () => {
      if (atCentre && id === "yes")
        save.party = save.party.map((h) => Math.min(100, h + 20));
      record(save.reading, word, id === "yes", today());
      persist(save);
      read(queue, startingHP);
    });
  on("stop", atCentre ? home : dashboard);
}
home();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js");
