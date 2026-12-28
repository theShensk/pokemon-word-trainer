import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import feet from "../config/feet.json" with { type: "json" };
import images from "../config/images.json" with { type: "json" };

test("all 151 back sprites have valid PNG dimensions, alignment, and offline manifest entries", async () => {
  assert.equal(new Set(images).size, images.length);
  assert.equal(images.filter((path) => path.startsWith("./assets/back/")).length, 151);
  for (let id = 1; id <= 151; id++) {
    const path = "back/" + id + ".png";
    const png = await readFile(new URL("../assets/" + path, import.meta.url));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(png.readUInt32BE(16), 64);
    assert.equal(png.readUInt32BE(20), 64);
    assert(Number.isInteger(feet[path]) && feet[path] > 0 && feet[path] <= 64, path);
    assert(images.includes("./assets/" + path), path);
  }
});

test("service worker pre-caches every back sprite and serves it offline", async () => {
  const { runInNewContext } = await import("node:vm");
  const base = "https://example.test/pokemon-word-trainer/";
  const files = new Map();
  const absolute = (path) => new URL(path, base).href;
  const cache = {
    async addAll(paths) {
      for (const path of paths) {
        const url = new URL(path, base);
        const local = decodeURIComponent(url.pathname.slice(new URL(base).pathname.length)) || "index.html";
        files.set(url.href, new Response(await readFile(new URL("../" + local, import.meta.url))));
      }
    },
    async match(path) {
      return files.get(absolute(path))?.clone();
    },
  };
  const self = { registration: { scope: base } };
  runInNewContext(await readFile(new URL("../sw.js", import.meta.url), "utf8"), {
    self,
    caches: { open: async () => cache },
    fetch: async () => { throw Error("offline"); },
    Response,
  });
  let installed;
  self.oninstall({ waitUntil: (promise) => { installed = promise; } });
  await installed;
  for (let id = 1; id <= 151; id++) {
    const path = "assets/back/" + id + ".png";
    let response;
    self.onfetch({
      request: { method: "GET", url: absolute(path) },
      respondWith: (promise) => { response = promise; },
    });
    assert.deepEqual(Buffer.from(await (await response).arrayBuffer()), await readFile(new URL("../" + path, import.meta.url)));
  }
});
