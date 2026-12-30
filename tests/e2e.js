/* End-to-end check in a phone-sized browser.
 * Run: node tests/e2e.js   (screenshots go to tests/shots/)
 *
 * The recorded clips are hidden (tests/voice-e2e.js checks those), so the
 * player falls back to the device voice, and speechSynthesis is replaced by a
 * fake that "speaks" for ~15ms and records what was said: the run is fast and
 * the spoken text can be checked. */
const { chromium, devices } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SHOTS = path.join(__dirname, "shots");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

function serve() {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      return res.end("not found");
    }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, () => r(server)));
}

const FAKE_SPEECH = () => {
  window.__said = [];
  class U {
    constructor(text) {
      this.text = text;
    }
  }
  const synth = {
    getVoices: () => [{ name: "Test Hebrew", lang: "he-IL", localService: true }],
    addEventListener() {},
    cancel() {
      clearTimeout(this.t);
    },
    speak(u) {
      if (u.text.trim()) window.__said.push(u.text);
      this.t = setTimeout(() => u.onend && u.onend(), 15);
    },
  };
  Object.defineProperty(window, "speechSynthesis", { value: synth });
  window.SpeechSynthesisUtterance = U;
};

let failures = 0;
function check(cond, msg) {
  if (cond) console.log("  ✓ " + msg);
  else {
    failures++;
    console.log("  ✗ " + msg);
  }
}

const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + ".png") });

// The taps and keys that solve the exercise on the board, the way a child would:
// carries / borrows first, then the digits from the ones; the last column of an
// addition takes its whole sum.
async function plan(page, marks = true) {
  return page.evaluate((marks) => {
    const b = document.querySelector("#board .board");
    const q = { t: b.dataset.t, a: Number(b.dataset.a), b: Number(b.dataset.b) };
    const c = App.gen.columns(q);
    const taps = [];
    const keys = [];
    if (q.t === "add") {
      if (marks) for (let i = 1; i < c.n; i++) if (c.carry[i]) taps.push(`[data-carry="${i}"]`);
      const s = String(c.value);
      for (let i = 0; i < c.n - 1; i++) keys.push(s[s.length - 1 - i]);
      keys.push(...s.slice(0, s.length - (c.n - 1)).split(""));
    } else {
      if (marks) c.steps.filter((x) => x.type === "lend").forEach((x) => taps.push(`[data-top="${x.from}"]`));
      c.res.forEach((d) => keys.push(String(d)));
    }
    return { q, taps, keys, answer: c.value };
  }, marks);
}

async function solve(page, marks = true) {
  const p = await plan(page, marks);
  for (const sel of p.taps) await page.click("#board " + sel);
  for (const k of p.keys) await page.click(`.key[data-k="${k}"]`);
  await page.click('.key[data-k="ok"]');
  return p;
}

async function waitIdle(page) {
  await page.waitForFunction(() => !document.querySelector(".guide.talking"), null, { timeout: 20000 }).catch(() => {});
}

// Plays whatever screen is up until the session ends. Returns what was seen.
async function playSession(page, opts = {}) {
  const seen = { intros: 0, exercises: 0, games: [], noMarks: 0 };
  for (let step = 0; step < 80; step++) {
    await page.waitForTimeout(120);
    if (await page.$(".screen.end")) return seen;
    if (await page.$(".intro")) {
      await page.waitForSelector("#go:not([hidden])", { timeout: 30000 });
      if (!seen.intros && opts.shots) await shot(page, "intro");
      seen.intros++;
      await page.click("#go");
      continue;
    }
    if (await page.$(".m-items")) {
      if (!seen.games.includes("match")) {
        seen.games.push("match");
        if (opts.shots) await shot(page, "game-match");
      }
      const pending = await page.$(".m-item.pending");
      if (pending) {
        const ans = await pending.$eval(".m-ans", (e) => e.textContent.trim());
        const targets = await page.$$(".m-target:not(:disabled)");
        for (const t of targets) {
          if ((await t.$eval(".m-num", (e) => e.textContent.trim())) === ans) {
            await t.click();
            break;
          }
        }
        continue;
      }
      const item = await page.$(".m-item:not(:disabled):not(.done)");
      if (item) await item.click();
      continue;
    }
    if (await page.$(".ladder")) {
      if (!seen.games.includes("ladder")) {
        seen.games.push("ladder");
        if (opts.shots) await shot(page, "game-ladder");
      }
      const go = await page.$(".ladder #go:not([hidden])");
      if (go) await go.click();
      continue;
    }
    if (await page.$(".pyramid")) {
      if (!seen.games.includes("pyramid")) {
        seen.games.push("pyramid");
        if (opts.shots) await shot(page, "game-pyramid");
      }
      const go = await page.$(".pyramid #go:not([hidden])");
      if (go) await go.click();
      continue;
    }
    if (await page.$("#next")) {
      await page.click("#next");
      continue;
    }
    if (await page.$("#board .board") && (await page.$(".keypad"))) {
      const solved = await page.$("#board .board.solved");
      if (solved) continue;
      await waitIdle(page);
      seen.exercises++;
      await solve(page, opts.marks !== false);
      if (opts.marks === false) seen.noMarks++;
      continue;
    }
  }
  return seen;
}

