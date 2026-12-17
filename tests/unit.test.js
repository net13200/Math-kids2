/* Unit tests: Hebrew number words, the generator and the column method.
 * Run: node --test tests/ */
const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load");

// Values from the app's context compare as plain data.
const plain = (x) => JSON.parse(JSON.stringify(x));

const App = load(["data.js", "numbers.js", "gen.js"]);
const { words, withVav } = App.num;
const G = App.gen;
const D = App.data;

// Niqqud marks can be stored in different orders; compare canonical forms.
const nfc = (s) => s.normalize("NFC");
const same = (a, b) => assert.equal(nfc(a), nfc(b));

test("numbers 0–20", () => {
  const expected = [
    "אֶפֶס", "אַחַת", "שְׁתַּיִם", "שָׁלוֹשׁ", "אַרְבַּע", "חָמֵשׁ", "שֵׁשׁ", "שֶׁבַע", "שְׁמוֹנֶה", "תֵּשַׁע", "עֶשֶׂר",
    "אַחַת עֶשְׂרֵה", "שְׁתֵּים עֶשְׂרֵה", "שְׁלוֹשׁ עֶשְׂרֵה", "אַרְבַּע עֶשְׂרֵה", "חֲמֵשׁ עֶשְׂרֵה",
    "שֵׁשׁ עֶשְׂרֵה", "שְׁבַע עֶשְׂרֵה", "שְׁמוֹנֶה עֶשְׂרֵה", "תְּשַׁע עֶשְׂרֵה", "עֶשְׂרִים",
  ];
  expected.forEach((w, n) => same(words(n), w));
});

test("tens", () => {
  const tens = { 30: "שְׁלוֹשִׁים", 40: "אַרְבָּעִים", 50: "חֲמִשִּׁים", 60: "שִׁשִּׁים", 70: "שִׁבְעִים", 80: "שְׁמוֹנִים", 90: "תִּשְׁעִים" };
  for (const [n, w] of Object.entries(tens)) same(words(Number(n)), w);
});

test("the ו takes its vowel from the next word", () => {
  same(words(21), "עֶשְׂרִים וְאַחַת");
  same(words(22), "עֶשְׂרִים וּשְׁתַּיִם"); // shva → וּ
  same(words(23), "עֶשְׂרִים וְשָׁלוֹשׁ");
  same(words(25), "עֶשְׂרִים וְחָמֵשׁ");
  same(words(28), "עֶשְׂרִים וּשְׁמוֹנֶה");
  same(words(29), "עֶשְׂרִים וְתֵשַׁע"); // no dagesh in ת after the ו
  same(words(99), "תִּשְׁעִים וְתֵשַׁע");
  same(withVav("חֲמִשִּׁים"), "וַחֲמִשִּׁים"); // hataf patah → וַ
  same(withVav("מֵאָה"), "וּמֵאָה"); // ב/מ/פ → וּ
});

test("hundreds and 1000", () => {
  same(words(100), "מֵאָה");
  same(words(101), "מֵאָה וְאַחַת");
  same(words(110), "מֵאָה וְעֶשֶׂר");
  same(words(112), "מֵאָה וּשְׁתֵּים עֶשְׂרֵה");
  same(words(115), "מֵאָה וַחֲמֵשׁ עֶשְׂרֵה");
  same(words(119), "מֵאָה וּתְשַׁע עֶשְׂרֵה");
  same(words(120), "מֵאָה וְעֶשְׂרִים");
  same(words(150), "מֵאָה וַחֲמִשִּׁים");
  same(words(200), "מָאתַיִם");
  same(words(300), "שְׁלוֹשׁ מֵאוֹת");
  same(words(325), "שְׁלוֹשׁ מֵאוֹת עֶשְׂרִים וְחָמֵשׁ");
  same(words(500), "חֲמֵשׁ מֵאוֹת");
  same(words(999), "תְּשַׁע מֵאוֹת תִּשְׁעִים וְתֵשַׁע");
  same(words(1000), "אֶלֶף");
  // Built from its parts: the hundreds, then the rest unchanged.
  same(words(347), words(300) + " " + words(47));
  same(words(830), words(800) + " " + withVav(words(30)));
});

test("every number 0–1999 has words, and at most one ו", () => {
  for (let n = 0; n <= 1999; n++) {
    const w = words(n);
    assert.ok(w.length > 0);
    const vavs = w.split(" ").filter((x) => /^ו[ְֶַָּ]/.test(x)).length;
    assert.ok(vavs <= 1, `${n}: ${w}`);
  }
  assert.throws(() => words(-1));
  assert.throws(() => words(2000));
});

