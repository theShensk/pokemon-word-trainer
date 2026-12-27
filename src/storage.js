const key = "word-trainer.v1";
export const fresh = () => ({
  version: 1,
  day: 0,
  listen: {},
  reading: {},
  extra: [],
  last: "",
  session: null,
});
export function parse(raw) {
  const s = JSON.parse(raw);
  if (
    s?.version !== 1 ||
    !Number.isSafeInteger(s.day) ||
    s.day < 0 ||
    !Array.isArray(s.extra) ||
    !s.extra.every((w) => typeof w === "string" && /^[a-z]+$/i.test(w))
  )
    throw Error("Invalid backup");
  for (const log of [s.listen, s.reading]) {
    for (const stat of Object.values(log)) {
      if (
        !Array.isArray(stat.days) ||
        typeof stat.last !== "string" ||
        !Number.isInteger(stat.attempts) ||
        !Number.isInteger(stat.correct)
      )
        throw Error("Invalid statistics");
    }
  }
  if (
    s.session &&
    !s.session.steps?.[s.session.index]?.choices?.every(
      (w) => typeof w === "string",
    )
  )
    throw Error("Invalid session");
  return s;
}
export function load() {
  const raw = localStorage.getItem(key);
  return raw ? parse(raw) : fresh();
}
export function persist(save) {
  try {
    const previous = localStorage.getItem(key);
    if (previous) localStorage.setItem(key + ".previous", previous);
    localStorage.setItem(key, JSON.stringify(save));
  } catch {
    alert(
      "This device could not save progress. Export a backup before closing.",
    );
  }
}
