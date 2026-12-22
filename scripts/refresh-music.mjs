#!/usr/bin/env node
/* refresh-music.mjs: rebuilds the data behind the RohanOS Music app (assets/js/os-music.js).

   Run from the repo root:   node scripts/refresh-music.mjs
   Needs Node 22+, Google Chrome and cwebp (brew install webp). No login, key or token.

   Reads only what any signed-out visitor can see: each public playlist's page and its embed page
   on open.spotify.com. Writes:
     assets/os/music/library.json           folders, playlists, songs, albums, artists
     assets/images/os/music/*.webp          covers and artist photos (resized, no metadata)

   The embed page lists at most 100 songs, so the songs come from the playlist page itself, opened
   in a signed-out, invisible Chrome with an empty profile and scrolled to the end.

   To add or drop a playlist, edit LIBRARY; its folders are the ones in Spotify. If any playlist
   fails to load, nothing is written.

   "Made for Me" is a snapshot: Spotify changes those mixes daily, so they are read once into
   scripts/made-for-me.json and reused. Delete that file to take a new snapshot.

   Liked Songs is private in Spotify, so this script cannot read it. scripts/liked-songs.json holds
   the song ids, newest first, read once from Rohan's own signed-in Spotify (null: a removed song).
   Details of new ids are looked up on the public song pages and kept there. This repo is public, so
   songs whose titles match HIDE_TITLE are dropped from that file and only counted, in "hidden". To
   load a new list, replace "ids" and "taken" and set "hidden" back to {"count":0,"ms":0}. */

