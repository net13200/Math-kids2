/* Every Hebrew line חשבון can say, so that each has a clip. Collected from the app's
 * own data (js/data.js), so a new phrase or tip is recorded without being listed here.
 * The app says a sentence as a list of pieces (a phrase, a number, a place), and
 * js/voice.js finds a clip for each piece; numbers up to 1999 are put together from
 * the clips of 0–99, the hundreds, the parts after מֵאָה and אֶלֶף. */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import vm from "node:vm";
import { keyOf, find } from "../../js/voice.js";

const ctx = { console };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ["data.js", "numbers.js"]) vm.runInContext(readFileSync(new URL("../../js/" + f, import.meta.url), "utf8"), ctx, { filename: f });
const { PHRASES, PLACES, OPS, TOPICS } = ctx.App.data;
export const words = ctx.App.num.words;

export function lines() {
  const out = new Map();
  const add = (pack, title, text, after = /[.!?]$/.test(text) ? 0.22 : 0.06) => {
    const key = keyOf(text);
    if (!key) throw new Error("empty line in " + pack);
    if (!out.has(key)) out.set(key, { key, say: text, pack, title, after });
  };

  const main = (t) => add("main", "משפטים", t);
  for (const v of Object.values(PHRASES)) {
    if (typeof v === "string") main(v);
    else if (Array.isArray(v)) v.forEach(main);
    else main(v.m), main(v.f);
  }
  for (const o of Object.values(OPS)) main(o.text);
  for (const p of PLACES) main(p.the + "."), main(p.to + ".");

  for (const t of TOPICS) for (const L of t.levels) add("tips", "הֲיָדַעְתָּ?", L.tip);

  const num = (t, after = 0.12) => add("numbers", "מספרים", t + ".", after);
  // 61–69 are put together from שִׁשִּׁים and "וְאַחַת"…: said in one breath, the voice swallows its first i.
  for (let n = 0; n <= 99; n++) if (n < 61 || n > 69) num(words(n), n === 60 ? 0.04 : 0.12);
  for (let h = 100; h <= 900; h += 100) num(words(h), 0.02);
  const rest = (n, head) => words(n).slice(words(head).length + 1);
  for (let n = 1; n < 100; n++) if (n < 20 || n % 10 === 0) num(rest(100 + n, 100));
  num(words(1000), 0.02);
  // After אֶלֶף: "וּמֵאָה", "וּמָאתַיִם", "וּשְׁלוֹשׁ מֵאוֹת"… Whatever a number up to 1999 still lacks.
  const have = () => Object.fromEntries([...out.keys()].map((k) => [k, 1]));
  for (let n = 1001; n <= 1999; n++) if (!find(have(), words(n))) num(rest(n, 1000), 0.02);
  return [...out.values()];
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(lines(), null, 1));
