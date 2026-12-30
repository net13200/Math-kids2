/* Puts the recorded voice (js/player.js, js/voice.js) on App.voice for the app's
 * classic scripts, and brings the clips in the background once the page is ready. */
import { say, hush, unlock } from "./player.js";
import { load } from "./voice.js";

const App = (window.App = window.App || {});
App.voice = { say, hush, unlock };
window.dispatchEvent(new Event("voice-ready"));
for (const e of ["pointerdown", "click"]) addEventListener(e, unlock);
const start = () => setTimeout(() => load("main"), 300);
if (document.readyState === "complete") start();
else addEventListener("load", start, { once: true });
