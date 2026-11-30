// Records the real Allowance page (through `sprite proxy 8080`) with Chrome's screencast and logs each beat.
import {spawn} from "node:child_process";
import {writeFileSync, mkdirSync, rmSync} from "node:fs";
const OUT = new URL("./rec/", import.meta.url).pathname;
rmSync(OUT, {recursive: true, force: true}); mkdirSync(`${OUT}frames`, {recursive: true});
const PROFILE = `${OUT}chrome-profile`;
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--remote-debugging-port=9333", `--user-data-dir=${PROFILE}`, "--hide-scrollbars", "--no-first-run", "about:blank"], {stdio: "ignore"});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let list; for (let i = 0; i < 50; i++) { try { list = await (await fetch("http://127.0.0.1:9333/json/list")).json(); if (list.length) break; } catch {} await sleep(200); }
const ws = new WebSocket(list.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pending = new Map(); const frames = []; const t0 = Date.now(); const beats = [];
ws.addEventListener("message", (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
  if (m.method === "Page.screencastFrame") {
    const n = frames.length; writeFileSync(`${OUT}frames/${String(n).padStart(5, "0")}.jpg`, Buffer.from(m.params.data, "base64"));
    frames.push(Date.now() - t0); send("Page.screencastFrameAck", {sessionId: m.params.sessionId});
  }
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({id: i, method, params})); });
const js = async (expr) => (await send("Runtime.evaluate", {expression: expr, awaitPromise: true, returnByValue: true}))?.result?.value;
const beat = (name) => { beats.push({name, t: Date.now() - t0}); console.log(((Date.now() - t0) / 1000).toFixed(1), name); };
await send("Emulation.setDeviceMetricsOverride", {width: 1440, height: 1000, deviceScaleFactor: 2, mobile: false});
await send("Page.enable");
await send("Page.startScreencast", {format: "jpeg", quality: 88, maxWidth: 2880, maxHeight: 2000});
await send("Page.navigate", {url: "http://localhost:8080/app"});
for (let i = 0; i < 150; i++) { if (await js(`document.readyState === "complete" && !!document.querySelector(".chips button") && !/Starting/.test(document.getElementById("where")?.textContent || "Starting")`)) break; await sleep(200); }
await sleep(2000); beat("loaded");
const chip = (text) => js(`[...document.querySelectorAll('.chips button')].find(b => b.textContent.includes(${JSON.stringify(text)})).click(), true`);
async function waitDone(label) {
  for (let i = 0; i < 40 && !(await js(`document.getElementById('send').hasAttribute('aria-busy')`)); i++) await sleep(100);
  for (let i = 0; i < 1500 && (await js(`document.getElementById('send').hasAttribute('aria-busy')`)); i++) await sleep(200);
  beat(`${label}:done`);
}
// keep the page painting so the screencast has frames during waits
const keepAlive = setInterval(() => js(`document.body.style.outline = document.body.style.outline ? "" : "0px solid transparent"`), 250);
beat("book:ask"); await chip("Buy an $18 book"); await waitDone("book"); await sleep(3500);
beat("headphones:ask"); await chip("Buy $399 headphones"); await waitDone("headphones"); await sleep(3500);
beat("approve:click");
for (let k = 0; k < 6; k++) {
  await js(`document.querySelector('#approvals button[data-act="approve"]')?.click(), true`);
  let gone = false;
  for (let i = 0; i < 20; i++) { await sleep(200); if (!(await js(`!!document.querySelector('#approvals button[data-act="approve"]')`))) { gone = true; break; } }
  if (gone) break;
  await js(`refresh?.(), true`); await sleep(800);
}
beat("approve:done"); await sleep(3500);
beat("hn:ask"); await chip("Read Hacker News"); await waitDone("hn"); await sleep(3500);
beat("statement:click"); await js(`document.getElementById('statement').click(), true`); await sleep(2500); beat("statement:done"); await sleep(3000);
await js(`window.scrollTo({top: document.body.scrollHeight, behavior: "smooth"}), true`); await sleep(2500); beat("scrolled"); await sleep(2000);
clearInterval(keepAlive);
await send("Page.stopScreencast"); beat("end");
writeFileSync(`${OUT}beats.json`, JSON.stringify({beats, frames}, null, 1));
// constant 30 fps from frame timestamps
const lines = frames.map((t, i) => `file 'frames/${String(i).padStart(5, "0")}.jpg'\nduration ${(((frames[i + 1] ?? t + 100) - t) / 1000).toFixed(3)}`);
writeFileSync(`${OUT}list.txt`, lines.join("\n") + `\nfile 'frames/${String(frames.length - 1).padStart(5, "0")}.jpg'\n`);
ws.close(); chrome.kill(); await sleep(500); rmSync(PROFILE, {recursive: true, force: true});
console.log("frames", frames.length);
