/* Local-only storage, progress and session planning.
 * Everything lives in localStorage on the device; the parent area can export
 * and import a backup file. */
(() => {
  "use strict";

  const App = (window.App = window.App || {});
  const D = App.data;
  const G = App.gen;

  const KEY = "heshbon.v1";
  const MASTERY_STREAK = 3; // a fact is learned after 3 right in a row...
  const MASTERY_SESSIONS = 2; // ...in at least 2 different sessions
  const WINDOW = 10; // level suggestions look at the last 10 exercises of the level
  const UP_AT = 8; // 8 of 10 right first time → suggest the next level
  const DOWN_AT = 4; // 4 or fewer of 10 → suggest the level below
  const DUE_MAX = 3; // facts that were missed, brought back early in a session
  const LOG_MAX = 3000;
  const WEEK = 7 * 24 * 3600 * 1000;

  let state = load();

  function blank() {
    return { version: 1, activeId: null, profiles: [] };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      const s = JSON.parse(raw);
      if (!s || !Array.isArray(s.profiles)) return blank();
      s.profiles.forEach(upgrade);
      return s;
    } catch (_) {
      return blank();
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (_) {
      return false;
    }
  }

  // Every child starts at the beginning of each topic; the parent turns topics
  // and games on and off and raises the level step by step.
  function newProfile() {
    const p = {
      id: "p" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36),
      name: "",
      gender: "m",
      rate: 0.85,
      autoProgress: true,
      topics: {},
      games: {},
      seen: {}, // "add:3" → when the "הֲיָדַעְתָּ?" of that level was shown
      facts: {},
      log: [],
      stickers: [],
      passed: {},
      dismissed: {},
      focusHard: false,
      sessions: 0,
      created: Date.now(),
    };
    upgrade(p);
    return p;
  }

  // Topics and games added in a later version start at the beginning, turned on.
  function upgrade(p) {
    for (const t of D.TOPICS) {
      if (!p.topics[t.id]) p.topics[t.id] = { on: true, lv: 1, since: Date.now() };
    }
    p.games = p.games || {};
    for (const g of D.GAMES) if (p.games[g.id] === undefined) p.games[g.id] = true;
    p.seen = p.seen || {};
  }

  function profile() {
    return state.profiles.find((x) => x.id === state.activeId) || null;
  }
  const profiles = () => state.profiles;

  function saveProfile(p) {
    const i = state.profiles.findIndex((x) => x.id === p.id);
    if (i >= 0) state.profiles[i] = p;
    else state.profiles.push(p);
    state.activeId = p.id;
    save();
  }

  function switchTo(id) {
    if (state.profiles.some((x) => x.id === id)) {
      state.activeId = id;
      save();
    }
  }

  function removeProfile(id) {
    state.profiles = state.profiles.filter((x) => x.id !== id);
    if (state.activeId === id) state.activeId = state.profiles.length ? state.profiles[0].id : null;
    save();
  }

  // ---------- Levels ----------
  const maxLevel = (t) => D.topic(t).levels.length;

  function setLevel(p, t, lv) {
    const cur = p.topics[t];
    cur.lv = Math.max(1, Math.min(maxLevel(t), lv));
    cur.since = Date.now();
    saveProfile(p);
  }

  // The exercises of the current level since it was set (newest last).
  function levelLog(p, t, after = 0) {
    const cur = p.topics[t];
    const from = Math.max(cur.since, after);
    return p.log.filter((e) => e.t === t && e.lv === cur.lv && e.ts >= from);
  }

  // "up" when the child has this level, "down" when it is too hard, else null.
  function judge(entries) {
    const last = entries.slice(-WINDOW);
    if (last.length < WINDOW) return null;
    if (new Set(last.map((e) => e.s)).size < 2) return null;
    const ok = last.filter((e) => e.ok).length;
    if (ok >= UP_AT) return "up";
    if (ok <= DOWN_AT) return "down";
    return null;
  }

  // Suggestions for the parent; the level never changes by itself.
  function suggestions(p) {
    if (!p.autoProgress) return [];
    const out = [];
    for (const t of D.TOPICS) {
      const cur = p.topics[t.id];
      if (!cur.on) continue;
      // After "not now", only answers given since then count.
      const verdict = judge(levelLog(p, t.id, (p.dismissed[t.id] || 0) + 1));
      if (verdict === "up" && cur.lv < t.levels.length) out.push({ t: t.id, dir: "up", lv: cur.lv + 1 });
      if (verdict === "down" && cur.lv > 1) out.push({ t: t.id, dir: "down", lv: cur.lv - 1 });
    }
    return out;
  }

  function dismiss(p, t) {
    p.dismissed[t] = Date.now();
    saveProfile(p);
  }

  // ---------- Facts ----------
  function fact(p, q) {
    const k = G.key(q);
    if (!p.facts[k]) p.facts[k] = { q: { ...q }, right: 0, wrong: 0, streak: 0, streakSessions: [], due: null, last: 0 };
    return p.facts[k];
  }

  const isMastered = (f) => f.streak >= MASTERY_STREAK && f.streakSessions.length >= MASTERY_SESSIONS;

  // Record one exercise. info: { kind } of the first mistake, { noMarks } when the
  // answer was right but the carries / borrows were not written.
  // Returns { levelPassed } when this answer completes a level for the first
  // time (that earns a gold sticker).
  function record(p, q, ok, sessionNo, info = {}) {
    const f = fact(p, q);
    f.last = Date.now();
    if (ok) {
      f.right++;
      f.streak++;
      if (!f.streakSessions.includes(sessionNo)) f.streakSessions.push(sessionNo);
      // A missed fact comes back sooner, then less often as it sticks.
      f.due = f.wrong && !isMastered(f) ? sessionNo + f.streak : null;
    } else {
      f.wrong++;
      f.streak = 0;
      f.streakSessions = [];
      f.due = sessionNo + 1;
    }
    const entry = { t: q.t, lv: q.lv, k: G.key(q), ok, s: sessionNo, ts: Date.now() };
    if (info.kind) entry.kind = info.kind;
    if (info.noMarks) entry.noMarks = true;
    if (info.game) entry.g = info.game;
    p.log.push(entry);
    if (p.log.length > LOG_MAX) p.log.splice(0, p.log.length - LOG_MAX);

    let levelPassed = null;
    const cur = p.topics[q.t];
    const pk = q.t + ":" + q.lv;
    if (cur && cur.lv === q.lv && !p.passed[pk] && judge(levelLog(p, q.t)) === "up") {
      p.passed[pk] = Date.now();
      levelPassed = { t: q.t, lv: q.lv };
    }
    saveProfile(p);
    return { levelPassed };
  }

  // Facts the child keeps missing, most-missed first.
  function hardFacts(p, n = 8) {
    return Object.values(p.facts)
      .filter((f) => f.wrong > 0 && !isMastered(f) && p.topics[f.q.t] && p.topics[f.q.t].on)
      .sort((x, y) => y.wrong - x.wrong || y.last - x.last)
      .slice(0, n);
  }

  // ---------- Session planning ----------
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Mostly the current level of each active topic, some review from the level
  // below, and missed exercises brought back early. Returns the exercises.
  function planSession(p, sessionNo) {
    const on = D.TOPICS.filter((t) => p.topics[t.id].on).map((t) => t.id);
    if (!on.length) return [];
    const tasks = [];
    const keys = new Set();
    const add = (q) => {
      const k = G.key(q);
      if (keys.has(k)) return false;
      keys.add(k);
      tasks.push(q);
      return true;
    };

    if (p.focusHard) {
      hardFacts(p, 6).forEach((f) => add({ ...f.q }));
      p.focusHard = false;
    }
    Object.values(p.facts)
      .filter((f) => f.due != null && f.due <= sessionNo && on.includes(f.q.t) && f.q.lv <= p.topics[f.q.t].lv)
      .sort((x, y) => x.due - y.due)
      .slice(0, DUE_MAX)
      .forEach((f) => add({ ...f.q }));

    let i = Math.floor(Math.random() * on.length);
    let tries = 0;
    while (tasks.length < D.SESSION_SIZE && tries++ < 200) {
      const t = on[i++ % on.length];
      const lv = p.topics[t].lv;
      const useLower = lv > 1 && Math.random() < D.REVIEW_SHARE;
      add(G.make(t, useLower ? lv - 1 : lv));
    }
    return shuffle(tasks);
  }

  // The game round at the end of a session: the turned-on games take turns, each
  // from the current level of an active topic. null when none fits.
  function planGame(p, sessionNo) {
    const games = D.GAMES.filter((g) => p.games[g.id]).map((g) => g.id);
    const topics = D.TOPICS.filter((t) => p.topics[t.id].on).map((t) => t.id);
    if (!games.length || !topics.length) return null;
    for (let k = 0; k < games.length; k++) {
      const id = games[(sessionNo + k) % games.length];
      const order = shuffle(topics.slice());
      for (const t of order) {
        const lv = p.topics[t].lv;
        if (id === "match") return { id, t, lv, theme: D.MATCH_THEMES[sessionNo % D.MATCH_THEMES.length], ...G.matchSet(t, lv) };
        if (id === "ladder") {
          const chain = G.ladder(t, lv);
          if (chain) return { id, t, lv, chain };
        }
        if (id === "pyramid" && t === "add") {
          const pyr = G.pyramid(lv);
          if (pyr) return { id, t, lv, ...pyr };
        }
      }
    }
    return null;
  }

  function markSeen(p, t, lv) {
    p.seen[t + ":" + lv] = Date.now();
    saveProfile(p);
  }
  const hasSeen = (p, t, lv) => !!p.seen[t + ":" + lv];

  // ---------- Stickers ----------
  function addSticker(p, gold) {
    const pool = gold ? D.GOLD : D.STICKERS;
    const have = p.stickers.filter((s) => !!s.gold === !!gold).length;
    const s = { e: pool[have % pool.length], gold: !!gold, ts: Date.now() };
    if (gold) Object.assign(s, gold);
    p.stickers.push(s);
    saveProfile(p);
    return s;
  }

  // ---------- Summary for the parent ----------
  function weekSummary(p) {
    const from = Date.now() - WEEK;
    const week = p.log.filter((e) => e.ts >= from);
    const byTopic = D.TOPICS.map((t) => {
      const es = week.filter((e) => e.t === t.id);
      return { t: t.id, n: es.length, pct: es.length ? Math.round((100 * es.filter((e) => e.ok).length) / es.length) : null };
    });
    const kinds = {};
    week.forEach((e) => e.kind && (kinds[e.kind] = (kinds[e.kind] || 0) + 1));
    const noMarks = week.filter((e) => e.noMarks).length;
    return { n: week.length, byTopic, kinds, noMarks };
  }

  // ---------- Backup ----------
  function exportData() {
    return JSON.stringify(state, null, 1);
  }

  function importData(text) {
    const s = JSON.parse(text);
    if (!s || !Array.isArray(s.profiles)) throw new Error("bad backup");
    s.profiles.forEach(upgrade);
    state = s;
    if (!state.profiles.some((x) => x.id === state.activeId)) state.activeId = state.profiles.length ? state.profiles[0].id : null;
    save();
  }

  function resetAll() {
    state = blank();
    try {
      localStorage.removeItem(KEY);
    } catch (_) {}
  }

  App.store = {
    newProfile,
    profile,
    profiles,
    saveProfile,
    switchTo,
    removeProfile,
    maxLevel,
    setLevel,
    suggestions,
    dismiss,
    record,
    hardFacts,
    planSession,
    planGame,
    markSeen,
    hasSeen,
    addSticker,
    weekSummary,
    exportData,
    importData,
    resetAll,
    _judge: judge,
  };
})();
