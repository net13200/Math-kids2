/* Content tables: topics and their level ladders, spoken phrases, games, stickers.
 *
 * Every level is described by data only; js/gen.js turns a level into
 * exercises. To change what a level practises, change it here.
 *
 * Level fields:
 *   d     — what the parent sees ("דו־ספרתי, המרת אחדות")
 *   da    — digits of the top number
 *   db    — digits of the bottom number (a list: one is picked at random)
 *   rule  — addition:    "max10" | "teen" (sum 11–18) | "none" (no carry) |
 *                        "ones" (carry from the ones only, sum < 100) |
 *                        "over" (the sum passes 100) | "some" (at least one carry)
 *           subtraction: "upto10" | "none" (no borrowing) | "ones" (borrow from the tens) |
 *                        "some" (borrowing, never through a zero) | "zero" (borrowing through a zero)
 *   page  — the workbook page this level follows
 *   tip   — the "הֲיָדַעְתָּ?" sentence shown the first time the level is played
 *   demo  — the worked example of that first time ([top, bottom]) */
(() => {
  "use strict";

  const App = (window.App = window.App || {});

  const TOPICS = [
    {
      id: "add",
      name: "חיבור במאונך",
      short: "חיבור",
      levels: [
        {
          d: "חד־ספרתי, עד 10",
          da: 1, db: [1], rule: "max10", page: 27, demo: [4, 6],
          tip: "כׇּל תַּרְגִּיל חִבּוּר אֶפְשָׁר לִפְתֹּר גַּם בִּמְאוּזָן וְגַם בִּמְאוּנָךְ.",
        },
        {
          d: "חד־ספרתי, עד 18",
          da: 1, db: [1], rule: "teen", page: 27, demo: [9, 6],
          tip: "כְּשֶׁהַסְּכוּם גָּדוֹל מֵעֶשֶׂר, כּוֹתְבִים אֶת כֻּלּוֹ מִתַּחַת לַקַּו.",
        },
        {
          d: "דו־ספרתי, בלי המרה",
          da: 2, db: [2, 2, 2, 1], rule: "none", page: 28, demo: [18, 11],
          tip: "כְּשֶׁמְּחַבְּרִים מִסְפָּרִים דּוּ־סִפְרָתִיִּים, מְחַבְּרִים קֹדֶם אֶת הָאֲחָדוֹת, וְאַחַר כָּךְ אֶת הָעֲשָׂרוֹת.",
        },
        {
          d: "תלת־ספרתי, בלי המרה",
          da: 3, db: [3, 3, 3, 2], rule: "none", page: 30, demo: [752, 123],
          tip: "כְּשֶׁמְּחַבְּרִים מִסְפָּרִים תְּלַת־סִפְרָתִיִּים, מְחַבְּרִים קֹדֶם אֶת הָאֲחָדוֹת, אַחַר כָּךְ אֶת הָעֲשָׂרוֹת, וּבַסּוֹף אֶת הַמֵּאוֹת.",
        },
        {
          d: "דו־ספרתי, המרת אחדות",
          da: 2, db: [2], rule: "ones", page: 32, demo: [45, 36],
          tip: "כַּאֲשֶׁר סְכוּם הָאֲחָדוֹת גָּדוֹל מִתֵּשַׁע, מְבַצְּעִים הֲמָרָה: כּוֹתְבִים אֶת סִפְרַת הָאֲחָדוֹת, וּמַעֲבִירִים עֲשֶׂרֶת אַחַת לָעֲשָׂרוֹת.",
        },
        {
          d: "דו־ספרתי, סכום מעל 100",
          da: 2, db: [2], rule: "over", page: 33, demo: [75, 66],
          tip: "גַּם כְּשֶׁסְּכוּם הָעֲשָׂרוֹת גָּדוֹל מִתֵּשַׁע, כּוֹתְבִים אֶת כֻּלּוֹ מִתַּחַת לַקַּו, וּמְקַבְּלִים מִסְפָּר גָּדוֹל מִמֵּאָה.",
        },
        {
          d: "תלת־ספרתי, המרת אחדות ועשרות",
          da: 3, db: [3, 3, 3, 2], rule: "some", page: 34, demo: [395, 145],
          tip: "בְּמִסְפָּרִים תְּלַת־סִפְרָתִיִּים יְכוֹלָה לִהְיוֹת הֲמָרָה כְּפוּלָה: גַּם שֶׁל סִפְרַת הָאֲחָדוֹת וְגַם שֶׁל סִפְרַת הָעֲשָׂרוֹת.",
        },
      ],
    },
    {
      id: "sub",
      name: "חיסור במאונך",
      short: "חיסור",
      levels: [
        {
          d: "חד־ספרתי",
          da: 1, db: [1], rule: "upto10", page: 36, demo: [9, 5],
          tip: "כׇּל תַּרְגִּיל חִסּוּר אֶפְשָׁר לִפְתֹּר גַּם בִּמְאוּנָךְ.",
        },
        {
          d: "דו־ספרתי, בלי המרה",
          da: 2, db: [2, 2, 2, 1], rule: "none", page: 38, demo: [85, 12],
          tip: "כְּשֶׁמְּחַסְּרִים מִסְפָּרִים דּוּ־סִפְרָתִיִּים, מְחַסְּרִים קֹדֶם אֶת הָאֲחָדוֹת, וְאַחַר כָּךְ אֶת הָעֲשָׂרוֹת.",
        },
        {
          d: "תלת־ספרתי, בלי המרה",
          da: 3, db: [3, 3, 3, 2], rule: "none", page: 40, demo: [857, 334],
          tip: "כְּשֶׁמְּחַסְּרִים מִסְפָּרִים תְּלַת־סִפְרָתִיִּים, מְחַסְּרִים קֹדֶם אֶת הָאֲחָדוֹת, אַחַר כָּךְ אֶת הָעֲשָׂרוֹת, וּבַסּוֹף אֶת הַמֵּאוֹת.",
        },
        {
          d: "דו־ספרתי, המרת אחדות",
          da: 2, db: [2, 2, 2, 1], rule: "ones", page: 42, demo: [42, 16],
          tip: "כַּאֲשֶׁר סִפְרַת הָאֲחָדוֹת לְמַעְלָה קְטַנָּה מִזּוֹ שֶׁלְּמַטָּה, מְבַצְּעִים הֲמָרָה: מְחַסְּרִים עֲשֶׂרֶת אַחַת מֵהָעֲשָׂרוֹת, וּמוֹסִיפִים עֶשֶׂר לָאֲחָדוֹת.",
        },
        {
          d: "תלת־ספרתי, המרת עשרות",
          da: 3, db: [3, 3, 3, 2], rule: "some", page: 44, demo: [347, 258],
          tip: "כַּאֲשֶׁר סִפְרַת הָעֲשָׂרוֹת לְמַעְלָה קְטַנָּה, מְחַסְּרִים מֵאָה אַחַת מֵהַמֵּאוֹת, וּמוֹסִיפִים עֶשֶׂר לָעֲשָׂרוֹת.",
        },
        {
          d: "תלת־ספרתי, המרה דרך אפס (708 − 419)",
          da: 3, db: [3, 3, 2], rule: "zero", page: 44, demo: [708, 419],
          tip: "כְּשֶׁבָּעֲשָׂרוֹת יֵשׁ אֶפֶס, אֵין מִמֶּנּוּ מַה לָּקַחַת. קֹדֶם מְחַסְּרִים מֵאָה אַחַת מֵהַמֵּאוֹת, וְאָז יֵשׁ עֶשֶׂר עֲשָׂרוֹת.",
        },
      ],
    },
  ];

  // Game rounds, one at the end of each session (the parent can turn each off).
  const GAMES = [
    { id: "match", name: "התאמה", d: "פותרים ארבעה תרגילים ומחברים כל אחד לתשובה שלו (כמו הפרפרים והפרחים)." },
    { id: "ladder", name: "סולם", d: "שרשרת תרגילים: כל תשובה היא המספר העליון של התרגיל הבא, עד הממתקים שבראש הסולם." },
    { id: "pyramid", name: "פירמידה", d: "כל לבנה היא סכום שתי הלבנים שמתחתיה, עד הדגל שבראש. חיבור בלבד." },
  ];

  // Themes for the matching game: what is solved → where it goes.
  const MATCH_THEMES = [
    { from: "🦋", to: "🌸", say: "flowers" },
    { from: "🐴", to: "🌾", say: "hay" },
    { from: "🐝", to: "🌻", say: "flowers" },
    { from: "🐰", to: "🥕", say: "carrots" },
  ];

  // Place values, ones first.
  const PLACES = [
    { key: "ones", letter: "א", name: "אחדות", the: "הָאֲחָדוֹת", to: "לָאֲחָדוֹת" },
    { key: "tens", letter: "ע", name: "עשרות", the: "הָעֲשָׂרוֹת", to: "לָעֲשָׂרוֹת" },
    { key: "hundreds", letter: "מ", name: "מאות", the: "הַמֵּאוֹת", to: "לַמֵּאוֹת" },
    { key: "thousands", letter: "א׳", name: "אלפים", the: "הָאֲלָפִים", to: "לָאֲלָפִים" },
  ];

  // Everything the guide says. A string, or { m, f } by how the child is addressed.
  // Each phrase is spoken with the key "p.<name>" (or "p.<name>.m/f"), so a checked
  // recording can replace the device voice later without code changes.
  const PHRASES = {
    hello: "שָׁלוֹם",
    letsGo: { m: "בּוֹא נִסַּע לְתַרְגֵּל חֶשְׁבּוֹן!", f: "בּוֹאִי נִסַּע לְתַרְגֵּל חֶשְׁבּוֹן!" },
    howMuch: "כַּמָּה זֶה",
    didYouKnow: { m: "הֲיָדַעְתָּ?", f: "הֲיָדַעַתְּ?" },
    letsTry: { m: "עַכְשָׁו נַסֵּה אַתָּה!", f: "עַכְשָׁו נַסִּי אַתְּ!" },
    onesFirst: "קֹדֶם הָאֲחָדוֹת.",
    checkTogether: { m: "בּוֹא נִבְדֹּק יַחַד.", f: "בּוֹאִי נִבְדֹּק יַחַד." },
    checkColumn: { m: "בּוֹא נִבְדֹּק שׁוּב אֶת", f: "בּוֹאִי נִבְדֹּק שׁוּב אֶת" },
    showHow: { m: "בּוֹא נִרְאֶה אֵיךְ פּוֹתְרִים.", f: "בּוֹאִי נִרְאֶה אֵיךְ פּוֹתְרִים." },
    hintCarry: { m: "אַל תִּשְׁכַּח אֶת הַהֲמָרָה.", f: "אַל תִּשְׁכְּחִי אֶת הַהֲמָרָה." },
    hintBorrow: "לְמַעְלָה יֵשׁ פָּחוֹת מִלְּמַטָּה. צָרִיךְ הֲמָרָה.",
    zeroCantLend: "בָּאֶפֶס אֵין מַה לָּקַחַת. קֹדֶם לוֹקְחִים מֵהַסִּפְרָה שֶׁמִּשְּׂמֹאל.",
    marksReminder: { m: "נָכוֹן! וּבַפַּעַם הַבָּאָה, רְשֹׁם גַּם אֶת הַהֲמָרָה.", f: "נָכוֹן! וּבַפַּעַם הַבָּאָה, רִשְׁמִי גַּם אֶת הַהֲמָרָה." },
    // The worked solution, column by column.
    and: "וְעוֹד",
    minus: "פָּחוֹת",
    equals: "שָׁוֶה",
    plusCarry: "וְעוֹד אַחַת מֵהַהֲמָרָה",
    write: "כּוֹתְבִים",
    carryTo: "וּמַעֲבִירִים אַחַת",
    lendOnes: "אֵין מַסְפִּיק אֲחָדוֹת. מְחַסְּרִים עֲשֶׂרֶת אַחַת מֵהָעֲשָׂרוֹת, וּמוֹסִיפִים עֶשֶׂר לָאֲחָדוֹת.",
    lendTens: "אֵין מַסְפִּיק עֲשָׂרוֹת. מְחַסְּרִים מֵאָה אַחַת מֵהַמֵּאוֹת, וּמוֹסִיפִים עֶשֶׂר לָעֲשָׂרוֹת.",
    lendZero: "בָּעֲשָׂרוֹת יֵשׁ אֶפֶס, אָז קֹדֶם מְחַסְּרִים מֵאָה אַחַת מֵהַמֵּאוֹת, וּמוֹסִיפִים עֶשֶׂר לָעֲשָׂרוֹת.",
    // Games
    whichFlower: { m: "אֵיפֹה הַתְּשׁוּבָה? גַּע בָּהּ.", f: "אֵיפֹה הַתְּשׁוּבָה? גְּעִי בָּהּ." },
    matchStart: { m: "פְּתֹר כׇּל תַּרְגִּיל, וְחַבֵּר אוֹתוֹ לַתְּשׁוּבָה שֶׁלּוֹ.", f: "פִּתְרִי כׇּל תַּרְגִּיל, וְחַבְּרִי אוֹתוֹ לַתְּשׁוּבָה שֶׁלּוֹ." },
    ladderStart: { m: "עֲזֹר לַמְּכוֹנִית לְטַפֵּס עַד הַמַּמְתַּקִּים. כׇּל תְּשׁוּבָה הִיא הַמִּסְפָּר שֶׁל הַשָּׁלָב הַבָּא.", f: "עִזְרִי לַמְּכוֹנִית לְטַפֵּס עַד הַמַּמְתַּקִּים. כׇּל תְּשׁוּבָה הִיא הַמִּסְפָּר שֶׁל הַשָּׁלָב הַבָּא." },
    pyramidStart: "כׇּל לְבֵנָה הִיא הַסְּכוּם שֶׁל שְׁתֵּי הַלְּבֵנִים שֶׁמִּתַּחְתֶּיהָ.",
    gameWon: { m: "הִצְלַחְתָּ!", f: "הִצְלַחְתְּ!" },
    // Praise and the end of a session
    praise: ["יָפֶה מְאוֹד!", "מְצֻיָּן!", "נָכוֹן!", "כׇּל הַכָּבוֹד!", "יֹפִי!"],
    wellDone: "כׇּל הַכָּבוֹד",
    done: { m: "סִיַּמְתָּ לְהַיּוֹם!", f: "סִיַּמְתְּ לְהַיּוֹם!" },
    newSticker: { m: "קִבַּלְתָּ מַדְבֵּקָה!", f: "קִבַּלְתְּ מַדְבֵּקָה!" },
    levelUp: { m: "וְעָבַרְתָּ שָׁלָב! מַדְבֵּקַת זָהָב!", f: "וְעָבַרְתְּ שָׁלָב! מַדְבֵּקַת זָהָב!" },
    noStickersYet: { m: "עוֹד אֵין מַדְבֵּקוֹת. בּוֹא נִסַּע!", f: "עוֹד אֵין מַדְבֵּקוֹת. בּוֹאִי נִסַּע!" },
  };

  // Operations, one fixed word each.
  const OPS = {
    "+": { key: "op.plus", text: "וְעוֹד" },
    "-": { key: "op.minus", text: "פָּחוֹת" },
    "=": { key: "op.eq", text: "שָׁוֶה" },
  };

  // Kinds of mistakes, as the parent sees them.
  const MISTAKES = {
    carry: "שכח את ההמרה בחיבור",
    noBorrow: "חיסר את הקטן מהגדול במקום להמיר",
    reduce: "המיר אבל לא הוריד אחד מהספרה שמשמאל",
    calc: "טעות חישוב בעמודה",
  };

  // A sticker for each finished session, in this order; gold ones for a passed level.
  const STICKERS = [
    "🚗", "🚕", "🚙", "🚌", "🚎", "🏎️", "🚓", "🚑", "🚒", "🚐", "🛻", "🚚", "🚜", "🛵", "🚲", "🚂",
    "🚁", "✈️", "🚀", "⛵", "🚤", "🛸", "🎈", "🪁", "🦊", "🐢", "🦉", "🐸", "🦋", "🐠", "🦄", "🐼",
  ];
  const GOLD = ["🏆", "🥇", "👑", "💎", "🌟", "🏅"];

  App.data = {
    APP_NAME: "חשבון",
    TOPICS,
    GAMES,
    MATCH_THEMES,
    PLACES,
    PHRASES,
    OPS,
    MISTAKES,
    STICKERS,
    GOLD,
    SESSION_SIZE: 6, // column exercises; a game round comes after them
    REVIEW_SHARE: 0.2, // share of a session from the level below
    RECORDINGS: {}, // key → file under audio/, for checked recordings (none yet)
    topic: (id) => TOPICS.find((t) => t.id === id),
    game: (id) => GAMES.find((g) => g.id === id),
  };
})();
