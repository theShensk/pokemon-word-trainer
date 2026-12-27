// Reuse one player so the first Start tap enables subsequent prompts on touch devices.
const player = new Audio();
let generation = 0;
export function stopVoice() {
  generation++;
  player.pause();
}
export function playWord(word, onError) {
  stopVoice();
  const current = generation;
  player.src = "./assets/voice/" + encodeURIComponent(word) + ".wav?v=15";
  player.play().catch(() => {
    if (generation === current) onError();
  });
}
