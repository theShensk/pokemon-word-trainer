// Each match-up contributes one step. Dual types can cancel or reinforce.
const chart = {
  Normal: [[], ["Steel", "Rock"], ["Ghost"]],
  Fire: [
    ["Grass", "Bug", "Ice", "Steel"],
    ["Fire", "Water", "Rock", "Dragon"],
  ],
  Electric: [["Flying", "Water"], ["Grass", "Electric", "Dragon"], ["Ground"]],
  Water: [
    ["Fire", "Ground", "Rock"],
    ["Water", "Grass", "Dragon"],
  ],
  Grass: [
    ["Ground", "Rock", "Water"],
    ["Grass", "Fire", "Flying", "Bug", "Poison", "Steel", "Dragon"],
  ],
  Flying: [
    ["Fighting", "Bug", "Grass"],
    ["Electric", "Rock", "Steel"],
  ],
  Fighting: [
    ["Normal", "Rock", "Steel", "Ice", "Dark"],
    ["Flying", "Poison", "Bug", "Psychic"],
    ["Ghost"],
  ],
  Poison: [["Grass"], ["Poison", "Ground", "Rock", "Ghost"], ["Steel"]],
  Ground: [
    ["Poison", "Steel", "Rock", "Fire", "Electric"],
    ["Bug", "Grass"],
    ["Flying"],
  ],
  Bug: [
    ["Grass", "Psychic", "Dark"],
    ["Fire", "Fighting", "Poison", "Flying", "Ghost", "Steel"],
  ],
  Rock: [
    ["Fire", "Ice", "Bug", "Flying"],
    ["Ground", "Fighting", "Steel"],
  ],
  Psychic: [["Poison", "Fighting"], ["Psychic", "Steel"], ["Dark"]],
  Ice: [
    ["Flying", "Grass", "Dragon", "Ground"],
    ["Water", "Fire", "Ice", "Steel"],
  ],
  Ghost: [["Ghost", "Psychic"], ["Dark", "Steel"], ["Normal"]],
  Dragon: [["Dragon"], ["Steel"]],
  Steel: [
    ["Ice", "Rock"],
    ["Fire", "Electric", "Steel", "Water"],
  ],
  Dark: [
    ["Ghost", "Psychic"],
    ["Dark", "Fighting", "Steel"],
  ],
};
export function matchup(attacker, defender) {
  const type =
    attacker.includes("Flying") && attacker[0] === "Normal"
      ? "Flying"
      : attacker[0];
  const [strong, resist, immune = []] = chart[type];
  // A weaker fallback keeps every question winnable, even with a solo starter.
  if (defender.some((d) => immune.includes(d)))
    return { type: "Fallback", scale: 0.65 };
  const steps = defender.reduce(
    (n, d) => n + Number(strong.includes(d)) - Number(resist.includes(d)),
    0,
  );
  return { type, scale: [0.6, 0.8, 1, 1.3, 1.55][2 + steps] };
}
export function rollDamage(base, match, random = Math.random) {
  return Math.round(base * match.scale * (0.85 + 0.3 * random()));
}
