const cacheName = "word-trainer-v17";
const files = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./style.css?v=17",
  "./config/adventure.json",
  "./config/words.json",
  "./src/app.js?v=17",
  "./src/engine.js",
  "./src/storage.js",
  "./src/voice.js?v=17",
  "./assets/icon.png",
  "./assets/valley.svg",
  "./src/battle.js",
  "./src/damage.js",
  "./config/types.json",
  "./src/evolution.js",
  "./assets/panorama.svg",
  "./config/dex.json",
  "./config/feet.json",
  "./config/images.json",
];

self.oninstall = (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(files);
      const images = await (await cache.match("./config/images.json")).json();
      for (let i = 0; i < images.length; i += 20)
        await cache.addAll(images.slice(i, i + 20));
      const words = await (await cache.match("./config/words.json")).json();
      await cache.addAll(
        words.flat().map((word) => "./assets/voice/" + word + ".wav?v=17"),
      );
    })(),
  );

// Safari can request a short byte range before playing a WAV.
async function respond(request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request.url);
  if (!cached) return fetch(request);
  if (!request.url.includes("/assets/voice/")) {
    try {
      return await fetch(request);
    } catch {
      return cached;
    }
  }
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get("Range") || "");
  if (!range) return cached;
  const bytes = await cached.arrayBuffer();
  const start = Number(range[1]),
    end = Math.min(
      Number(range[2] || bytes.byteLength - 1),
      bytes.byteLength - 1,
    );
  if (start > end) return new Response(null, { status: 416 });
  return new Response(bytes.slice(start, end + 1), {
    status: 206,
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Type": "audio/wav",
      "Content-Length": String(end - start + 1),
      "Content-Range": "bytes " + start + "-" + end + "/" + bytes.byteLength,
    },
  });
}
self.onfetch = (event) => {
  if (
    event.request.method === "GET" &&
    event.request.url.startsWith(self.registration.scope)
  )
    event.respondWith(respond(event.request));
};