test("thousands", () => {
  same(words(1000), "אֶלֶף");
  same(words(1005), "אֶלֶף וְחָמֵשׁ");
  same(words(1020), "אֶלֶף וְעֶשְׂרִים");
  same(words(1100), "אֶלֶף וּמֵאָה");
  same(words(1300), "אֶלֶף וּשְׁלוֹשׁ מֵאוֹת");
  same(words(1025), "אֶלֶף עֶשְׂרִים וְחָמֵשׁ");
  same(words(1530), "אֶלֶף חֲמֵשׁ מֵאוֹת וּשְׁלוֹשִׁים");
  same(words(1999), "אֶלֶף תְּשַׁע מֵאוֹת תִּשְׁעִים וְתֵשַׁע");
});

// ---------- Generator ----------
const REPS = 300;
const all = [];
for (const t of D.TOPICS) {
  t.levels.forEach((L, i) => {
    for (let r = 0; r < REPS; r++) all.push({ q: G.make(t.id, i + 1), L, t: t.id, lv: i + 1 });
  });
}
const len = (n) => String(n).length;
const of = (t, lv) => all.filter((x) => x.t === t && x.lv === lv).map((x) => x.q);
const carries = (q) => G.columns(q).carry.slice(1).filter(Boolean).length;
const borrows = (q) => G.columns(q).lent.reduce((a, b) => a + b, 0);
const throughZero = (q) => G.columns(q).steps.some((s) => s.zero);

test("every exercise fits its level, never negative", () => {
  for (const { q, L, t } of all) {
    assert.ok(G.fits(t, L, q.a, q.b), `${L.d}: ${G.text(q)}`);
    assert.ok(G.answer(q) >= 0 && q.b >= 0 && q.a > 0, G.text(q));
    if (L.rule !== "upto10" && L.rule !== "max10") {
      assert.equal(len(q.a), L.da, `${L.d}: ${G.text(q)}`);
      assert.ok(L.db.includes(len(q.b)), `${L.d}: ${G.text(q)}`);
    }
  }
});

test("addition levels, in the book's order", () => {
  assert.ok(of("add", 1).every((q) => q.a + q.b <= 10 && q.a < 10 && q.b < 10));
  assert.ok(of("add", 2).every((q) => q.a + q.b >= 11 && q.a < 10 && q.b < 10));
  assert.ok(of("add", 3).every((q) => carries(q) === 0 && q.a + q.b < 100));
  assert.ok(of("add", 4).every((q) => carries(q) === 0 && q.a + q.b < 1000));
  assert.ok(of("add", 5).every((q) => G.columns(q).carry[1] === 1 && carries(q) === 1 && q.a + q.b < 100));
  assert.ok(of("add", 6).every((q) => q.a + q.b >= 100));
  assert.ok(of("add", 7).every((q) => carries(q) >= 1));
  // Level 7 has both single and double carries, like page 34.
  assert.ok(of("add", 7).some((q) => carries(q) === 2) && of("add", 7).some((q) => carries(q) === 1));
});

test("subtraction levels, in the book's order", () => {
  assert.ok(of("sub", 1).every((q) => q.a <= 9));
  assert.ok(of("sub", 2).every((q) => borrows(q) === 0 && len(q.a) === 2));
  assert.ok(of("sub", 3).every((q) => borrows(q) === 0 && len(q.a) === 3));
  assert.ok(of("sub", 4).every((q) => borrows(q) === 1 && G.columns(q).lent[1] === 1));
  assert.ok(of("sub", 5).every((q) => G.columns(q).lent[2] === 1 && !throughZero(q)));
  assert.ok(of("sub", 6).every((q) => throughZero(q) && Math.floor(q.a / 10) % 10 === 0));
});

test("the book's examples fit their levels", () => {
  for (const t of D.TOPICS) {
    t.levels.forEach((L, i) => {
      assert.ok(G.fits(t.id, L, L.demo[0], L.demo[1]), `${t.id} ${i + 1}: ${L.demo}`);
      assert.ok(L.tip && L.page, `${t.id} ${i + 1}`);
    });
  }
});

// ---------- The column method ----------
test("addition with carries: 45 + 36 and 395 + 145", () => {
  const a = G.columns({ t: "add", a: 45, b: 36 });
  assert.deepEqual(plain(a.carry), [0, 1, 0]);
  assert.deepEqual(plain(a.res), [1, 8]);
  assert.deepEqual(plain(a.steps.map((s) => s.type)), ["write", "carry", "write"]);
  const b = G.columns({ t: "add", a: 395, b: 145 });
  assert.deepEqual(plain(b.carry), [0, 1, 1, 0]);
  assert.deepEqual(plain(b.res), [0, 4, 5]);
  // The last column writes its whole sum: 75 + 66 → "14" under the tens.
  const c = G.columns({ t: "add", a: 75, b: 66 });
  assert.equal(c.steps[c.steps.length - 1].writes, 14);
  assert.deepEqual(plain(c.res), [1, 4, 1]);
});

