// midlertidig testhjælper (slettes igen): node .drive-tmp.mjs <stopExpr>
import { io } from "socket.io-client";
const H = "http://localhost:3101"; setTimeout(() => { console.log("timeout"); process.exit(1); }, 60000);
const host = io(H, { extraHeaders: { origin: H }, transports: ["websocket"] });
let s = null;
const stop = new Function("s", "return " + process.argv[2]);
host.on("state", (x) => { s = x; });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
while (!s) await sleep(50);
for (let n = 0; n < 200 && !stop(s); n++) { const i = s.step.i; host.emit("cmd", { type: "next" }); for (let t = 0; t < 40 && s.step.i === i; t++) await sleep(50); }
console.log("step", s.step, s.round?.theme);
host.close(); process.exit(0);
