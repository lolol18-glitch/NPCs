const express = require("express");
const { DatabaseSync } = require("node:sqlite");
const { Client, GatewayIntentBits, Events } = require("discord.js");
const fs = require("node:fs");
const path = require("node:path");

const { DISCORD_TOKEN, GUILD_ID, ADMIN_KEY, DATA_DIR = "./data", PORT = 3000 } = process.env;
fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, "npcs.db"));
db.exec("CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY, name TEXT, text TEXT, at INTEGER)");

// ---------- Discord bot ----------
const bot = new Client({ intents: [GatewayIntentBits.Guilds] });
let counts = { members: null, online: null };

async function refreshCounts() {
  const g = await bot.guilds.fetch({ guild: GUILD_ID, withCounts: true, force: true });
  counts = { members: g.approximateMemberCount, online: g.approximatePresenceCount };
}
bot.once(Events.ClientReady, () => {
  console.log(`Bot online as ${bot.user.tag}`);
  const safe = () => refreshCounts().catch(e => console.error("Counts:", e.message));
  safe();
  setInterval(safe, 5 * 60e3);
});

if (DISCORD_TOKEN && GUILD_ID) bot.login(DISCORD_TOKEN).catch(e => console.error("Bot login failed:", e.message));
else console.warn("DISCORD_TOKEN or GUILD_ID missing: website runs without the bot.");

// ---------- Website and API ----------
const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "2kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/stats", (req, res) => res.json(counts));

app.get("/api/comments", (req, res) =>
  res.json(db.prepare("SELECT * FROM comments ORDER BY at DESC LIMIT 100").all()));

// Numbered ID cards: each visitor keeps the number they were first given
db.exec("CREATE TABLE IF NOT EXISTS cards (n INTEGER PRIMARY KEY AUTOINCREMENT, pid TEXT UNIQUE)");
app.post("/api/card", (req, res) => {
  const pid = req.body?.pid;
  if (typeof pid !== "string" || !/^[a-z0-9]{8,40}$/.test(pid)) return res.sendStatus(400);
  if (!db.prepare("SELECT 1 FROM cards WHERE pid=?").get(pid)) db.prepare("INSERT INTO cards (pid) VALUES (?)").run(pid);
  res.json({ n: db.prepare("SELECT n FROM cards WHERE pid=?").get(pid).n });
});

const lastPost = new Map();
app.post("/api/comments", (req, res) => {
  const clean = (v, max) => typeof v === "string" ? v.trim().slice(0, max) : "";
  const name = clean(req.body?.name, 30), text = clean(req.body?.text, 300);
  if (!name || !text) return res.status(400).json({ error: "Add your name and a comment." });
  if (Date.now() - (lastPost.get(req.ip) || 0) < 30e3) return res.status(429).json({ error: "Wait 30 seconds, then post again." });
  lastPost.set(req.ip, Date.now());
  db.prepare("INSERT INTO comments (name, text, at) VALUES (?, ?, ?)").run(name, text, Date.now());
  res.sendStatus(201);
});

app.delete("/api/comments/:id", (req, res) => {
  if (!ADMIN_KEY || req.get("x-admin-key") !== ADMIN_KEY) return res.sendStatus(403);
  db.prepare("DELETE FROM comments WHERE id=?").run(Number(req.params.id) || 0);
  res.sendStatus(204);
});

app.listen(PORT, () => console.log(`Website on port ${PORT}`));