async function enterParent(page) {
  const lock = await page.$("#lock");
  const box = await lock.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1350);
  await page.mouse.up();
  await page.waitForSelector(".gate");
  const [a, b] = (await page.textContent(".gate .q")).match(/\d+/g).map(Number);
  for (const ch of String(a * b)) await page.click(`.key[data-k="${ch}"]`);
  await page.click('.key[data-k="✓"]');
  await page.waitForSelector(".dash");
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await serve();
  const url = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ ...devices["iPhone 12 Pro"] });
  await context.addInitScript(FAKE_SPEECH);
  await context.route(/\/voice\/clips\.json/, (r) => r.fulfill({ contentType: "application/json", body: '{"packs":{},"clips":{}}' }));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  console.log("First run");
  await page.goto(url);
  await page.waitForSelector(".welcome", { timeout: 10000 });
  await shot(page, "welcome");
  await page.click("#go");
  await page.fill("#name", "נועם");
  await page.click("#save");
  await page.waitForSelector(".screen.home");
  await page.waitForTimeout(600);
  await shot(page, "home");
  const greet = await page.evaluate(() => window.__said.join(" "));
  check(greet.includes("שָׁלוֹם") && !greet.includes("נועם"), "the car greets the child, without saying the typed name");

  console.log("Session 1: addition level 1, with the introduction");
  await page.click("#play");
  await page.waitForSelector(".intro");
  await page.waitForTimeout(2500);
  await shot(page, "intro-playing");
  const s1 = await playSession(page, { shots: true });
  check(s1.intros >= 1, `the "הֲיָדַעְתָּ?" comes before the first exercise (${s1.intros})`);
  check(s1.exercises >= 6, `six or more exercises were solved (${s1.exercises})`);
  check(s1.games.length === 1, `a game round ended the session (${s1.games})`);
  await page.waitForTimeout(1500);
  await shot(page, "end");
  check((await page.$$(".new-stickers .sticker")).length >= 1, "a sticker at the end of the session");
  const said = await page.evaluate(() => window.__said.join(" | "));
  check(said.includes("הֲיָדַעְתָּ"), "the introduction is spoken");
  check(said.includes("כַּמָּה זֶה"), "exercises are read aloud");

  console.log("Parent area: turn subtraction to the borrow-through-zero level");
  await page.click("#home");
  await page.waitForSelector(".screen.home");
  await enterParent(page);
  await shot(page, "parent");
  for (let i = 0; i < 5; i++) await page.click('[data-lvup="sub"]');
  await page.click('[data-toggle="add"]');
  const lvText = await page.$$eval(".topic", (els) => els.map((e) => e.querySelector(".lv-line").textContent));
  check(lvText[1].includes("רמה 6"), "subtraction raised to level 6: " + lvText[1]);
  await page.screenshot({ path: path.join(SHOTS, "parent-full.png"), fullPage: true });

  console.log("Session 2: borrowing through a zero, a mistake, and the walk-through");
  await page.click("#back");
  await page.waitForSelector(".screen.home");
  await page.click("#play");
  await page.waitForSelector(".intro");
  await page.waitForSelector("#go:not([hidden])", { timeout: 40000 });
  await shot(page, "intro-sub6");
  await page.click("#go");
  await page.waitForSelector("#board .board");
  await waitIdle(page);
  await shot(page, "exercise-sub");

  // A zero cannot give: the guide says to borrow from its left first.
  const p0 = await plan(page);
  const zeroCol = await page.evaluate(() => {
    const b = document.querySelector("#board .board");
    const c = App.gen.columns({ t: "sub", a: Number(b.dataset.a), b: Number(b.dataset.b) });
    return c.A.findIndex((d, i) => i > 0 && d === 0);
  });
  check(zeroCol > 0 || p0.q.a % 100 >= 10, `exercise ${p0.q.a} − ${p0.q.b}`);
  if (zeroCol > 0) {
    await page.click(`#board [data-top="${zeroCol}"]`);
    await page.waitForTimeout(300);
    check((await page.evaluate(() => window.__said.slice(-3).join(" "))).includes("בָּאֶפֶס אֵין"), "tapping a zero explains that it cannot give");
  }
  // Borrow correctly, then type the wrong digits in the ones column.
  for (const sel of p0.taps) await page.click("#board " + sel);
  await shot(page, "exercise-sub-borrowed");
  const newVals = await page.$$eval("#board .newval", (els) => els.map((e) => e.textContent));
  check(newVals.length >= 2, `the borrowed digits show their new values (${newVals})`);
  const wrongOnes = (Number(p0.keys[0]) + 1) % 10;
  await page.click(`.key[data-k="${wrongOnes}"]`);
  await page.click('.key[data-k="ok"]');
  await page.waitForSelector(".cell.bad");
  check(!(await page.$eval("#visual", (e) => e.hidden)), "the blocks appear after the first mistake");
  await waitIdle(page);
  await shot(page, "exercise-mistake");
  await page.click(`.key[data-k="${wrongOnes}"]`);
  await page.click('.key[data-k="ok"]');
  await page.waitForSelector("#next", { timeout: 40000 });
  await shot(page, "exercise-walkthrough");
  check((await page.$$("#board .board.solved")).length === 1, "the walk-through ends with the solved board");
  await page.click("#next");
  const s2 = await playSession(page, { shots: true });
  check(s2.exercises >= 6, `the rest of session 2 was solved, the missed one came back (${s2.exercises})`);

  console.log("Session 3: right answers without writing the borrows");
  await page.click("#home");
  await page.waitForSelector(".screen.home");
  await page.click("#play");
  await page.waitForSelector("#board .board");
  await waitIdle(page);
  await solve(page, false);
  await page.waitForSelector("#next", { timeout: 20000 });
  check((await page.evaluate(() => window.__said.slice(-2).join(" "))).includes("רְשֹׁם גַּם אֶת הַהֲמָרָה"), "a right answer without the borrows gets a reminder");
  await shot(page, "exercise-no-marks");
  await page.click("#next");
  await playSession(page);

  console.log("Parent area shows the week");
  await page.click("#home");
  await page.waitForSelector(".screen.home");
  await enterParent(page);
  const kinds = await page.textContent(".kinds").catch(() => "");
  check(kinds.includes("בלי לרשום את ההמרה"), "the week lists answers without the borrows");
  await page.click("#back");

  console.log("Session 4: addition with carrying, and the pyramid");
  await enterParent(page);
  await page.click('[data-toggle="add"]');
  await page.click('[data-toggle="sub"]');
  for (let i = 0; i < 4; i++) await page.click('[data-lvup="add"]');
  await page.click("#back");
  await page.waitForSelector(".screen.home");
  await page.click("#play");
  await page.waitForSelector(".intro");
  await page.waitForSelector("#go:not([hidden])", { timeout: 40000 });
  await shot(page, "intro-add5");
  await page.click("#go");
  await page.waitForSelector("#board .board");
  await waitIdle(page);
  const pa = await plan(page);
  await shot(page, "exercise-add");
  for (const sel of pa.taps) await page.click("#board " + sel);
  await page.click(`.key[data-k="${pa.keys[0]}"]`);
  await shot(page, "exercise-add-carry");
  for (const k of pa.keys.slice(1)) await page.click(`.key[data-k="${k}"]`);
  await page.click('.key[data-k="ok"]');
  const s4 = await playSession(page, { shots: true });
  check(s4.games.includes("pyramid"), `the pyramid came up (${s4.games})`);
  await page.click("#home");
  await page.waitForSelector(".screen.home");

  console.log("Offline");
  await page.waitForSelector(".screen.home");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector(".screen.home", { timeout: 15000 });
  check(true, "the app reloads without a network");
  await context.setOffline(false);

  check(errors.length === 0, "no errors in the console" + (errors.length ? ": " + errors.join(" / ") : ""));
  await browser.close();
  server.close();
  console.log(failures ? `\n${failures} failed` : "\nall passed");
  process.exit(failures ? 1 : 0);
})();
