export function status(stats, rule) {
  if (!stats?.attempts) return "New";
  const accuracy = stats.correct / stats.attempts;
  if (
    stats.correct >= rule.correct &&
    stats.days.length >= rule.days &&
    accuracy >= rule.accuracy
  )
    return "Mastered";
  return accuracy < 0.6 ? "Needs practice" : "Learning";
}

export function record(log, word, correct, date) {
  const stats = (log[word] ??= { attempts: 0, correct: 0, days: [] });
  stats.attempts++;
  if (correct) {
    stats.correct++;
    if (!stats.days.includes(date)) stats.days.push(date);
  }
  stats.last = date;
}

export function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