import { mkdir, mkdtemp, copyFile, readFile, writeFile, rm, readdir } from "node:fs/promises";
import { rmSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";

const PROFILE = { name: "rohan_bpatel", id: "ybzvztkof25gx3q6z83ee5l19" };

// slug: the route (#music/<slug>), so keep it stable. Order here is the order in the app.
const LIBRARY = [
  { folder: "cultured vibes", items: [
    { slug: "frat-egal-lib", id: "6SwuTDAIdpagr0pHyix9Cl" },
    { slug: "jai-hind", id: "7K4JDaCalcRxJCHuToIiFY" },
    { slug: "the-american-mamaz", id: "2QBErvsVjHV4s0oALDJHXY" },
    { slug: "1-pac-2-pac", id: "20FFIBAKp0uKy9byziVrGA" },
    { slug: "guitar-licks-rock", id: "3fEQHGwBvhi3xIDhbitUlc" },
    { slug: "country-vibes", id: "62PBlXzJ8puADr3WUg9JSz" },
    { slug: "crazy-beat-drops", id: "2tjJnZ0rcPKcBbHO2Qv2xv" }
  ] },
  { folder: "Driving 🏎️", items: [
    { slug: "pop-on-the-road", id: "3x1kltjcDVEwP8VoxthzWJ" },
    { slug: "chill-rap", id: "3anN4F90HjTSSdesbkTV4q" },
    { slug: "house-beats-on-the-road", id: "6ulkXe0J3F22YVmmjiFXbY" },
    { slug: "chill-pop", id: "01F0wuHCINcuKesw8ZbxW7" },
    { slug: "hype-rap", id: "2bmYcQEVaIOPYSDCpQFQWA" },
    { slug: "french-rap-pop", id: "4YL2gaY8mTidw3Q3O7viGH" },
    { slug: "summer-vibes", id: "3Ng1v37BMZCmCsYtbnthHx" },
    { slug: "reggaeton", id: "3IUu0H5i41hSWMm3za1544" },
    { slug: "lock-in-focus", id: "4tmPNYA2eLZoYRX2OBqMME" },
    { slug: "night-sing", id: "7zfakqTOKYaW8acBHvDZyk" },
    { slug: "night-drive-focus", id: "2EVFQ5Z4Gm2cUF0Tz7qxus" },
    { slug: "old-school-rap", id: "77DUs0XaGmkaRtHdRQA7En" }
  ] },
  { folder: "Chill Music (Trap/RnB)", items: [
    { slug: "relaxed", id: "4W3E4mpxY9F5TI5nIBlTIx" },
    { slug: "the-den-list", id: "1xRJzZ0Sm3Qc4ijz8y3da9" },
    { slug: "study-rnb", id: "35uTWhweTV1snnGELYUxQf" }
  ] },
  { folder: "Latino/Reggae", items: [
    { slug: "fun-latino", id: "0wGhuI9t0tZWg0ng7uy9lg" },
    { slug: "brazil", id: "5tuJ2IkQ96mLScRGggaeas" },
    { slug: "reggae-beats", id: "0eMAnUrcHs95QCn0Lm8j77" }
  ] },
  { folder: "Upbeat Happy Pop 2010s", items: [
    { slug: "for-the-bois", id: "0acmTqTCHogvuH2Sy87f0W" },
    { slug: "pop-nostalgics", id: "5y6yDLyEuwUEAIc5q8J6y6" }
  ] },
  { folder: "Travel (PG 13)", items: [
    { slug: "buai-roadtrip", id: "0WqlFtcAEx4ewx0Ndl5x1o" },
    { slug: "downloads", id: "4hCK3MVHoMb4DUpc7G80n7" },
    { slug: "my-shazam-tracks", id: "0oVsCfo2GOSa7efRFFd3yT" },
    { slug: "random-stuff", id: "4KA8TDp1LqyZjir4rwSYIS" },
    { slug: "chamonix-23", id: "7fCDZPteD0tiJIzRYS62Y2" },
    { slug: "everyting", id: "1fyMQEd2QTXTawUxXBbKvG" },
    { slug: "rohan-for-the-road", id: "3u4QN9nCSasy91P2GBhhdl" },
    { slug: "road-trip", id: "3PTp07aCUbG6TKvptN7ZOt" }
  ] },
  { folder: "Rap + Hip-hop", items: [
    { slug: "trapped-in-2000s", id: "06kwHlzrRySfiwzZAKhxcU" },
    { slug: "og-rap", id: "5MSGCpJagd3NVnVk4UuxlF" }
  ] },
  { folder: "Made for Me", snapshot: true, items: [
    { slug: "repeat-rewind", id: "37i9dQZF1EpTbKEizxA0YK", by: "Spotify" },
    { slug: "discover-weekly", id: "37i9dQZEVXcDhcfw63FQDI", by: "Spotify" },
    { slug: "daily-mix-1", id: "37i9dQZF1E39grkYVpMZ5A", by: "Spotify" },
    { slug: "daily-mix-2", id: "37i9dQZF1E39dySGSgCuLl", by: "Spotify" },
    { slug: "daily-mix-6", id: "37i9dQZF1E38kcQJK5lG2Y", by: "Spotify" }
  ] }
];
const PLAYLISTS = LIBRARY.flatMap((n) => n.folder ? n.items.map((p) => ({ ...p, snapshot: n.snapshot })) : [n]);
const SNAPSHOT = "scripts/made-for-me.json";
const LIKED = "scripts/liked-songs.json";

// This is a public, professional site: songs whose titles match are left out of the lists.
const HIDE_TITLE = /f[u*]c?k|sh[i*]t|b[i*]tch|n[i1*]{1,2}[g*]{1,2}[ae]|n[i1]gg|pussy|\bdick\b|porn|stripper|striptease|percocet|\bhoes?\b|\bsex\b|cocaine|foufoune|putana|\bput[ae]\b|elle est bonne sa m|sientate en ese deo/i;

const TOP_ARTISTS = 12;
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT_JSON = "assets/os/music/library.json";
const OUT_IMG = "assets/images/os/music";
const SPOTIFY = "https://open.spotify.com";

const STAGE = await mkdtemp(path.join(tmpdir(), "rohanos-music-"));   // images wait here until all of them are ready

// However the run ends, leave no temp folder and no Chrome behind.
const leftovers = [STAGE];
let chromeProc = null;
process.on("exit", () => {
  if (chromeProc && chromeProc.exitCode === null) chromeProc.kill("SIGKILL");
  for (const dir of leftovers) try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch { /* the system clears temp folders */ }
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(1));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, type = "text") {
  for (let tries = 1; ; tries++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (r.status === 429 && tries < 5) {   // too many requests: wait at least a minute
        await r.body?.cancel();
        await sleep(Math.max(Number(r.headers.get("retry-after")) || 0, 60) * 1000);
        continue;
      }
      if (!r.ok) throw new Error(`${r.status} for ${url}`);
      return type === "text" ? await r.text() : Buffer.from(await r.arrayBuffer());
    } catch (err) {
      if (tries >= 5) throw err;
      await sleep(1000 * tries);
    }
  }
}

