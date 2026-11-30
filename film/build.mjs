// rec/frames + rec/list.txt -> public/rec.mp4 (30 fps); rec/beats.json -> src/timeline.json
import {readFileSync, writeFileSync, existsSync} from "node:fs";
import {execFileSync} from "node:child_process";
const D = new URL("./", import.meta.url).pathname;
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", `${D}rec/list.txt`, "-vf", "fps=30,scale=2880:2000,setsar=1,tpad=stop_mode=clone:stop_duration=6,format=yuv420p", "-c:v", "libx264", "-crf", "16", "-preset", "fast", `${D}public/rec.mp4`], {cwd: `${D}rec`});
const {beats} = JSON.parse(readFileSync(`${D}rec/beats.json`, "utf8"));
const at = (n) => (beats.find((b) => b.name === n)?.t ?? 0) / 1000;
const f = (sec) => Math.max(0, Math.round(sec * 30));
const t = {
  bookAsk: {src: f(at("book:ask") - 0.2), speed: 1},
  bookDone: {src: f(at("book:done") - 1.4), speed: 1},
  hpAsk: {src: f(at("headphones:ask") - 0.2), speed: 1},
  hpDone: {src: f(at("headphones:done") - 1.2), speed: 1},
  approve: {src: f(at("approve:click") - 0.5), speed: 1},
  hnDone: {src: f(at("hn:done") - 1.4), speed: 1},
  receipts: {src: f(at("statement:click") - 0.3), speed: 1.8},
  music: existsSync(`${D}public/music.mp3`),
};
writeFileSync(`${D}src/timeline.json`, JSON.stringify(t, null, 1));
console.log(t);
