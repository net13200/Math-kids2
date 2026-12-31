/* The recorded voice in a real browser (Chromium; WebKit too when it is installed).
 * Run: node tests/voice-e2e.js
 * Checks: a line plays from the clips after the first tap, a new line stops the
 * old one, it speaks offline, and listen.html shows a new clip after an update.
 * The device voice is a fake that only records, so any line it says is a clip
 * that did not play. */
const pw = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404), res.end();
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, () => r(server)));
}

const SPY = () => {
  window.__device = [];
  window.__played = [];
  const synth = {
    getVoices: () => [{ name: "Test Hebrew", lang: "he-IL", localService: true }],
    addEventListener() {},
    cancel() {},
    speak(u) {
      if (u.text.trim()) window.__device.push(u.text);
      setTimeout(() => u.onend && u.onend(), 15);
    },
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth });
  window.SpeechSynthesisUtterance = class {
    constructor(t) {
      this.text = t;
    }
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this.src.startsWith("blob:")) window.__played.push(this.src);
    return play.call(this);
  };
};

let failures = 0;
const check = (ok, msg) => (ok ? console.log("  ✓ " + msg) : (failures++, console.log("  ✗ " + msg)));

async function run(type, url) {
  console.log(type);
  const browser = await pw[type].launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(SPY);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto(url);
  await page.waitForSelector(".welcome", { timeout: 15000 });
  await page.click("#go");
  await page.fill("#name", "נועם");
  await page.click("#save");
  await page.waitForSelector(".screen.home");
  await page.waitForFunction(() => window.__played.length > 0, null, { timeout: 15000 }).catch(() => {});
  check((await page.evaluate(() => window.__played.length)) > 0, "the greeting plays from the clips after the first tap");
  check((await page.evaluate(() => window.__device.length)) === 0, "the device voice said nothing");

  const r = await page.evaluate(async () => {
    const tip = App.data.TOPICS[0].levels[4].tip;
    const first = App.audio.say([{ text: tip }]);
    await new Promise((r) => setTimeout(r, 400));
    const second = await App.audio.say([{ text: "יָפֶה מְאוֹד!" }]);
    return [await first, second];
  });
  check(r[0] === false && r[1] === true, `a new line stops the old one (${r})`);

  // Offline: wait until the packs are kept, then reload without a network.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(
    async () => {
      const list = await (await fetch("voice/clips.json")).json();
      const keys = await (await caches.open("hebrew-voice")).keys();
      return Object.values(list.packs).every((f) => keys.some((k) => k.url.endsWith("/" + f)));
    },
    null,
    { timeout: 20000, polling: 300 }
  );
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector(".screen.home", { timeout: 15000 });
  const off = await page.evaluate(async () => {
    window.__played = [];
    const ok = await App.audio.say([{ text: "כַּמָּה זֶה" }, { text: App.num.words(708) }, { text: "פָּחוֹת" }, { text: App.num.words(419) + "?" }]);
    return [ok, window.__played.length, window.__device.length];
  });
  check(off[0] === true && off[1] === 1 && off[2] === 0, `a question with numbers is said from the clips offline (${off})`);
  await context.setOffline(false);

  // listen.html after an update: a line that is new since the last visit comes first.
  await page.goto(url + "listen.html");
  await page.waitForSelector("details");
  const before = await page.$$eval(".line", (l) => l.length);
  const fresh = (JSON.parse(fs.readFileSync(path.join(ROOT, "voice/clips.json"), "utf8")).fresh || []).length;
  if (fresh) {
    const top = await page.$eval("details", (d) => [d.querySelector("summary").textContent, d.querySelectorAll(".line").length]);
    check(top[0].includes("תוקן או חדש") && top[1] === fresh, `on a first visit, the lines the last recording changed come first (${top[1]} of ${fresh})`);
  }
  await page.route(/voice\/clips\.json\?now/, async (route) => {
    const res = await route.fetch();
    const list = await res.json();
    const [k] = Object.keys(list.clips);
    list.clips["שׁוּרָה חֲדָשָׁה"] = [...list.clips[k].slice(0, 3), "new00000"];
    route.fulfill({ response: res, json: list });
  });
  await page.reload();
  await page.waitForSelector("details");
  const first = await page.$eval("details summary", (s) => s.textContent);
  const lines = await page.$$eval(".line", (l) => l.length);
  check(first.includes("תוקן או חדש") && lines === before + 1, `listen.html shows the new clip first (${lines - before} new)`);

  check(errors.length === 0, "no errors in the console" + (errors.length ? ": " + errors.join(" | ") : ""));
  await browser.close();
}

(async () => {
  const server = await serve();
  const url = `http://localhost:${server.address().port}/`;
  for (const type of ["chromium", "webkit"]) {
    try {
      await run(type, url);
    } catch (e) {
      if (type === "webkit" && /Executable doesn't exist|browserType.launch/.test(String(e))) console.log("webkit: not installed here, skipped");
      else (failures++, console.log("  ✗ " + type + ": " + e.message));
    }
  }
  server.close();
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
})();
