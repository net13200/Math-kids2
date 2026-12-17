/* The column board: one exercise written במאונך, solved the way the book does.
 *
 *  - The child types the answer from the ones to the left. The last column
 *    takes its whole sum ("14" under the tens of 75 + 66), typed as it is read.
 *  - Addition: the child taps the small circle above a column to write the
 *    carried 1 there.
 *  - Subtraction: the child taps a top digit to borrow from it. It is crossed
 *    out, written one less, and its right-hand neighbour gets ten more
 *    (4 → 3, 2 → 12). A zero cannot give: first borrow from the digit on its left.
 *  - walkthrough() plays the solution step by step, like the book's "דוגמה".
 *
 * Columns are counted from the ones (0). The board is drawn left to right,
 * isolated from the RTL page. */
(() => {
  "use strict";

  const App = (window.App = window.App || {});
  const D = App.data;
  const G = App.gen;
  const N = App.num;

  const P = (name) => ({ key: "p." + name, text: D.PHRASES[name] });
  const num = (n) => ({ key: "num." + n, text: N.words(n) });
  const end = (s) => ({ ...s, text: s.text + "." });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function create(q, el, hooks = {}) {
    const c = G.columns(q);
    const n = c.n;
    const isAdd = q.t === "add";
    const width = isAdd ? n + 1 : n; // addition keeps a cell for the sum's last digit
    const say = hooks.say || (async () => {});

    const st = {
      cells: Array(width).fill(""),
      cursor: 0,
      lead: "", // what was typed in the last column of an addition (up to 2 digits)
      carry: Array(n).fill(false),
      cur: c.A.slice(),
      lent: Array(n).fill(0),
      got: Array(n).fill(0),
      locked: false,
      hot: null, // a column to point at: { col, what: "carry" | "top" | "cell" }
      wrong: null, // column marked wrong
      done: false,
    };

    // ---------- Drawing ----------
    const place = (i) => D.PLACES[Math.min(i, D.PLACES.length - 1)];
    // Grid column of digit column i (the sign is grid column 1, on the left).
    const gc = (i) => width - i + 1;

    function render() {
      const parts = [];
      const activeCols = isAdd && st.cursor === n - 1 ? [n - 1, n] : [st.cursor];
      for (let i = 0; i < width; i++) {
        const on = !st.done && activeCols.includes(i) ? " on" : "";
        const extra = i >= n ? " extra" : "";
        parts.push(`<div class="strip p-${place(i).key}${on}${extra}" style="grid-column:${gc(i)}"></div>`);
        // Place letter: א ע מ
        parts.push(`<div class="plc p-${place(i).key}${extra}" style="grid-column:${gc(i)}">${place(i).letter}</div>`);
      }
      for (let i = 0; i < n; i++) {
        const col = `grid-column:${gc(i)}`;
        const hot = (what) => (st.hot && st.hot.col === i && st.hot.what === what ? " hot" : "");
        // Row 2: carry circles (addition) or new values after borrowing (subtraction)
        if (isAdd && i >= 1) {
          parts.push(
            `<button class="carry${st.carry[i] ? " set" : ""}${hot("carry")}" data-carry="${i}" style="${col}" aria-label="המרה ל${place(i).name}">${st.carry[i] ? "1" : ""}</button>`
          );
        } else if (!isAdd && st.cur[i] !== c.A[i]) {
          parts.push(`<div class="newval${st.cur[i] >= 10 ? " wide" : ""}" style="${col}">${st.cur[i]}</div>`);
        }
        // Row 3: top number
        const changed = !isAdd && st.cur[i] !== c.A[i];
        const tap = !isAdd && i >= 1 ? ` data-top="${i}" role="button" aria-label="המרה מה${place(i).name}"` : "";
        parts.push(`<div class="dig top${changed ? " crossed" : ""}${tap ? " tappable" : ""}${hot("top")}" style="${col}"${tap}>${c.A[i]}</div>`);
        // Row 4: bottom number
        if (c.B[i] !== undefined) parts.push(`<div class="dig bot" style="${col}">${c.B[i]}</div>`);
      }
      parts.push(`<div class="dig sign" style="grid-column:1">${G.sign(q.t)}</div>`);
      parts.push(`<div class="rule" style="grid-column:1 / ${width + 2}"></div>`);
      // Row 6: the answer
      for (let i = 0; i < width; i++) {
        const cur = !st.done && !st.locked && activeCols.includes(i) ? " cursor" : "";
        const bad = st.wrong !== null && (st.wrong === i || (isAdd && st.wrong === n - 1 && i === n)) ? " bad" : "";
        const extra = i >= n ? " extra" : "";
        const zero = !isAdd && i > 0 && st.cells[i] === "0" && st.cells.slice(i).every((x) => x === "0" || x === "") && st.cells[i - 1] !== "" ? " lead0" : "";
        parts.push(`<button class="cell${cur}${bad}${extra}${zero}" data-cell="${i}" style="grid-column:${gc(i)}" aria-label="תשובה, ${place(i).name}">${st.cells[i]}</button>`);
      }
      el.innerHTML = `<div class="board" dir="ltr" style="--cols:${width + 1}" data-t="${q.t}" data-a="${q.a}" data-b="${q.b}">${parts.join("")}</div>`;
    }

    // ---------- Typing ----------
    const lastCol = n - 1;
    function setLead(v) {
      st.lead = v;
      st.cells[n - 1] = v.length ? v[v.length - 1] : "";
      st.cells[n] = v.length === 2 ? v[0] : "";
    }

    function type(d) {
      if (st.locked || st.done) return;
      st.wrong = null;
      st.hot = null;
      d = String(d);
      if (isAdd && st.cursor === lastCol) {
        setLead((st.lead.length >= 2 ? "" : st.lead) + d);
      } else {
        st.cells[st.cursor] = d;
        if (st.cursor < lastCol) st.cursor++;
      }
      render();
    }

    function del() {
      if (st.locked || st.done) return;
      st.wrong = null;
      if (isAdd && st.cursor === lastCol && st.lead) setLead(st.lead.slice(0, -1));
      else if (st.cells[st.cursor] && !(isAdd && st.cursor === lastCol)) st.cells[st.cursor] = "";
      else if (st.cursor > 0) {
        st.cursor--;
        st.cells[st.cursor] = "";
      }
      render();
    }

    function focusCell(i) {
      if (st.locked || st.done) return;
      i = Math.min(i, lastCol);
      st.cursor = i;
      if (isAdd && i === lastCol) setLead("");
      else st.cells[i] = "";
      st.wrong = null;
      render();
    }

    function toggleCarry(i) {
      if (st.locked || st.done) return;
      st.carry[i] = !st.carry[i];
      st.hot = null;
      hooks.tap && hooks.tap();
      render();
    }

    // Borrow from column k (tap on its top digit), or undo that borrow.
    function borrow(k) {
      if (st.locked || st.done) return;
      st.hot = null;
      if (st.lent[k] && !st.lent[k - 1]) {
        st.cur[k]++;
        st.cur[k - 1] -= 10;
        st.lent[k]--;
        st.got[k - 1]--;
        hooks.tap && hooks.tap();
        return render();
      }
      // Can't give: already gave and its neighbour passed the ten on, it is a
      // zero, or its neighbour already got a ten.
      if (st.lent[k] || st.cur[k] === 0 || st.cur[k - 1] >= 10) {
        hooks.nope && hooks.nope(st.cur[k] === 0 ? "zero" : "no");
        const t = el.querySelector(`[data-top="${k}"]`);
        if (t) {
          t.classList.add("shake");
          setTimeout(() => t.classList.remove("shake"), 400);
        }
        return;
      }
      st.cur[k]--;
      st.cur[k - 1] += 10;
      st.lent[k]++;
      st.got[k - 1]++;
      hooks.tap && hooks.tap();
      render();
    }

    el.addEventListener("click", (e) => {
      const t = e.target.closest("[data-carry],[data-top],[data-cell]");
      if (!t) return;
      if (t.dataset.carry) toggleCarry(Number(t.dataset.carry));
      else if (t.dataset.top) borrow(Number(t.dataset.top));
      else focusCell(Number(t.dataset.cell));
    });

    // ---------- Checking ----------
    // { ok, noMarks } or { ok: false, col, kind }.
    function check() {
      const r = G.check(q, st.cells);
      if (r) return { ok: false, ...r };
      let noMarks = false;
      for (let i = 1; i < n; i++) {
        if (isAdd && c.carry[i] && !st.carry[i]) noMarks = true;
        if (!isAdd && c.lent[i] && !st.lent[i]) noMarks = true;
      }
      return { ok: true, noMarks };
    }

    const isEmpty = () => st.cells.every((x) => x === "");

    // After a mistake: mark the column, clear it and everything to its left,
    // and point at what was missing.
    function markWrong(r) {
      st.wrong = r.col;
      for (let i = r.col; i < width; i++) st.cells[i] = "";
      if (isAdd && r.col === lastCol) st.lead = "";
      st.cursor = r.col;
      if (r.kind === "carry") st.hot = { col: r.col, what: "carry" };
      else if (r.kind === "noBorrow" && r.col + 1 < n) st.hot = { col: r.col + 1, what: "top" };
      else st.hot = null;
      render();
    }

    // Shows the right answer and the marks (after the second mistake, or to show
    // the missing carries next to a right answer).
    function fill() {
      c.res.forEach((d, i) => (st.cells[i] = String(d)));
      if (isAdd) {
        for (let i = 1; i < n; i++) st.carry[i] = !!c.carry[i];
      } else {
        st.cur = c.cur.slice();
        st.lent = c.lent.slice();
        st.got = c.got.slice();
      }
      st.done = true;
      st.wrong = null;
      st.hot = null;
      render();
    }

    function finish() {
      st.done = true;
      st.hot = null;
      render();
      el.querySelector(".board").classList.add("solved");
    }

    // ---------- Walk-through ----------
    function resetAll() {
      st.cells = Array(width).fill("");
      st.lead = "";
      st.cursor = 0;
      st.carry = Array(n).fill(false);
      st.cur = c.A.slice();
      st.lent = Array(n).fill(0);
      st.got = Array(n).fill(0);
      st.wrong = null;
      st.hot = null;
      st.done = false;
    }

    // Plays the solution: every column, every carry and borrow, with speech.
    async function walkthrough(pace = 1) {
      st.locked = true;
      resetAll();
      render();
      const pause = (ms) => wait(ms * pace);
      await pause(400);
      if (n > 1) await say([P("onesFirst")]);
      for (const step of c.steps) {
        if (!el.isConnected) return;
        if (step.type === "write") {
          st.cursor = step.col;
          render();
          await pause(250);
          let lead;
          if (isAdd) {
            const items = [];
            if (step.a !== undefined) items.push(num(step.a));
            if (step.b !== undefined) items.push(P("and"), num(step.b));
            if (step.cin) items.push(P("plusCarry"));
            lead = items.length > 1 ? [...items, P("equals"), end(num(step.sum))] : [P("write"), end(num(step.writes))];
          } else {
            lead = step.b !== undefined ? [num(step.top), P("minus"), num(step.b), P("equals"), end(num(step.writes))] : [P("write"), end(num(step.writes))];
          }
          await say(lead);
          if (isAdd && step.col === lastCol) setLead(String(step.writes));
          else st.cells[step.col] = String(step.writes);
          render();
          await pause(350);
        } else if (step.type === "carry") {
          await say([P("write"), num(c.res[step.col - 1]), P("carryTo"), end({ key: "place.to." + step.col, text: place(step.col).to })]);
          st.carry[step.col] = true;
          st.hot = { col: step.col, what: "carry" };
          render();
          await pause(450);
          st.hot = null;
        } else if (step.type === "lend") {
          const k = step.from;
          st.hot = { col: k, what: "top" };
          render();
          await say([P(step.zero ? "lendZero" : k === 1 ? "lendOnes" : "lendTens")]);
          st.cur[k]--;
          st.cur[k - 1] += 10;
          st.lent[k]++;
          st.got[k - 1]++;
          st.hot = null;
          render();
          await pause(500);
        }
      }
      st.done = true;
      st.locked = false;
      render();
      el.querySelector(".board").classList.add("solved");
    }

    render();
    return {
      q,
      cols: c,
      type,
      del,
      check,
      markWrong,
      fill,
      finish,
      walkthrough,
      isEmpty,
      lock(v) {
        st.locked = v;
        render();
      },
      get state() {
        return st;
      },
    };
  }

  // ---------- Place-value blocks (the help picture) ----------
  // One box per place, hundreds on the left. Addition: the top number's pieces,
  // the bottom number's in a lighter shade, a carried piece in amber; a box that
  // reaches ten says "10 → 1". Subtraction: the top number after borrowing, the
  // received ten in amber, the borrowed piece faded, and the pieces taken away crossed out.
  function blocksHtml(q) {
    const c = G.columns(q);
    const boxes = [];
    for (let i = c.n - 1; i >= 0; i--) {
      const P = D.PLACES[i];
      const pieces = [];
      const piece = (cls) => pieces.push(`<i class="${P.key} ${cls}"></i>`);
      let note = "";
      if (q.t === "add") {
        for (let k = 0; k < (c.A[i] || 0); k++) piece("a");
        for (let k = 0; k < (c.B[i] || 0); k++) piece("b");
        if (c.carry[i]) piece("c");
        const s = (c.A[i] || 0) + (c.B[i] || 0) + c.carry[i];
        if (s >= 10) note = `<span class="bnote">10 ← 1</span>`;
      } else {
        const keep = c.A[i] - c.lent[i];
        const take = c.B[i] || 0;
        const list = [];
        for (let k = 0; k < keep; k++) list.push("a");
        if (c.got[i]) for (let k = 0; k < 10; k++) list.push("c");
        // Cross out from the end: the received ten first, as when counting back.
        for (let k = 0; k < take; k++) list[list.length - 1 - k] += " x";
        list.forEach((cls) => piece(cls));
        if (c.lent[i]) piece("gone");
      }
      boxes.push(
        `<div class="bbox p-${P.key}"><div class="blbl">${P.letter}</div><div class="bpieces">${pieces.join("")}</div>${note}</div>`
      );
    }
    return `<div class="blocks" dir="ltr">${boxes.join("")}</div>`;
  }

  App.column = { create, blocksHtml };
})();
