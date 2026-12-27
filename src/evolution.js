// The app and the exported preview use the same low-resolution animation.
export const width = 192,
  height = 108,
  duration = 5;
const clamp = (x) => Math.min(1, Math.max(0, x));
export function frame(t, first, last) {
  const out = new Uint8ClampedArray(width * height * 4);
  function dot(x, y, r, g, b) {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const p = (y * width + x) * 4;
    out[p] = r;
    out[p + 1] = g;
    out[p + 2] = b;
    out[p + 3] = 255;
  }
  const light = clamp((t - 1) / 1.7) * clamp((3.6 - t) / 0.55);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const dx = x - 96,
        dy = y - 54,
        r = Math.hypot(dx, dy);
      const beam = Math.sin(Math.atan2(dy, dx) * 14 + t * 1.3) > 0 ? 1 : 0;
      const glow = clamp(1 - r / 97) + 0.09 * beam + 0.65 * light;
      const ring = Math.abs(r - (((t * 34) % 37) + 17)) < 1 ? 25 : 0;
      dot(
        x,
        y,
        52 + 159 * glow + ring,
        142 + 123 * glow + ring,
        191 + 84 * glow,
      );
    }
  for (let i = 0; i < 48; i++) {
    const v = (i * 0.618 + t * 0.38) % 1;
    const r = t < 3 ? 105 * (1 - v) : v * 123;
    const a = i * 2.4 + t * 0.65;
    const x = Math.round(96 + r * Math.cos(a)),
      y = Math.round(54 + r * 0.65 * Math.sin(a));
    const s = 1 + Math.round(1.2 * Math.sin(v * Math.PI));
    for (let d = -s; d <= s; d++) {
      dot(x + d, y, 255, 255, 204);
      dot(x, y + d, 255, 255, 204);
    }
  }
  const sprite = t < 2.85 ? first : last;
  const scale =
    1.35 +
    0.055 * Math.sin(t * 5) -
    0.42 * light +
    0.33 * clamp(1 - Math.abs(t - 3.45) * 3);
  const shine = clamp((t - 1.2) / 0.8) * clamp((3.65 - t) / 0.6);
  for (let y = 0; y < 108; y++)
    for (let x = 0; x < 192; x++) {
      const sx = Math.floor(32 + (x - 96) / scale),
        sy = Math.floor(32 + (y - 54) / scale);
      if (sx < 0 || sx >= 64 || sy < 0 || sy >= 64) continue;
      const p = 4 * (sy * 64 + sx);
      if (sprite[p + 3])
        dot(
          x,
          y,
          ...[0, 1, 2].map((i) => sprite[p + i] * (1 - shine) + 255 * shine),
        );
    }
  return out;
}
export async function animate(canvas, from, to, done) {
  const ctx = canvas.getContext("2d");
  const sprites = await Promise.all(
    [from, to].map(async (id) => {
      const image = new Image();
      image.src = "assets/front/" + id + ".png";
      await image.decode();
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(image, 0, 0);
      return ctx.getImageData(0, 0, 64, 64).data;
    }),
  );
  const start = performance.now();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let previous = -1;
  function play(now) {
    if (!canvas.isConnected) return;
    const t = reduce ? duration : Math.min(duration, (now - start) / 1000);
    if (Math.floor(t * 24) !== previous) {
      previous = Math.floor(t * 24);
      ctx.putImageData(
        new ImageData(frame(t, ...sprites), width, height),
        0,
        0,
      );
    }
    if (t < duration) requestAnimationFrame(play);
    else done();
  }
  play(start);
}
