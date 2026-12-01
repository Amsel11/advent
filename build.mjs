// Locks videos.json with your secret code and writes data.js (safe to publish).
// Usage:  node build.mjs            (reads the code from .secret-code)
//         node build.mjs mycode     (or pass it directly)
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const code = (process.argv[2] || process.env.ADVENT_CODE || (existsSync(".secret-code") ? readFileSync(".secret-code", "utf8") : "")).trim().toLowerCase();
if (!code) { console.error("No secret code. Put it in .secret-code or run: node build.mjs <code>"); process.exit(1); }

const raw = JSON.parse(readFileSync("videos.json", "utf8"));
const idOf = v => {
  if (!v) return "";
  const m = String(v).match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/|\/video\/)([\w-]{11})/);
  if (m) return m[1];
  if (/^[\w-]{11}$/.test(v)) return v;
  throw new Error(`Can't read YouTube link: ${v}`);
};

const days = {};
let count = 0;
for (const [day, e] of Object.entries(raw.days || {})) {
  const video = idOf(e.video);
  if (video || e.note) days[day] = { video, note: e.note || "" };
  if (video) count++;
}
const payload = JSON.stringify({ title: raw.title, subtitle: raw.subtitle, days });

const enc = new TextEncoder();
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const iter = 250000;
const mat = await crypto.subtle.importKey("raw", enc.encode(code), "PBKDF2", false, ["deriveKey"]);
const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, mat, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(payload)));
const b64 = u => Buffer.from(u).toString("base64");

writeFileSync("data.js", `window.ADVENT_DATA = ${JSON.stringify({ salt: b64(salt), iv: b64(iv), iter, ct: b64(ct) })};\n`);
console.log(`data.js erstellt: ${count} Video(s) mit deinem Code verschlüsselt.`);
