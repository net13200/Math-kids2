/* Screens: home, the session (column exercises and a game round), the
 * "הֲיָדַעְתָּ?" introductions, stickers and the parent area. */
(() => {
  "use strict";

  const App = window.App;
  const D = App.data;
  const G = App.gen;
  const N = App.num;
  const S = App.store;
  const A = App.audio;
  const C = App.column;

  const $app = document.getElementById("app");

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  // ---------- Speech segments ----------
  function gender() {
    const p = S.profile();
    return p && p.gender === "f" ? "f" : "m";
  }
  const seg = {
    p(name, g = gender()) {
      const v = D.PHRASES[name];
      if (typeof v === "string") return { key: "p." + name, text: v };
      return { key: `p.${name}.${g}`, text: v[g] };
    },
    praise() {
      const i = Math.floor(Math.random() * D.PHRASES.praise.length);
      return { key: "p.praise." + i, text: D.PHRASES.praise[i] };
    },
    num: (n) => ({ key: "num." + n, text: N.words(n) }),
    op: (op) => D.OPS[op],
    name: () => ({ key: null, text: (S.profile() || {}).name || "" }),
    tip: (t, lv) => ({ key: `tip.${t}.${lv}`, text: G.level(t, lv).tip }),
  };
  const ask = (s) => ({ ...s, text: s.text + "?" });
  // "כַּמָּה זֶה אַרְבָּעִים וְחָמֵשׁ וְעוֹד שְׁלוֹשִׁים וָשֵׁשׁ?"
  const questionSpeech = (q) => [seg.p("howMuch"), seg.num(q.a), seg.op(q.t === "add" ? "+" : "-"), ask(seg.num(q.b))];

  // ---------- Guide character: a red car ----------
  const GUIDE = `
  <svg class="guide car" viewBox="0 0 150 112" aria-hidden="true">
    <ellipse cx="76" cy="104" rx="60" ry="5" fill="#3a2e5c" opacity=".12"/>
    <path d="M38 56 C 42 26, 58 14, 80 14 C 104 14, 118 28, 122 56 Z" fill="#e63946"/>
    <path d="M47 54 C 50 34, 60 24, 76 23 L 76 54 Z" fill="#d7f1fb"/>
    <path d="M84 23 C 99 24, 109 34, 113 54 L 84 54 Z" fill="#d7f1fb"/>
    <path d="M102 29 L 95 47" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>
    <path d="M8 70 C 8 59, 16 54, 30 54 L 128 54 C 139 54, 144 61, 144 70 L 144 84 C 144 90, 140 94, 134 94 L 16 94 C 10 94, 8 90, 8 84 Z" fill="#e63946"/>
    <path d="M22 63 L 134 63" stroke="#ff8f9a" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>
    <path d="M80 56 L 80 90" stroke="#c22f3b" stroke-width="2.4"/>
    <rect x="86" y="66" width="10" height="3.6" rx="1.8" fill="#c22f3b"/>
    <rect x="138" y="62" width="6" height="9" rx="2.5" fill="#ffd0d0"/>
    <ellipse cx="57" cy="40" rx="7" ry="9" fill="#fff"/>
    <ellipse cx="70" cy="40" rx="6.5" ry="8.5" fill="#fff"/>
    <circle class="pupil" cx="54.5" cy="41.5" r="3.6" fill="#3a2e5c"/>
    <circle class="pupil" cx="67.6" cy="41.5" r="3.4" fill="#3a2e5c"/>
    <circle cx="53.6" cy="40" r="1.2" fill="#fff"/>
    <circle cx="66.7" cy="40" r="1.1" fill="#fff"/>
    <ellipse cx="17" cy="66" rx="5.5" ry="6.5" fill="#ffd166"/>
    <circle cx="34" cy="76" r="4" fill="#ff9fb5" opacity=".6"/>
    <path class="mouth" d="M12 78 Q 21 88, 30 78" stroke="#3a2e5c" stroke-width="2.6" fill="#ff7a8a" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="4" y="86" width="22" height="7" rx="3.5" fill="#cfc8dd"/>
    <g class="wheel" style="transform-origin:42px 94px"><circle cx="42" cy="94" r="14" fill="#3a2e5c"/><circle cx="42" cy="94" r="6" fill="#d9d4e4"/><path d="M42 82 V 88 M42 100 V 106 M30 94 H 36 M48 94 H 54" stroke="#5b4f80" stroke-width="2.5"/></g>
    <g class="wheel" style="transform-origin:112px 94px"><circle cx="112" cy="94" r="14" fill="#3a2e5c"/><circle cx="112" cy="94" r="6" fill="#d9d4e4"/><path d="M112 82 V 88 M112 100 V 106 M100 94 H 106 M118 94 H 124" stroke="#5b4f80" stroke-width="2.5"/></g>
  </svg>`;

  async function talk(segments) {
    const g = document.querySelector(".guide");
    g && g.classList.add("talking");
    await A.say(segments);
    g && g.classList.remove("talking");
  }

  // ---------- Icons ----------
  const ICON = {
    speaker: `<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9H3z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.8 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    close: `<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>`,
    play: `<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    next: `<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    home: `<svg viewBox="0 0 24 24"><path d="M3 11.5L12 4l9 7.5M5.5 9.8V20h13V9.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    lock: `<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`,
    book: `<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" fill="currentColor"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5z" fill="currentColor" opacity=".55"/><path d="M12 7.2l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z" fill="#fff"/></svg>`,
    replay: `<svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2.1-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M4 3.5v4.5h4.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  };

  // ---------- Router ----------
  let view = null; // cleanup hook of the current screen
  function show(html, cls) {
    A.stop();
    if (view && view.cleanup) view.cleanup();
    view = {};
    $app.className = "screen " + (cls || "");
    $app.innerHTML = html;
    $app.scrollTop = 0;
    return view;
  }
  const $ = (sel) => $app.querySelector(sel);
  const $$ = (sel) => [...$app.querySelectorAll(sel)];
  function on(sel, evt, fn) {
    const e = typeof sel === "string" ? $(sel) : sel;
    if (e) e.addEventListener(evt, fn);
  }

  function start() {
    const p = S.profile();
    if (p) A.setRate(p.rate);
    if (!p) welcome();
    else home();
  }

  // ---------- First run (parent-facing) ----------
  function welcome() {
    show(
      `<div class="parent-page welcome">
        <div class="hero">${GUIDE}</div>
        <h1>ברוכים הבאים ל<span class="brand">${D.APP_NAME}</span></h1>
        <p>חיבור וחיסור במאונך, כמו בחוברת: מתחילים מתרגילים קלים, ואתם מוסיפים קושי בהדרגה — עד חיסור תלת־ספרתי עם המרה.</p>
        <p class="muted">כל המידע נשמר על המכשיר הזה בלבד. אין חשבון, אין שרת, אין פרסומות.</p>
        <button class="btn primary" id="go">יצירת פרופיל לילד</button>
      </div>`,
      "parent"
    );
    on("#go", "click", () => newKidForm(true));
  }

  function newKidForm(first) {
    show(
      `<div class="parent-page">
        <h1>פרופיל חדש</h1>
        <label class="field"><span>שם הילד</span><input type="text" id="name" maxlength="20" autocomplete="off" /></label>
        <div class="field"><span>פנייה</span>
          <div class="seg-ctl" id="gender"><button class="on" data-v="m">בּוֹא (בן)</button><button data-v="f">בּוֹאִי (בת)</button></div></div>
        <p class="muted">חיבור וחיסור מתחילים מהרמה הראשונה. באזור ההורים בוחרים מה מתרגלים ומעלים רמה כשמוכנים.</p>
        <p class="error" id="err" hidden></p>
        <button class="btn primary" id="save">שמירה</button>
        <button class="btn" id="cancel">ביטול</button>
      </div>`,
      "parent"
    );
    segCtl("#gender");
    on("#cancel", "click", () => (first ? welcome() : parentHome()));
    on("#save", "click", () => {
      const name = $("#name").value.trim();
      if (!name) {
        $("#err").textContent = "צריך שם — הדמות פונה אל הילד בשמו.";
        $("#err").hidden = false;
        $("#name").focus();
        return;
      }
      const p = S.newProfile();
      p.name = name;
      p.gender = $("#gender .on").dataset.v;
      S.saveProfile(p);
      first ? home() : parentHome();
    });
  }

  function segCtl(sel, onChange) {
    $$(sel + " button").forEach((b) =>
      b.addEventListener("click", () => {
        $$(sel + " button").forEach((x) => x.classList.toggle("on", x === b));
        onChange && onChange(b.dataset.v);
      })
    );
  }

  // ---------- Home ----------
  function home() {
    const p = S.profile();
    if (!p) return welcome();
    A.setRate(p.rate);
    const kids = S.profiles();
    const kidChips =
      kids.length > 1
        ? `<div class="kid-chips">${kids
            .map((k) => `<button class="kid ${k.id === p.id ? "on" : ""}" data-id="${k.id}">${esc(k.name)}</button>`)
            .join("")}</div>`
        : "";
    const v = show(
      `<button class="corner lock" id="lock" aria-label="אזור הורים (לחיצה ארוכה)">
        <svg class="ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="19"/></svg>${ICON.lock}
      </button>
      ${kidChips}
      <div class="home-guide" id="guide"><div class="bubble">שָׁלוֹם ${esc(p.name)}!</div>${GUIDE}<div class="road"></div></div>
      <button class="play-btn" id="play" aria-label="מתחילים">${ICON.play}</button>
      <button class="round-btn" id="stickers" aria-label="המדבקות שלי">${ICON.book}<span>${p.stickers.length}</span></button>`,
      "home"
    );
    const greet = () => talk([seg.p("hello"), seg.name(), seg.p("letsGo")]);
    on("#guide", "click", () => {
      A.unlock();
      greet();
    });
    on("#play", "click", async () => {
      A.unlock();
      A.sfx.tap();
      $("#guide").classList.add("drive");
      await wait(450);
      startSession();
    });
    on("#stickers", "click", () => {
      A.unlock();
      A.sfx.tap();
      stickerBook();
    });
    $$(".kid").forEach((b) =>
      b.addEventListener("click", () => {
        A.unlock();
        S.switchTo(b.dataset.id);
        home();
      })
    );
    longPress($("#lock"), () => parentGate());
    v.timer = setTimeout(greet, 400);
    v.cleanup = () => clearTimeout(v.timer);
  }

  function longPress(btn, fn) {
    let t = null;
    const cancel = () => {
      clearTimeout(t);
      btn.classList.remove("holding");
    };
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      btn.classList.add("holding");
      t = setTimeout(() => {
        btn.classList.remove("holding");
        fn();
      }, 1200);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => btn.addEventListener(ev, cancel));
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // ---------- Sticker book ----------
  function stickerHtml(s, extra = "", style = "") {
    const label = s.gold ? `<span class="lvl">${esc(D.topic(s.t).short)} ${s.lv}</span>` : "";
    return `<div class="sticker got ${s.gold ? "gold" : ""} ${extra}" style="${style}"><span class="emoji">${s.e}</span>${label}</div>`;
  }

  function stickerBook() {
    const p = S.profile();
    const empty = Math.max(6, 12 - p.stickers.length);
    const cells = p.stickers.map((s) => stickerHtml(s)).join("") + `<div class="sticker"></div>`.repeat(empty);
    show(
      `<div class="topbar"><button class="icon-btn" id="back" aria-label="חזרה">${ICON.home}</button></div>
       <div class="sticker-grid">${cells}</div>`,
      "stickers"
    );
    on("#back", "click", home);
    if (!p.stickers.length) talk([seg.p("noStickersYet")]);
  }

  // ---------- Session ----------
  let session = null;

  function startSession() {
    const p = S.profile();
    const sessionNo = p.sessions + 1;
    const tasks = S.planSession(p, sessionNo);
    if (!tasks.length) return noTopics();
    p.sessions = sessionNo;
    S.saveProfile(p);
    const game = S.planGame(p, sessionNo);
    session = { p, no: sessionNo, tasks, i: 0, requeued: new Set(), gold: [], total: tasks.length + (game ? 1 : 0), doneCount: 0, game };
    runTask();
  }

  function noTopics() {
    show(
      `<div class="parent-page">
        <div class="hero small">${GUIDE}</div>
        <h2>אין נושא פעיל</h2>
        <p>כדי להתחיל, ההורה מפעיל באזור ההורים לפחות נושא אחד לתרגול.</p>
        <button class="btn primary" id="gate">לאזור ההורים</button>
        <button class="btn" id="back">חזרה</button>
      </div>`,
      "parent"
    );
    on("#gate", "click", parentGate);
    on("#back", "click", home);
  }

  function sessionShell(stageHtml, cls) {
    const dots = Array.from({ length: session.total }, (_, k) => {
      const isGame = session.game && k === session.total - 1;
      return `<i class="${k < session.doneCount ? "on" : ""}${isGame ? " game" : ""}"></i>`;
    }).join("");
    const v = show(
      `<div class="topbar">
         <button class="icon-btn" id="exit" aria-label="יציאה">${ICON.close}</button>
         <div class="dots" aria-hidden="true">${dots}</div>
         <button class="icon-btn speaker" id="again" aria-label="שמע שוב">${ICON.speaker}</button>
       </div>
       <div class="stage ${cls || ""}">${stageHtml}</div>`,
      "session"
    );
    on("#exit", "click", () => {
      session = null;
      home();
    });
    on("#again", "click", () => v.replay && v.replay());
    return v;
  }

  function runTask() {
    if (!session) return;
    if (session.i >= session.tasks.length) return session.game ? runGame() : endSession();
    const q = session.tasks[session.i];
    // The first time a level comes up, the book's "הֲיָדַעְתָּ?" comes first.
    if (!S.hasSeen(session.p, q.t, q.lv)) return intro(q.t, q.lv, () => exercise(q, finishTask));
    exercise(q, finishTask);
  }

  function finishTask(q, res) {
    if (!session) return;
    session.doneCount++;
    const r = S.record(session.p, q, res.firstTry, session.no, res);
    if (r.levelPassed) session.gold.push(r.levelPassed);
    session.i++;
    runTask();
  }

  // An exercise solved inside a game: recorded, but the game decides what comes next.
  function recordGameTask(q, res) {
    if (!session) return;
    const r = S.record(session.p, q, res.firstTry, session.no, { ...res, game: session.game.id });
    if (r.levelPassed) session.gold.push(r.levelPassed);
  }

  async function endSession() {
    const s = session;
    session = null;
    const got = [S.addSticker(s.p), ...s.gold.map((g) => S.addSticker(s.p, g))];
    const stickers = got.map((st, i) => stickerHtml(st, "pop", `animation-delay:${0.4 + i * 0.3}s`)).join("");
    show(
      `<div class="end">
        <div class="confetti" aria-hidden="true">${"<i></i>".repeat(14)}</div>
        <div class="home-guide happy">${GUIDE}</div>
        <h1>כׇּל הַכָּבוֹד ${esc(s.p.name)}!</h1>
        <div class="new-stickers">${stickers}</div>
        <button class="play-btn small" id="home" aria-label="הביתה">${ICON.home}</button>
      </div>`,
      "end"
    );
    on("#home", "click", home);
    A.sfx.sticker();
    await wait(500);
    const segs = [seg.p("wellDone"), seg.name(), seg.p("done"), seg.p("newSticker")];
    if (s.gold.length) segs.push(seg.p("levelUp"));
    talk(segs);
  }

  // ---------- "הֲיָדַעְתָּ?" ----------
  // The book's tip for the level, and its worked example played column by column.
  function intro(t, lv, next) {
    const L = G.level(t, lv);
    const q = { t, lv, a: L.demo[0], b: L.demo[1] };
    const v = sessionShell(
      `<div class="intro">
         <div class="intro-head"><div class="mini-guide">${GUIDE}</div>
           <div class="tip"><b>${esc(seg.p("didYouKnow").text)}</b> ${esc(L.tip)}</div></div>
         <div class="demo-label">דּוּגְמָה</div>
         <div class="board-wrap" id="board"></div>
         <div class="intro-btns">
           <button class="icon-btn" id="replay" aria-label="שוב">${ICON.replay}</button>
           <button class="btn primary go" id="go" hidden>${esc(seg.p("letsTry").text)}</button>
         </div>
       </div>`,
      "intro-stage"
    );
    let alive = true;
    let board = null;
    v.cleanup = () => (alive = false);
    async function play() {
      $("#go").hidden = true;
      $("#replay").hidden = true;
      board = C.create(q, $("#board"), { say: talk });
      await talk([seg.p("didYouKnow"), seg.tip(t, lv)]);
      if (!alive) return;
      await board.walkthrough();
      if (!alive) return;
      $("#go").hidden = false;
      $("#replay").hidden = false;
      talk([seg.p("letsTry")]);
    }
    v.replay = play;
    on("#replay", "click", play);
    on("#go", "click", () => {
      A.sfx.tap();
      S.markSeen(session.p, t, lv);
      next();
    });
    play();
  }

  // ---------- A column exercise ----------
  // done(q, { firstTry, kind, noMarks }) is called when the child moves on.
  function exercise(q, done, opts = {}) {
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, "del", 0, "ok"]
      .map((k) => {
        const label = k === "del" ? "⌫" : k === "ok" ? "✓" : k;
        const aria = k === "del" ? ` aria-label="מחיקה"` : k === "ok" ? ` aria-label="בדיקה"` : "";
        return `<button class="key ${k === "ok" ? "ok" : ""}" data-k="${k}"${aria}>${label}</button>`;
      })
      .join("");
    const v = sessionShell(
      `${opts.header || ""}
       <div class="board-wrap" id="board"></div>
       <div class="help-area"><div class="visual" id="visual" hidden>${C.blocksHtml(q)}</div></div>
       <div class="ex-tools"><button class="help-btn" id="help">💡 עזרה</button></div>
       <div class="answers" id="answers"><div class="keypad" dir="ltr">${keys}</div></div>`,
      "ex-stage"
    );
    let attempts = 0;
    let firstKind = null;
    let busy = false;
    const board = C.create(q, $("#board"), {
      say: talk,
      tap: () => A.sfx.tap(),
      nope: (why) => {
        A.sfx.soft();
        if (why === "zero") talk([seg.p("zeroCantLend")]);
      },
    });
    const prompt = () => talk(questionSpeech(q));
    v.replay = prompt;

    const showHelp = () => {
      $("#visual").hidden = false;
      $("#help").hidden = true;
      $(".stage").classList.add("with-help");
    };
    on("#help", "click", () => {
      A.sfx.tap();
      showHelp();
    });

    function nextButton(res) {
      $("#answers").innerHTML = `<button class="next-btn" id="next" aria-label="הלאה">${ICON.next}</button>`;
      $(".ex-tools").hidden = true;
      on("#next", "click", () => {
        A.sfx.tap();
        done(q, res);
      });
    }

    async function right(r) {
      busy = true;
      A.sfx.correct();
      const res = { firstTry: attempts === 0, kind: firstKind, noMarks: r.noMarks };
      if (r.noMarks) {
        // Right, but the carries / borrows were not written: show them.
        board.fill();
        $("#board .board").classList.add("solved");
        await talk([seg.p("marksReminder")]);
        return nextButton(res);
      }
      board.finish();
      if (attempts === 0 && Math.random() < 0.4) await talk([seg.praise()]);
      else await wait(900);
      done(q, res);
    }

    async function wrong(r) {
      attempts++;
      firstKind = firstKind || r.kind;
      A.sfx.soft();
      busy = true;
      if (attempts === 1) {
        // First miss: the column is marked and cleared, the blocks appear, and
        // the guide points at what to look at.
        board.markWrong(r);
        showHelp();
        const place = D.PLACES[r.col];
        const segs = [seg.p("checkColumn"), { key: "place.the." + r.col, text: place.the + "." }];
        if (r.kind === "carry") segs.push(seg.p("hintCarry"));
        if (r.kind === "noBorrow") segs.push(seg.p("hintBorrow"));
        await talk(segs);
        busy = false;
        return;
      }
      // Second miss: the solution, step by step; the exercise comes back later.
      $("#visual").hidden = true;
      $(".stage").classList.remove("with-help");
      $(".ex-tools").hidden = true;
      $("#answers").innerHTML = "";
      if (session && !opts.noRequeue && !session.requeued.has(G.key(q))) {
        session.requeued.add(G.key(q));
        session.tasks.splice(Math.min(session.tasks.length, session.i + 3), 0, { ...q });
        session.total++;
      }
      await talk([seg.p("showHow")]);
      await board.walkthrough();
      nextButton({ firstTry: false, kind: firstKind });
    }

    $$(".key").forEach((btn) =>
      btn.addEventListener("click", () => {
        if (busy) return;
        const k = btn.dataset.k;
        A.sfx.tap();
        if (k === "del") return board.del();
        if (k === "ok") {
          if (board.isEmpty()) return;
          const r = board.check();
          return r.ok ? right(r) : wrong(r);
        }
        board.type(k);
      })
    );
    prompt();
    return v;
  }

  // ---------- Game rounds ----------
  function runGame() {
    const g = session.game;
    if (g.id === "match") return matchGame(g);
    if (g.id === "ladder") return ladderGame(g);
    if (g.id === "pyramid") return pyramidGame(g);
    endSession();
  }

  async function gameWon() {
    session.doneCount++;
    $$(".game-board").forEach((b) => b.classList.add("won"));
    A.sfx.sticker();
    await talk([seg.p("gameWon")]);
    await wait(400);
    endSession();
  }

  // Exercise card: the exercise written in a small column.
  const miniColumn = (q, cls = "") =>
    `<span class="mini ${cls}" dir="ltr"><span>${q.a}</span><span><b>${G.sign(q.t)}</b>${q.b}</span></span>`;

  // Matching: solve each exercise, then touch its answer.
  function matchGame(g) {
    if (!g.state) {
      const answers = shuffle([...g.items.map(G.answer), g.extra]);
      g.state = { answers, solved: {}, matched: {}, pending: null, first: true };
    }
    const st = g.state;
    const colors = ["c1", "c2", "c3", "c4"];
    const cards = g.items
      .map((q, i) => {
        const m = st.matched[i] !== undefined;
        const s = st.solved[i] !== undefined;
        return `<button class="m-item ${m ? "done " + colors[i] : ""} ${st.pending === i ? "pending" : ""}" data-i="${i}" ${m ? "disabled" : ""}>
          <span class="m-emoji">${m ? g.theme.to : g.theme.from}</span>${miniColumn(q)}${s ? `<span class="m-ans" dir="ltr">${st.solved[i]}</span>` : ""}</button>`;
      })
      .join("");
    const answers = st.answers
      .map((n, j) => {
        const i = Object.keys(st.matched).find((k) => st.matched[k] === j);
        return `<button class="m-target ${i !== undefined ? "done " + colors[i] : ""}" data-j="${j}" ${i !== undefined ? "disabled" : ""}>
          <span class="m-emoji">${g.theme.to}</span><span class="m-num" dir="ltr">${n}</span></button>`;
      })
      .join("");
    const v = sessionShell(
      `<div class="game-board match">
         <div class="m-items">${cards}</div>
         <div class="m-targets">${answers}</div>
       </div>`,
      "game-stage"
    );
    const say = () => talk([seg.p(st.pending !== null ? "whichFlower" : "matchStart")]);
    v.replay = say;
    if (st.first || st.pending !== null) say();
    st.first = false;

    $$(".m-item").forEach((b) =>
      b.addEventListener("click", () => {
        const i = Number(b.dataset.i);
        A.sfx.tap();
        if (st.solved[i] !== undefined) {
          st.pending = i;
          $$(".m-item").forEach((x) => x.classList.toggle("pending", x === b));
          return talk([seg.p("whichFlower")]);
        }
        exercise(
          g.items[i],
          (q, res) => {
            recordGameTask(q, res);
            st.solved[i] = G.answer(q);
            st.pending = i;
            matchGame(g);
          },
          { noRequeue: true, header: `<div class="game-chip">${g.theme.from}</div>` }
        );
      })
    );
    $$(".m-target").forEach((b) =>
      b.addEventListener("click", async () => {
        if (st.pending === null) {
          b.classList.add("shake");
          setTimeout(() => b.classList.remove("shake"), 400);
          return talk([seg.p("matchStart")]);
        }
        const j = Number(b.dataset.j);
        if (st.answers[j] === st.solved[st.pending]) {
          A.sfx.correct();
          st.matched[st.pending] = j;
          st.pending = null;
          if (Object.keys(st.matched).length === g.items.length) {
            matchGame(g);
            return gameWon();
          }
          matchGame(g);
        } else {
          A.sfx.soft();
          b.classList.add("shake");
          setTimeout(() => b.classList.remove("shake"), 400);
        }
      })
    );
  }

  // Ladder: each answer is the next rung's top number, up to the sweets.
  function ladderGame(g) {
    if (!g.state) g.state = { at: 0, first: true };
    const st = g.state;
    const rungs = g.chain
      .map((q, i) => {
        const solved = i < st.at;
        const top = i <= st.at ? q.a : "?";
        const ans = solved ? G.answer(q) : "?";
        return `<div class="rung ${solved ? "solved" : ""} ${i === st.at ? "now" : ""}" data-i="${i}">
          <span class="rq" dir="ltr"><b>${top}</b> ${G.sign(q.t)} ${q.b} = <b class="${solved ? "" : "slot"}">${ans}</b></span>
          ${i === st.at ? `<span class="climber">${GUIDE}</span>` : ""}</div>`;
      })
      .reverse()
      .join("");
    const v = sessionShell(
      `<div class="game-board ladder">
         <div class="treats" aria-hidden="true">🍬🍭🍫🍬</div>
         <div class="rails">${rungs}</div>
         <button class="btn primary go" id="go">${st.at < g.chain.length ? "לַשָּׁלָב הַבָּא" : ""}</button>
       </div>`,
      "game-stage"
    );
    const say = () => talk([seg.p("ladderStart")]);
    v.replay = say;
    if (st.first) say();
    st.first = false;
    const solve = () => {
      A.sfx.tap();
      const q = g.chain[st.at];
      exercise(
        q,
        (q2, res) => {
          recordGameTask(q2, res);
          st.at++;
          if (st.at >= g.chain.length) {
            ladderGame(g);
            $(".ladder .go").hidden = true;
            return gameWon();
          }
          ladderGame(g);
        },
        { noRequeue: true, header: `<div class="game-chip">🪜 ${st.at + 1}/${g.chain.length}</div>` }
      );
    };
    on("#go", "click", solve);
    on(".rung.now", "click", solve);
  }

  // Pyramid: every brick is the sum of the two below it.
  function pyramidGame(g) {
    if (!g.state) g.state = { at: 0, first: true };
    const st = g.state;
    // Bricks above the base, in solving order: middle left, middle right, top.
    const slots = [
      [1, 0],
      [1, 1],
      [2, 0],
    ];
    const rows = g.rows
      .map((row, r) =>
        `<div class="prow">${row
          .map((n, k) => {
            const idx = slots.findIndex(([rr, kk]) => rr === r && kk === k);
            const known = r === 0 || idx < st.at;
            return `<div class="brick r${r} ${idx === st.at ? "now" : ""} ${known ? "" : "slot"}" ${idx === st.at ? `id="now"` : ""}>${known ? n : "?"}</div>`;
          })
          .join("")}</div>`
      )
      .reverse()
      .join("");
    const v = sessionShell(
      `<div class="game-board pyramid">
         <div class="flag" aria-hidden="true">🚩</div>
         <div class="prows" dir="ltr">${rows}</div>
         <button class="btn primary go" id="go">לַלְּבֵנָה הַבָּאָה</button>
       </div>`,
      "game-stage"
    );
    const say = () => talk([seg.p("pyramidStart")]);
    v.replay = say;
    if (st.first) say();
    st.first = false;
    const solve = () => {
      A.sfx.tap();
      exercise(
        g.tasks[st.at],
        (q, res) => {
          recordGameTask(q, res);
          st.at++;
          if (st.at >= g.tasks.length) {
            pyramidGame(g);
            $(".pyramid .go").hidden = true;
            return gameWon();
          }
          pyramidGame(g);
        },
        { noRequeue: true, header: `<div class="game-chip">🧱 ${st.at + 1}/${g.tasks.length}</div>` }
      );
    };
    on("#go", "click", solve);
    on("#now", "click", solve);
  }

  // ---------- Parent gate ----------
  // A two-digit multiplication: a second-grader may know 3 × 4.
  function parentGate() {
    const a = 12 + Math.floor(Math.random() * 8);
    const b = 3 + Math.floor(Math.random() * 7);
    let entry = "";
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, "⌫", 0, "✓"].map((k) => `<button class="key" data-k="${k}">${k}</button>`).join("");
    show(
      `<div class="topbar"><button class="icon-btn" id="back" aria-label="חזרה">${ICON.close}</button></div>
       <div class="gate">
         <p>להורים: כמה זה</p>
         <div class="q" dir="ltr">${a} × ${b} = <span id="entry">?</span></div>
         <div class="keypad" dir="ltr">${keys}</div>
       </div>`,
      "parent gate-screen"
    );
    on("#back", "click", home);
    $$(".key").forEach((btn) =>
      btn.addEventListener("click", () => {
        const k = btn.dataset.k;
        if (k === "⌫") entry = entry.slice(0, -1);
        else if (k === "✓") {
          if (Number(entry) === a * b) return parentHome();
          entry = "";
          $(".q").classList.add("shake");
          setTimeout(() => $(".q") && $(".q").classList.remove("shake"), 400);
        } else if (entry.length < 3) entry += k;
        $("#entry").textContent = entry || "?";
      })
    );
  }

  // ---------- Parent area ----------
  // Re-render the parent page in place, keeping the scroll position.
  function refresh() {
    const y = $app.scrollTop;
    parentHome();
    $app.scrollTop = y;
  }

  function parentHome() {
    const p = S.profile();
    if (!p) return welcome();
    const kids = S.profiles()
      .map((k) => `<button class="chip ${k.id === p.id ? "on" : ""}" data-id="${k.id}">${esc(k.name)}</button>`)
      .join("");

    const sugg = S.suggestions(p)
      .map((s) => {
        const t = D.topic(s.t);
        const txt =
          s.dir === "up"
            ? `${esc(p.name)} ${p.gender === "f" ? "שולטת" : "שולט"} ב${t.short} ברמה ${s.lv - 1}. לעבור לרמה ${s.lv}: ${t.levels[s.lv - 1].d}?`
            : `${t.short} ברמה ${s.lv + 1} קשה כרגע (הרבה טעויות). לחזור לרמה ${s.lv}: ${t.levels[s.lv - 1].d}?`;
        return `<div class="sugg"><p>${txt}</p><div class="row-btns">
          <button class="btn small primary" data-accept="${s.t}" data-lv="${s.lv}">כן, ${s.dir === "up" ? "להעלות" : "להוריד"}</button>
          <button class="btn small" data-dismiss="${s.t}">לא עכשיו</button></div></div>`;
      })
      .join("");

    const topics = D.TOPICS.map((t) => {
      const cur = p.topics[t.id];
      const L = t.levels[cur.lv - 1];
      const ex = G.make(t.id, cur.lv);
      const ladder = t.levels
        .map((l, i) => `<li class="${i + 1 === cur.lv ? "cur" : i + 1 < cur.lv ? "past" : ""}"><span>${i + 1}</span>${esc(l.d)}</li>`)
        .join("");
      return `<div class="card-box topic ${cur.on ? "" : "off"}">
        <div class="topic-head">
          <h3>${t.name}</h3>
          <button class="switch ${cur.on ? "on" : ""}" data-toggle="${t.id}" role="switch" aria-checked="${cur.on}"
            aria-label="${t.name} — ${cur.on ? "פעיל" : "כבוי"}"><i></i></button>
        </div>
        <div class="lv-row">
          <div><div class="lv-line"><b>רמה ${cur.lv} מתוך ${t.levels.length}</b> · ${esc(L.d)}</div>
          <div class="muted">כמו בעמוד ${L.page} בחוברת</div></div>
          <div class="example">${miniColumn(ex)}</div>
        </div>
        <div class="lv-btns">
          <button class="btn lv" data-lvdown="${t.id}" ${cur.lv <= 1 ? "disabled" : ""}>הוֹרֵד רָמָה</button>
          <button class="btn lv primary" data-lvup="${t.id}" ${cur.lv >= t.levels.length ? "disabled" : ""}>הַעֲלֵה רָמָה</button>
        </div>
        <details class="lv-list"><summary>כל הרמות</summary><ol>${ladder}</ol></details>
      </div>`;
    }).join("");

    const games = D.GAMES.map(
      (g) => `<div class="game-row">
        <div><b>${g.name}</b><div class="muted">${g.d}</div></div>
        <button class="switch ${p.games[g.id] ? "on" : ""}" data-game="${g.id}" role="switch" aria-checked="${!!p.games[g.id]}" aria-label="${g.name}"><i></i></button>
      </div>`
    ).join("");

    const week = S.weekSummary(p);
    const pct = week.byTopic
      .map((x) => `<div><b>${x.pct == null ? "—" : x.pct + "%"}</b><span>${D.topic(x.t).short}</span></div>`)
      .join("");
    const kinds = Object.entries(week.kinds)
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `<li><b>${n}</b> ${esc(D.MISTAKES[k] || k)}</li>`)
      .join("");
    const kindsHtml =
      kinds || week.noMarks
        ? `<ul class="kinds">${kinds}${week.noMarks ? `<li><b>${week.noMarks}</b> תשובה נכונה בלי לרשום את ההמרה</li>` : ""}</ul>`
        : `<p class="muted">עוד אין טעויות השבוע.</p>`;
    const hard = S.hardFacts(p);
    const hardHtml = hard.length
      ? `<div class="facts">${hard.map((f) => `<span class="fact">${miniColumn(f.q)}</span>`).join("")}</div>
         ${
           p.focusHard
             ? `<p class="muted">הששן הבא יתחיל מהתרגילים האלה.</p>`
             : `<button class="btn" id="focus">לתרגל אותם שוב בששן הבא</button>`
         }`
      : `<p class="muted">עוד אין תרגילים שחוזרות בהם טעויות.</p>`;

    const voiceOk = A.hasHebrewVoice();
    const voiceHtml = voiceOk
      ? `<p class="muted">מושמע בקול העברי של המכשיר (${esc(A.voiceName())}).</p>`
      : `<p class="warn">לא נמצא קול עברי במכשיר. באייפון: הגדרות ← נגישות ← תוכן מדובר ← קולות ← עברית. באנדרואיד: הגדרות ← המרת טקסט לדיבור ← התקנת עברית.</p>`;

    show(
      `<div class="parent-page dash">
        <div class="dash-head">
          <h1>אזור הורים</h1>
          <button class="btn small" id="back">חזרה לילד</button>
        </div>
        <div class="kids">${kids}<button class="chip add" id="addKid">+ ילד נוסף</button></div>

        ${sugg ? `<div class="card-box suggs"><h2>הצעות</h2>${sugg}</div>` : ""}

        <h2 class="sec">מה מתרגלים</h2>
        <p class="muted">כל נושא מתחיל ברמה 1. מפעילים את מה שכבר נלמד, ומעלים רמה כשהילד מוכן — בסדר של החוברת.</p>
        ${topics}

        <div class="card-box">
          <h2>משחק בסוף כל ששן</h2>
          ${games}
        </div>

        <div class="card-box">
          <div class="topic-head">
            <h3>הצעות לעלות רמה</h3>
            <button class="switch ${p.autoProgress ? "on" : ""}" id="auto" role="switch" aria-checked="${p.autoProgress}" aria-label="הצעות לעלות רמה"><i></i></button>
          </div>
          <p class="muted">כשהילד עונה נכון בניסיון הראשון 8 מתוך 10 בשני ששנים שונים, תופיע כאן הצעה לעלות רמה (ואחרי הרבה טעויות — לרדת). הרמה לא משתנה בלי אישור שלכם.</p>
        </div>

        <div class="card-box">
          <h2>השבוע</h2>
          <div class="stats"><div><b>${week.n}</b><span>תרגילים</span></div>${pct}</div>
          <p class="muted">אחוז התשובות הנכונות בניסיון הראשון.</p>
          <h3 class="sub-h">סוגי טעויות</h3>
          ${kindsHtml}
        </div>

        <div class="card-box">
          <h2>תרגילים שמתקשים בהם</h2>
          ${hardHtml}
        </div>

        <div class="card-box">
          <h2>הגדרות</h2>
          <label class="field"><span>שם הילד</span><input type="text" id="name" maxlength="20" value="${esc(p.name)}" autocomplete="off" /></label>
          <div class="field"><span>פנייה</span>
            <div class="seg-ctl" id="gender"><button data-v="m" class="${p.gender === "m" ? "on" : ""}">בּוֹא (בן)</button><button data-v="f" class="${p.gender === "f" ? "on" : ""}">בּוֹאִי (בת)</button></div></div>
          <div class="field"><span>מהירות הקול</span>
            <div class="rate-row"><input type="range" id="rate" min="0.6" max="1.1" step="0.05" value="${p.rate}" /><button class="btn small" id="try">נסו</button></div></div>
          ${voiceHtml}
          <button class="btn" id="voice">בדיקת קול: כל המשפטים והמספרים</button>
          <button class="btn" id="intros">להציג שוב את ה"הֲיָדַעְתָּ?" של כל רמה</button>
        </div>

        <div class="card-box">
          <h2>גיבוי ונתונים</h2>
          <button class="btn" id="export">שמירת גיבוי לקובץ</button>
          <label class="btn file-btn">שחזור מגיבוי<input type="file" id="import" accept="application/json,.json" hidden /></label>
          ${S.profiles().length > 1 ? `<button class="btn danger" id="delKid">מחיקת הפרופיל של ${esc(p.name)}</button>` : ""}
          <button class="btn danger" id="reset">מחיקת כל הנתונים</button>
        </div>
      </div>`,
      "parent"
    );

    on("#back", "click", home);
    $$(".kids .chip[data-id]").forEach((b) =>
      b.addEventListener("click", () => {
        S.switchTo(b.dataset.id);
        refresh();
      })
    );
    on("#addKid", "click", () => newKidForm(false));
    $$("[data-accept]").forEach((b) =>
      b.addEventListener("click", () => {
        S.setLevel(p, b.dataset.accept, Number(b.dataset.lv));
        refresh();
      })
    );
    $$("[data-dismiss]").forEach((b) =>
      b.addEventListener("click", () => {
        S.dismiss(p, b.dataset.dismiss);
        refresh();
      })
    );
    $$("[data-toggle]").forEach((b) =>
      b.addEventListener("click", () => {
        const cur = p.topics[b.dataset.toggle];
        cur.on = !cur.on;
        S.saveProfile(p);
        refresh();
      })
    );
    $$("[data-game]").forEach((b) =>
      b.addEventListener("click", () => {
        p.games[b.dataset.game] = !p.games[b.dataset.game];
        S.saveProfile(p);
        refresh();
      })
    );
    $$("[data-lvup]").forEach((b) =>
      b.addEventListener("click", () => {
        S.setLevel(p, b.dataset.lvup, p.topics[b.dataset.lvup].lv + 1);
        refresh();
      })
    );
    $$("[data-lvdown]").forEach((b) =>
      b.addEventListener("click", () => {
        S.setLevel(p, b.dataset.lvdown, p.topics[b.dataset.lvdown].lv - 1);
        refresh();
      })
    );
    on("#auto", "click", () => {
      p.autoProgress = !p.autoProgress;
      S.saveProfile(p);
      refresh();
    });
    on("#focus", "click", () => {
      p.focusHard = true;
      S.saveProfile(p);
      refresh();
    });
    on("#name", "change", () => {
      const name = $("#name").value.trim();
      if (name) {
        p.name = name;
        S.saveProfile(p);
        refresh();
      }
    });
    segCtl("#gender", (g) => {
      p.gender = g;
      S.saveProfile(p);
    });
    on("#rate", "change", () => {
      p.rate = Number($("#rate").value);
      A.setRate(p.rate);
      S.saveProfile(p);
    });
    on("#try", "click", () => {
      A.unlock();
      A.setRate(Number($("#rate").value));
      A.say(questionSpeech({ t: "add", a: 45, b: 36 }));
    });
    on("#voice", "click", voiceCheck);
    on("#intros", "click", () => {
      p.seen = {};
      S.saveProfile(p);
      alert("בפעם הבאה שכל רמה תופיע, תופיע לפניה שוב הדוגמה.");
    });
    on("#export", "click", () => {
      const blob = new Blob([S.exportData()], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `heshbon-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 1000);
    });
    on("#import", "change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        S.importData(await file.text());
        alert("הגיבוי שוחזר.");
        start();
      } catch (_) {
        alert("הקובץ הזה אינו גיבוי תקין.");
      }
    });
    on("#delKid", "click", () => {
      if (confirm(`למחוק את הפרופיל של ${p.name} ואת כל ההתקדמות שלו?`)) {
        S.removeProfile(p.id);
        refresh();
      }
    });
    on("#reset", "click", () => {
      if (confirm("למחוק את כל הנתונים מהמכשיר? אי אפשר לבטל.")) {
        S.resetAll();
        start();
      }
    });
  }

  // Every phrase, tip and number, to hear how the device voice reads the niqqud.
  function voiceCheck() {
    const rows = [];
    for (const [name, v] of Object.entries(D.PHRASES)) {
      if (Array.isArray(v)) v.forEach((text, i) => rows.push({ key: `p.${name}.${i}`, text }));
      else if (typeof v === "string") rows.push({ key: "p." + name, text: v });
      else ["m", "f"].forEach((g) => rows.push(seg.p(name, g)));
    }
    D.TOPICS.forEach((t) => t.levels.forEach((L, i) => rows.push(seg.tip(t.id, i + 1))));
    D.PLACES.forEach((pl, i) => rows.push({ key: "place.the." + i, text: pl.the }, { key: "place.to." + i, text: pl.to }));
    Object.values(D.OPS).forEach((o) => rows.push(o));
    const nums = [...Array(101).keys(), 110, 115, 125, 141, 150, 199, 200, 210, 300, 325, 400, 500, 523, 600, 700, 800, 875, 900, 999, 1000, 1005, 1020, 1100, 1300, 1332, 1530, 1999];
    nums.forEach((n) => rows.push(seg.num(n)));

    show(
      `<div class="parent-page">
        <div class="dash-head"><h1>בדיקת קול</h1><button class="btn small" id="back">חזרה</button></div>
        <p class="muted">לחיצה על שורה משמיעה אותה בקול של המכשיר. אם משהו נקרא לא נכון, אפשר להחליף אותו בעתיד בהקלטה לפי המפתח שבסוגריים.</p>
        <div class="voice-list">${rows
          .map(
            (r, i) => `<button class="voice-row" data-i="${i}">${ICON.speaker}<span>${esc(r.text)}</span>
              <small dir="ltr">${esc(r.key || "")}</small></button>`
          )
          .join("")}</div>
      </div>`,
      "parent"
    );
    on("#back", "click", parentHome);
    $$(".voice-row").forEach((b) =>
      b.addEventListener("click", () => {
        A.unlock();
        A.say([rows[Number(b.dataset.i)]]);
      })
    );
  }

  // Start once the splash is gone (or right away if there is none).
  if (document.getElementById("splash")) document.addEventListener("sugi-splash-done", start, { once: true });
  else start();
})();
