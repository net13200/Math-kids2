/* Unit tests: progress, level suggestions and session planning.
 * Run: node --test tests/ */
const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load");

function fresh() {
  const App = load(["data.js", "numbers.js", "gen.js", "store.js"]);
  const p = App.store.newProfile();
  p.name = "נועם";
  App.store.saveProfile(p);
  return { App, S: App.store, G: App.gen, D: App.data, p };
}

test("a new child starts at the beginning of every topic, games on", () => {
  const { p, D } = fresh();
  for (const t of D.TOPICS) assert.deepEqual([p.topics[t.id].on, p.topics[t.id].lv], [true, 1]);
  for (const g of D.GAMES) assert.equal(p.games[g.id], true);
});

test("a session has 6 exercises from the active topics, no repeats", () => {
  const { S, G, p } = fresh();
  p.topics.sub.on = false;
  p.topics.add.lv = 4;
  for (let i = 0; i < 20; i++) {
    const tasks = S.planSession(p, i + 1);
    assert.equal(tasks.length, 6);
    assert.ok(tasks.every((q) => q.t === "add"));
    assert.equal(new Set(tasks.map(G.key)).size, 6);
    assert.ok(tasks.every((q) => q.lv === 4 || q.lv === 3));
  }
  p.topics.add.on = false;
  assert.equal(S.planSession(p, 99).length, 0);
});

test("the games take turns, and the pyramid is addition only", () => {
  const { S, p } = fresh();
  const ids = new Set();
  for (let i = 1; i <= 9; i++) {
    const g = S.planGame(p, i);
    assert.ok(g);
    ids.add(g.id);
  }
  assert.deepEqual([...ids].sort(), ["ladder", "match", "pyramid"]);
  p.topics.add.on = false;
  for (let i = 1; i <= 9; i++) assert.notEqual(S.planGame(p, i).id, "pyramid");
  p.games = { match: false, ladder: false, pyramid: false };
  assert.equal(S.planGame(p, 1), null);
});

test("suggest the next level after 8 of 10 right in two sessions, only with approval", () => {
  const { S, G, p } = fresh();
  p.topics.sub.on = false;
  for (let s = 1; s <= 2; s++) for (let i = 0; i < 5; i++) S.record(p, G.make("add", 1), true, s);
  const sugg = S.suggestions(p);
  assert.equal(sugg.length, 1);
  assert.equal(sugg[0].dir, "up");
  assert.equal(sugg[0].lv, 2);
  assert.equal(p.topics.add.lv, 1, "the level does not change by itself");
  S.dismiss(p, "add");
  assert.equal(S.suggestions(p).length, 0);
});

test("a gold sticker for passing a level, once", () => {
  const { S, G, p } = fresh();
  let passed = 0;
  for (let s = 1; s <= 4; s++) for (let i = 0; i < 5; i++) passed += S.record(p, G.make("sub", 1), true, s).levelPassed ? 1 : 0;
  assert.equal(passed, 1);
});

test("missed exercises come back in the next session", () => {
  const { S, G, p } = fresh();
  const q = G.make("add", 1);
  S.record(p, q, false, 1, { kind: "calc" });
  const next = S.planSession(p, 2);
  assert.ok(next.some((x) => G.key(x) === G.key(q)));
});

test("the week counts mistake kinds and answers without the marks", () => {
  const { S, G, p } = fresh();
  S.record(p, G.make("add", 5), false, 1, { kind: "carry" });
  S.record(p, G.make("add", 5), false, 1, { kind: "carry" });
  S.record(p, G.make("sub", 4), true, 1, { noMarks: true });
  const w = S.weekSummary(p);
  assert.equal(w.n, 3);
  assert.equal(w.kinds.carry, 2);
  assert.equal(w.noMarks, 1);
});

test("the introduction of a level is shown once", () => {
  const { S, p } = fresh();
  assert.equal(S.hasSeen(p, "add", 3), false);
  S.markSeen(p, "add", 3);
  assert.equal(S.hasSeen(p, "add", 3), true);
});

test("backup and restore", () => {
  const { S, p } = fresh();
  const text = S.exportData();
  S.resetAll();
  assert.equal(S.profile(), null);
  S.importData(text);
  assert.equal(S.profile().name, "נועם");
  assert.throws(() => S.importData("{}"));
});