// Run fn over items, a few at a time.
async function pool(items, fn, size = 8) {
  const out = [], left = items.map((item, i) => [item, i]);
  await Promise.all(Array.from({ length: size }, async () => {
    for (let next; (next = left.shift());) out[next[1]] = await fn(next[0]);
  }));
  return out;
}

function entityOf(html, what) {
  const m = html.match(/__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  const e = m && JSON.parse(m[1])?.props?.pageProps?.state?.data?.entity;
  if (!e) throw new Error(`no public data for ${what} (private, removed, or Spotify changed its pages)`);
  return e;
}

function unescapeHtml(s) {
  const once = (t) => t.replace(/&#x2F;/g, "/").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  return once(once(s));                    // Spotify escapes descriptions twice
}

const meta = (html, name) => {
  const m = html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`));
  return m ? unescapeHtml(m[1]).trim() : "";
};

const slugify = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const hex = (c) => "#" + [c.red, c.green, c.blue].map((v) => v.toString(16).padStart(2, "0")).join("");
const idOf = (uri) => uri.split(":").pop();

async function image(url, name, size) {
  const tmp = path.join(STAGE, `${name}.src`);
  await writeFile(tmp, await get(url, "buffer"));
  try {
    execFileSync("cwebp", ["-quiet", "-metadata", "none", "-q", "80", "-resize", size, size, tmp, "-o", path.join(STAGE, `${name}.webp`)]);
  } finally {
    await rm(tmp, { force: true });
  }
  return `/${OUT_IMG}/${name}.webp`;
}

/* ── a signed-out Chrome, for the full song lists ── */

async function openChrome() {
  const profile = await mkdtemp(path.join(tmpdir(), "rohanos-chrome-"));
  leftovers.push(profile);
  const proc = chromeProc = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--window-size=1500,3000", "--mute-audio", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const address = await new Promise((done, fail) => {
    let said = "";
    proc.on("error", fail);
    proc.on("exit", () => fail(new Error("Chrome closed before it was ready")));
    proc.stderr.on("data", (d) => { said += d; const m = said.match(/ws:\/\/\S+/); if (m) done(m[0]); });
  });
  const socket = new WebSocket(address), waiting = new Map();
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  socket.onmessage = (e) => { const m = JSON.parse(e.data); if (waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } };
  socket.onclose = () => { for (const answer of waiting.values()) answer({ error: { message: "Chrome closed" } }); waiting.clear(); };
  let n = 0;
  const send = (method, params = {}, sessionId, limit = 30000) => new Promise((done, fail) => {
    const id = ++n, timer = setTimeout(() => { waiting.delete(id); fail(new Error(`${method}: no answer from Chrome`)); }, limit);
    waiting.set(id, (m) => { clearTimeout(timer); m.error ? fail(new Error(`${method}: ${m.error.message}`)) : done(m.result); });
    socket.send(JSON.stringify({ id: n, method, params, sessionId }));
  });
  return {
    async run(url, fn, ...args) {
      const { browserContextId } = await send("Target.createBrowserContext");
      const { targetId } = await send("Target.createTarget", { url, browserContextId, newWindow: true });
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      await sleep(1500);
      const r = await send("Runtime.evaluate", { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true }, sessionId, 240000)
        .finally(() => send("Target.disposeBrowserContext", { browserContextId }).catch(() => {}));
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async close() {
      const gone = new Promise((done) => proc.on("exit", done));
      send("Browser.close").catch(() => {});
      await Promise.race([gone, sleep(3000)]);
    }
  };
}

// Runs inside the playlist page: scroll the list to its end, keeping every row on the way past.
async function rowsOnPage(count) {
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const list = () => document.querySelector('[data-testid="playlist-tracklist"]');
  const rows = () => list() ? [...list().querySelectorAll('[data-testid="tracklist-row"]')] : [];
  const seen = new Map(), last = (href) => href.split("/").pop();
  for (let i = 0; i < 80 && !rows().length; i++) await pause(250);
  let still = 0, held = 0;
  while (seen.size < count && still < 14) {
    const before = seen.size;
    for (const row of rows()) {
      const at = Number(row.parentElement.getAttribute("aria-rowindex")) - 2;
      const track = row.querySelector('a[href^="/track/"]'), album = row.querySelector('a[href^="/album/"]');
      const src = (row.querySelector("img")?.src.match(/^https:\/\/i\.scdn\.co\/image\/([0-9a-z]+)$/) || [])[1] || "";
      const art = src && src.replace(/^ab67616d0000[0-9a-f]{4}|^/, (m) => m ? "" : "/");   // the album's hash, or "/" + an unusual address
      if (seen.get(at) && (seen.get(at)[4]?.[2] || !art)) continue;
      const time = (row.innerText.match(/(\d+(?::\d\d)+)\s*$/) || [, "0:0"])[1].split(":").reduce((t, n) => t * 60 + Number(n), 0);
      seen.set(at, track && [last(track.getAttribute("href")), track.innerText,
        [...row.querySelectorAll('a[href^="/artist/"]')].map((a) => [a.innerText, last(a.getAttribute("href"))]),
        time * 1000, album && [last(album.getAttribute("href")), album.innerText, art]]);
    }
    still = seen.size === before ? still + 1 : 0;
    // A row can be drawn before its link: give it a moment before moving on.
    if (held < 6 && [...seen.values()].slice(-60).includes(null)) { held++; await pause(200); continue; }
    held = 0;
    const shown = rows();
    if (shown.length) shown[shown.length - 1].scrollIntoView({ block: "start" });
    await pause(still ? 400 : 160);
  }
  return { reached: seen.size, songs: [...seen].sort((a, b) => a[0] - b[0]).map((r) => r[1]).filter((t) => t && t[1] && t[2].length) };   // removed tracks have no title
}

/* ── read everything first, so a failure leaves the current files alone ── */

const today = new Date().toLocaleDateString("en-CA");   // YYYY-MM-DD, local time
const old = await readFile(SNAPSHOT, "utf8").then(JSON.parse, () => null);
const snapshot = old || { playlists: {} };
let snapshotGrew = false;

let chrome;
async function fullList(p, count) {
  let why;
  for (let tries = 0; tries < 4; tries++) {
    try {                                    // Spotify sometimes reloads a page while it is being read
      const got = await chrome.run(`${SPOTIFY}/playlist/${p.id}`, rowsOnPage, count);
      if (got.reached >= count) return got.songs;
      why = `only ${got.reached} of ${count} songs loaded`;
    } catch (err) { why = err.message; }
  }
  throw new Error(`${p.slug}: ${why}`);
}

async function read(p) {
  const kept = p.snapshot && old && old.playlists[p.id];
  if (kept) return kept;
  const [embed, page] = [await get(`${SPOTIFY}/embed/playlist/${p.id}`), await get(`${SPOTIFY}/playlist/${p.id}`)];
  const entity = entityOf(embed, p.slug), desc = meta(page, "og:description");
  const count = Number(meta(page, "music:song_count"));
  if (!count) throw new Error(`no song count for ${p.slug}`);
  const raw = {
    name: entity.name.trim(),
    desc: /^(Playlist|Listen to Playlist) · /.test(desc) ? "" : desc,
    count,
    color: hex(entity.visualIdentity.backgroundBase),
    coverUrl: (entity.coverArt.sources.find((s) => s.width === 640) || entity.coverArt.sources[0]).url,
    songs: await fullList(p, count)
  };
  if (p.snapshot) { snapshot.playlists[p.id] = { taken: today, ...raw }; snapshotGrew = true; }
  return raw;
}

// Liked Songs: details for any id not looked up before.
const liked = JSON.parse(await readFile(LIKED, "utf8"));
const unknown = [...new Set(liked.ids)].filter((id) => id && !(id in liked.songs));
const saveLiked = () => {
  for (const [id, t] of Object.entries(liked.songs)) {
    if (t && HIDE_TITLE.test(t[1])) {
      const n = liked.ids.filter((i) => i === id).length;
      liked.hidden.count += n;
      liked.hidden.ms += n * t[3];
      liked.ids = liked.ids.filter((i) => i !== id);
      delete liked.songs[id];
    } else if (t && t[4] && HIDE_TITLE.test(t[4][1])) t[4] = null;   // the song stays, without its album
  }
  return writeFile(LIKED, JSON.stringify(liked) + "\n");
};
await pool(unknown, async (id) => {          // slowly, or Spotify refuses: about three songs a second
  const page = await get(`${SPOTIFY}/track/${id}`);
  const title = meta(page, "og:title"), ms = Number(meta(page, "music:duration")) * 1000;
  const about = meta(page, "og:description").split(" · ");     // artists · album · Song · year
  const albumId = meta(page, "music:album").split("/").pop(), albumName = about.slice(1, -2).join(" · ");
  const art = meta(page, "og:image").replace(/^https:\/\/i\.scdn\.co\/image\/(ab67616d0000[0-9a-f]{4})?/, (m, usual) => usual ? "" : "/");
  const ids = [...page.matchAll(/<meta (?:property|name)="music:musician" content="[^"]*\/artist\/(\w+)"/g)].map((m) => m[1]);
  let people = about[0].split(", ").map((name, i) => [name, ids[i]]);
  if (title && people.length !== ids.length)                   // a comma inside a name: ask the embed page
    people = entityOf(await get(`${SPOTIFY}/embed/track/${id}`), `song ${id}`).artists.map((a) => [a.name, idOf(a.uri)]);
  liked.songs[id] = title ? [id, title, people, ms, albumId && albumName ? [albumId, albumName, art] : null] : null;   // null: removed
  await sleep(300);
}, 2).finally(saveLiked);                    // kept even if a later step fails

chrome = await openChrome();
const playlists = await pool(PLAYLISTS, async (p) => {
  const raw = await read(p), shown = raw.songs.filter((t) => !HIDE_TITLE.test(t[1])), hidden = raw.songs.length - shown.length, gone = raw.count - raw.songs.length;
  console.log(`${raw.name}: ${raw.count} songs, ${shown.length} listed${hidden ? `, ${hidden} hidden by title` : ""}${gone ? `, ${gone} no longer on Spotify` : ""}`);
  return {
    slug: p.slug, id: p.id, name: raw.name, desc: raw.desc, count: raw.count,
    ms: raw.songs.reduce((n, t) => n + t[3], 0),
    ...(p.by && { by: p.by }), ...(p.snapshot && { taken: snapshot.playlists[p.id].taken }),
    color: raw.color, coverUrl: raw.coverUrl, tracks: shown
  };
}, 6).finally(() => chrome.close());

const likedAll = liked.ids.map((id) => id && liked.songs[id]).filter(Boolean);
const likedList = {
  count: liked.ids.length + liked.hidden.count, taken: liked.taken, ms: likedAll.reduce((n, t) => n + t[3], liked.hidden.ms),
  tracks: likedAll
};
console.log(`Liked Songs: ${likedList.count} songs, ${likedList.tracks.length} listed, ${liked.hidden.count} hidden by title, ${liked.ids.length - likedAll.length} no longer on Spotify, ${unknown.length} looked up`);

// Each song once, by title and artists: Spotify often has the same recording under several ids.
const songs = [], artists = [], albums = [], at = new Map(), who = new Map(), record = new Map(), named = new Map();
const fold = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019\u02bc]/g, "'").toLowerCase();
for (const p of [...playlists, likedList]) {
  p.tracks = [...new Set(p.tracks.map(([id, title, people, ms, album]) => {
    const key = fold([title, ...people.map((a) => a[0])].join("\n"));
    if (!at.has(key)) {
      const by = people.map(([name, artistId]) => {
        if (!who.has(artistId)) { who.set(artistId, artists.length); artists.push({ name, id: artistId, image: "", songs: 0 }); }
        artists[who.get(artistId)].songs++;
        return who.get(artistId);
      });
      at.set(key, songs.length);
      let on = -1;
      if (album && !HIDE_TITLE.test(album[1])) {
        const [albumId, name, art] = album, same = fold(name + "\n" + people[0][0]);
        if (!record.has(albumId)) {          // several releases of one album are one album here
          if (!named.has(same)) { named.set(same, albums.length); albums.push({ name, releases: new Map() }); }
          record.set(albumId, named.get(same));
        }
        on = record.get(albumId);
        const release = albums[on].releases.get(albumId) || { id: albumId, art: "", songs: 0 };
        release.songs++;
        release.art ||= art;
        albums[on].releases.set(albumId, release);
      }
      songs.push([id, title, by, ms, on]);
    }
    return at.get(key);
  }))];
}

// An album goes by its release with the most songs here.
const main = (a) => [...a.releases.values()].sort((x, y) => !!y.art - !!x.art || y.songs - x.songs)[0];

// Photos for the artists on the most songs.
const top = [...artists].sort((a, b) => b.songs - a.songs || a.name.localeCompare(b.name)).slice(0, TOP_ARTISTS);
await pool(top, async (a) => { a.imageUrl = meta(await get(`${SPOTIFY}/artist/${a.id}`), "og:image"); });

/* ── write: images are all ready before anything in the repo changes ── */

await pool(playlists, async (p) => { p.cover = await image(p.coverUrl, p.slug, 480); delete p.coverUrl; });
await pool(top, async (a) => { if (a.imageUrl) a.image = await image(a.imageUrl, `artist-${slugify(a.name)}`, 320); });
await mkdir(OUT_IMG, { recursive: true });
await mkdir(path.dirname(OUT_JSON), { recursive: true });
const keep = new Set((await readdir(STAGE)).filter((f) => f.endsWith(".webp")));
for (const f of keep) await copyFile(path.join(STAGE, f), path.join(OUT_IMG, f));
const out = {
  updated: today, profile: PROFILE,
  artists: artists.map((a) => [a.name, a.id, a.image]), albums: albums.map((a) => [a.name, main(a).id, main(a).art]), songs, playlists,
  liked: likedList, tree: LIBRARY.map((n) => n.folder ? { folder: n.folder, items: n.items.map((p) => p.slug) } : n.slug)
};
await writeFile(OUT_JSON, JSON.stringify(out) + "\n");
if (snapshotGrew) await writeFile(SNAPSHOT, JSON.stringify(snapshot) + "\n");
for (const f of await readdir(OUT_IMG)) if (f.endsWith(".webp") && !keep.has(f)) await rm(path.join(OUT_IMG, f));
console.log(`Wrote ${OUT_JSON}: ${playlists.length} playlists, ${songs.length} different songs, ${albums.length} albums, ${artists.length} artists.`);
