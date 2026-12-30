/* The recorded voice: every line has a clip and niqqud, and every sentence the
 * app puts together (numbers up to 1999 included) can be said from the clips.
 * Run: node --test tests/*.test.* */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { find } from "../js/voice.js";
import { lines, words } from "../tools/voice/lines.mjs";

const { clips, packs } = JSON.parse(readFileSync(new URL("../voice/clips.json", import.meta.url), "utf8"));

test("every line has a clip and niqqud (tools/voice/missing.mjs)", () => {
  const r = spawnSync(process.execPath, [new URL("../tools/voice/missing.mjs", import.meta.url).pathname], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});

test("every number up to 1999 is put together from clips", () => {
  const lost = [];
  for (let n = 0; n <= 1999; n++) if (!find(clips, words(n))) lost.push(n);
  assert.deepEqual(lost, []);
});

test("the sentences of an exercise and its worked solution have clips", () => {
  const all = new Map(lines().map((x) => [x.key, x]));
  const say = (...parts) => assert.ok(find(clips, parts.join(" ")), parts.join(" "));
  const t = (k) => all.get(k).say;
  say(t("כַּמָּה זֶה"), words(708), t("פָּחוֹת"), words(419) + "?");
  say(words(7), t("וְעוֹד"), words(5), t("וְעוֹד אַחַת מֵהַהֲמָרָה"), t("שָׁוֶה"), words(13) + ".");
  say(t("כּוֹתְבִים"), words(3), t("וּמַעֲבִירִים אַחַת"), "לָעֲשָׂרוֹת.");
  say("בּוֹאִי נִבְדֹּק שׁוּב אֶת", "הַמֵּאוֹת.", "אַל תִּשְׁכְּחִי אֶת הַהֲמָרָה.");
});

test("each clip lies inside its pack", () => {
  const size = Object.fromEntries(Object.entries(packs).map(([k, f]) => [k, readFileSync(new URL("../voice/" + f, import.meta.url)).length]));
  for (const [key, [pack, at, n]] of Object.entries(clips)) assert.ok(at + n <= size[pack], key);
});
