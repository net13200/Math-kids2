/* The exercise generator and the column method.
 *
 * An exercise is { t: "add" | "sub", lv, a, b }. Columns are counted from the
 * ones (0 = ones, 1 = tens, 2 = hundreds), as the child works them.
 *
 *   columns(q) — the worked solution: digits, carries, borrows, the result
 *                digits and the steps of the walk-through, in order.
 *   make(t, lv) — a random exercise that fits the level's rule.
 *   matchSet / ladder / pyramid — the exercises of the game rounds. */
(() => {
  "use strict";

  const App = (window.App = window.App || {});
  const D = App.data;

  const rnd = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  // Digits, ones first: 347 → [7, 4, 3].
  const digits = (n) => String(n).split("").reverse().map(Number);
  const randDigits = (k) => (k === 1 ? rnd(1, 9) : rnd(10 ** (k - 1), 10 ** k - 1));

  const level = (t, lv) => D.topic(t).levels[lv - 1];
  const answer = (q) => (q.t === "add" ? q.a + q.b : q.a - q.b);
  const sign = (t) => (t === "add" ? "+" : "−");
  const key = (q) => `${q.t}:${q.a}:${q.b}`;
  const text = (q, withAnswer) => `${q.a} ${sign(q.t)} ${q.b}${withAnswer ? " = " + answer(q) : ""}`;

  // ---------- The column method ----------
  // Addition: carry[i] is the carry into column i. The last column with digits
  // writes its whole sum ("14" in 75 + 66), as in the book.
  function addColumns(a, b) {
    const A = digits(a);
    const B = digits(b);
    const n = Math.max(A.length, B.length);
    const carry = [0];
    const res = [];
    const steps = [];
    for (let i = 0; i < n; i++) {
      const s = (A[i] || 0) + (B[i] || 0) + carry[i];
      const last = i === n - 1;
      carry.push(s >= 10 ? 1 : 0);
      res.push(s % 10);
      steps.push({ type: "write", col: i, a: A[i], b: B[i], cin: carry[i], sum: s, writes: last ? s : s % 10 });
      if (s >= 10 && !last) steps.push({ type: "carry", col: i + 1 });
    }
    if (carry[n]) res.push(1);
    return { t: "add", A, B, n, carry, res, steps, value: a + b };
  }

  // Subtraction: borrows go through zeros (708 − 419: 7 → 6, 0 → 10 → 9, 8 → 18).
  // cur is the top digits after all borrowing; lent[k] says column k gave a ten.
  function subColumns(a, b) {
    const A = digits(a);
    const B = digits(b);
    const n = A.length;
    const cur = A.slice();
    const lent = Array(n).fill(0);
    const got = Array(n).fill(0);
    const res = [];
    const steps = [];
    for (let i = 0; i < n; i++) {
      const bi = B[i] || 0;
      if (cur[i] < bi) {
        let j = i + 1;
        while (cur[j] === 0) j++;
        for (let k = j; k > i; k--) {
          steps.push({ type: "lend", from: k, zero: k > i + 1 });
          cur[k]--;
          cur[k - 1] += 10;
          lent[k]++;
          got[k - 1]++;
        }
      }
      res.push(cur[i] - bi);
      steps.push({ type: "write", col: i, top: cur[i], b: B[i], writes: cur[i] - bi });
    }
    return { t: "sub", A, B, n, cur, lent, got, res, steps, value: a - b };
  }

  const columns = (q) => (q.t === "add" ? addColumns(q.a, q.b) : subColumns(q.a, q.b));

  // ---------- Level rules ----------
  function fits(t, L, a, b) {
    if (t === "add") {
      const c = addColumns(a, b);
      const carries = c.carry.slice(1).reduce((x, y) => x + y, 0);
      switch (L.rule) {
        case "max10":
          return a + b <= 10;
        case "teen":
          return a + b >= 11;
        case "none":
          return carries === 0;
        case "ones":
          return c.carry[1] === 1 && carries === 1 && a + b < 100;
        case "over":
          return a + b >= 100;
        case "some":
          return carries >= 1;
      }
      return false;
    }
    if (b > a) return false;
    const c = subColumns(a, b);
    const borrows = c.lent.reduce((x, y) => x + y, 0);
    const through = c.steps.some((s) => s.zero);
    switch (L.rule) {
      case "upto10":
        return a <= 9;
      case "none":
        return borrows === 0 && a !== b;
      case "ones":
        return c.lent[1] === 1 && borrows === 1;
      case "some":
        return c.lent[2] === 1 && !through && c.cur[2] > 0;
      case "zero":
        return through;
    }
    return false;
  }

  function candidate(t, L) {
    if (L.rule === "upto10") {
      const a = rnd(1, 9);
      return [a, rnd(0, a)];
    }
    if (L.rule === "max10") {
      const a = rnd(1, 9);
      return [a, rnd(1, Math.max(1, 10 - a))];
    }
    return [randDigits(L.da), randDigits(pick(L.db))];
  }

  // A random exercise of the level (tries until the rule fits).
  function make(t, lv) {
    const L = level(t, lv);
    for (let i = 0; i < 4000; i++) {
      const [a, b] = candidate(t, L);
      if (fits(t, L, a, b)) return { t, lv, a, b };
    }
    throw new Error(`no exercise for ${t} level ${lv}`);
  }

  // Which level an exercise belongs to (the lowest that fits), for the games.
  function levelOf(t, a, b) {
    const levels = D.topic(t).levels;
    for (let i = 0; i < levels.length; i++) {
      const L = levels[i];
      const da = String(a).length;
      const db = String(b).length;
      const sizeOk = L.rule === "upto10" || L.rule === "max10" ? da <= 2 : da === L.da && L.db.includes(db);
      if (sizeOk && fits(t, L, a, b)) return i + 1;
    }
    return null;
  }

  // ---------- Mistakes ----------
  // The child's result digits (ones first, "" for empty) against the solution.
  // Returns null when right, else { col, kind } for the first wrong column.
  function check(q, cells) {
    const c = columns(q);
    const want = String(c.value).split("").reverse().map(Number);
    const width = Math.max(cells.length, want.length);
    for (let i = 0; i < width; i++) {
      const got = cells[i] === undefined || cells[i] === "" ? null : Number(cells[i]);
      const exp = i < want.length ? want[i] : null;
      // A leading zero is fine either way (0 above, "0" or nothing below).
      if (exp === null && (got === null || got === 0)) continue;
      if (got === exp) continue;
      return { col: Math.min(i, c.n - 1), kind: mistakeKind(q, c, i, got) };
    }
    return null;
  }

  function mistakeKind(q, c, i, got) {
    if (got === null) return "calc";
    if (q.t === "add") {
      if (c.carry[i] && got === ((c.A[i] || 0) + (c.B[i] || 0)) % 10) return "carry";
      return "calc";
    }
    const top = c.A[i];
    const bi = c.B[i] || 0;
    // Needed a ten here but took the small digit from the big one: 42 − 16 → 34.
    if (c.got[i] && top < bi && got === bi - top) return "noBorrow";
    // Gave a ten but kept the digit: 42 − 16 → 36.
    if (c.lent[i] && got === c.cur[i] + 1 - bi) return "reduce";
    return "calc";
  }

  // ---------- Games ----------
  // Four exercises with different answers, plus one answer that belongs to none.
  function matchSet(t, lv, n = 4) {
    const items = [];
    const answers = new Set();
    for (let i = 0; i < 400 && items.length < n; i++) {
      const q = make(t, lv);
      if (answers.has(answer(q))) continue;
      answers.add(answer(q));
      items.push(q);
    }
    let extra = null;
    for (let i = 0; i < 400 && extra === null; i++) {
      const base = answer(pick(items));
      const cand = base + pick([1, -1, 10, -10, 2, -2]);
      if (cand >= 0 && !answers.has(cand)) extra = cand;
    }
    return { items, extra };
  }

  // A chain where each answer is the next top number. Subtraction climbs down
  // from a big number (1000 − 74 = 926 → 926 − 52 …), addition climbs up.
  function ladder(t, lv, rungs = 4) {
    const L = level(t, lv);
    for (let tries = 0; tries < 200; tries++) {
      const chain = [];
      let a = make(t, lv).a;
      for (let r = 0; r < rungs; r++) {
        let q = null;
        for (let i = 0; i < 600 && !q; i++) {
          const b = randDigits(pick(L.db));
          if (t === "sub" && L.rule === "upto10" && b > a) continue;
          const lvOf = levelOf(t, a, b);
          // The rung must be this level or the one below.
          if (lvOf && lvOf <= lv && lvOf >= lv - 1) q = { t, lv: lvOf, a, b };
        }
        if (!q) break;
        chain.push(q);
        a = answer(q);
      }
      if (chain.length === rungs && chain.some((q) => q.lv === lv)) return chain;
    }
    return null;
  }

  // Three bricks at the bottom, each brick above is the sum of the two below.
  // Every sum must be an exercise of this level or easier, one of them this level.
  const PYRAMID_BASE = { 1: [1, 4], 2: [2, 7], 3: [10, 40], 4: [100, 300], 5: [10, 40], 6: [20, 60], 7: [100, 450] };
  function pyramid(lv) {
    const [lo, hi] = PYRAMID_BASE[lv] || [10, 40];
    for (let tries = 0; tries < 3000; tries++) {
      const base = [rnd(lo, hi), rnd(lo, hi), rnd(lo, hi)];
      const mid = [base[0] + base[1], base[1] + base[2]];
      const top = mid[0] + mid[1];
      const sums = [
        [base[0], base[1]],
        [base[1], base[2]],
        [mid[0], mid[1]],
      ];
      const lvs = sums.map(([a, b]) => levelOf("add", a, b));
      if (lvs.every((x) => x && x <= lv) && lvs.includes(lv) && top <= 1999) {
        return { rows: [base, mid, [top]], tasks: sums.map(([a, b], i) => ({ t: "add", lv: lvs[i], a, b })) };
      }
    }
    return null;
  }

  App.gen = {
    make,
    fits,
    level,
    levelOf,
    answer,
    sign,
    key,
    text,
    digits,
    columns,
    check,
    matchSet,
    ladder,
    pyramid,
  };
})();