test("subtraction with borrows: 42 − 16, 347 − 258 and through a zero 708 − 419", () => {
  const a = G.columns({ t: "sub", a: 42, b: 16 });
  assert.deepEqual(plain(a.cur), [12, 3]);
  assert.deepEqual(plain(a.res), [6, 2]);
  const b = G.columns({ t: "sub", a: 347, b: 258 });
  assert.deepEqual(plain(b.cur), [17, 13, 2]);
  assert.deepEqual(plain(b.res), [9, 8, 0]);
  const c = G.columns({ t: "sub", a: 708, b: 419 });
  assert.deepEqual(plain(c.cur), [18, 9, 6]);
  assert.deepEqual(plain(c.steps.filter((s) => s.type === "lend").map((s) => [s.from, s.zero])), [[2, true], [1, false]]);
  assert.deepEqual(plain(c.res), [9, 8, 2]);
});

test("the solution digits always make the answer", () => {
  for (const { q } of all) {
    const c = G.columns(q);
    const v = Number(c.res.slice().reverse().join(""));
    assert.equal(v, G.answer(q), G.text(q));
  }
});

test("checking an answer and naming the mistake", () => {
  const add = { t: "add", a: 75, b: 66 };
  assert.equal(G.check(add, ["1", "4", "1"]), null);
  assert.deepEqual(plain(G.check(add, ["1", "3", "1"])), { col: 1, kind: "carry" });
  assert.deepEqual(plain(G.check(add, ["2", "4", "1"])), { col: 0, kind: "calc" });
  const sub = { t: "sub", a: 42, b: 16 };
  assert.equal(G.check(sub, ["6", "2"]), null);
  assert.deepEqual(plain(G.check(sub, ["4", "3"])), { col: 0, kind: "noBorrow" });
  assert.deepEqual(plain(G.check(sub, ["6", "3"])), { col: 1, kind: "reduce" });
  // A leading zero may be written or left out: 48 − 44 = 04.
  assert.equal(G.check({ t: "sub", a: 48, b: 44 }, ["4", ""]), null);
  assert.equal(G.check({ t: "sub", a: 48, b: 44 }, ["4", "0"]), null);
  // An empty ones column with digits to its left is wrong.
  assert.ok(G.check({ t: "add", a: 12, b: 13 }, ["", "2", ""]));
  // 4 + 6 = 10 needs both digits.
  assert.equal(G.check({ t: "add", a: 4, b: 6 }, ["0", "1"]), null);
  assert.ok(G.check({ t: "add", a: 4, b: 6 }, ["1", ""]));
});

// ---------- Games ----------
test("matching: different answers and one extra that belongs to none", () => {
  for (const t of D.TOPICS) {
    t.levels.forEach((_, i) => {
      const m = G.matchSet(t.id, i + 1);
      const ans = m.items.map(G.answer);
      assert.equal(m.items.length, 4);
      assert.equal(new Set(ans).size, 4);
      assert.ok(m.extra >= 0 && !ans.includes(m.extra));
    });
  }
});

test("ladder: each answer is the next top number", () => {
  for (const t of D.TOPICS) {
    t.levels.forEach((_, i) => {
      const chain = G.ladder(t.id, i + 1);
      if (!chain) return; // some addition levels outgrow their numbers; the session falls back to another game
      assert.equal(chain.length, 4);
      for (let k = 1; k < chain.length; k++) assert.equal(chain[k].a, G.answer(chain[k - 1]));
      assert.ok(chain.every((q) => q.lv <= i + 1 && q.lv >= i));
    });
  }
  for (let lv = 1; lv <= 6; lv++) assert.ok(G.ladder("sub", lv), "subtraction ladder at level " + lv);
});

test("pyramid: each brick is the sum of the two below", () => {
  for (let lv = 1; lv <= 7; lv++) {
    const p = G.pyramid(lv);
    assert.ok(p, "pyramid at level " + lv);
    const [b, m, [top]] = p.rows;
    assert.deepEqual(plain(m), [b[0] + b[1], b[1] + b[2]]);
    assert.equal(top, m[0] + m[1]);
    assert.ok(p.tasks.every((q) => q.lv <= lv) && p.tasks.some((q) => q.lv === lv));
  }
});
