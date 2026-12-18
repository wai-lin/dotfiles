#!/usr/bin/env bun
// usage: bun board.ts [-C dir] [show] | status [id] | new <id> "<title>" [--status s] [--goal "..."] [--done "..."] [--plan path] [--owner who] | move <id> <status> ["note"] [--owner who] | note <id> "text" — the repo's work board: one card per file in docs/board/<id>.md
// Statuses (columns, in order): backlog todo doing blocked review done.
// A card is frontmatter (title, status, owner, plan, created, updated) and a body: ## Goal, ## Done when, ## Log.
// move and note append a dated line to ## Log, so the card keeps its own history.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { $ } from "bun";

const STATUSES = ["backlog", "todo", "doing", "blocked", "review", "done"] as const;
type Card = { id: string; meta: Record<string, string>; body: string };

const die = (msg: string): never => (console.error(msg), process.exit(1));
const today = () => new Date().toISOString().slice(0, 10);

let args = process.argv.slice(2);
let cwd = process.cwd();
if (args[0] === "-C") (cwd = args[1] ?? die("-C needs a dir")), (args = args.slice(2));
const flags: Record<string, string> = {};
const pos: string[] = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith("--")) flags[args[i].slice(2)] = args[++i] ?? die(`${args[i - 1]} needs a value`);
  else pos.push(args[i]);
}

const root = (await $`git -C ${cwd} rev-parse --show-toplevel`.nothrow().quiet().text()).trim() || cwd;
const dir = join(root, "docs/board");
const file = (id: string) => join(dir, `${id}.md`);

function parse(id: string): Card {
  const text = readFileSync(file(id), "utf8");
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const meta: Record<string, string> = {};
  for (const line of (m?.[1] ?? "").split("\n")) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2];
  }
  return { id, meta, body: m?.[2] ?? text };
}

function save(c: Card) {
  const keys = ["title", "status", "owner", "plan", "created", "updated"];
  const extra = Object.keys(c.meta).filter((k) => !keys.includes(k));
  const fm = [...keys, ...extra].filter((k) => c.meta[k]).map((k) => `${k}: ${c.meta[k]}`);
  writeFileSync(file(c.id), `---\n${fm.join("\n")}\n---\n${c.body.replace(/^\n*/, "\n")}`);
}

const load = (id: string) => (existsSync(file(id)) ? parse(id) : die(`no card ${id} in ${dir}`));
const all = () =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith(".md") && f !== "README.md")
        .map((f) => parse(f.slice(0, -3)))
        .sort((a, b) => (a.meta.created ?? "").localeCompare(b.meta.created ?? "") || a.id.localeCompare(b.id))
    : [];
const checkStatus = (s: string) => (STATUSES as readonly string[]).includes(s) || die(`status must be one of: ${STATUSES.join(" ")}`);

function log(c: Card, line: string) {
  const entry = `- ${today()} ${line}`;
  c.body = /^## Log\s*$/m.test(c.body) ? c.body.replace(/\s*$/, `\n${entry}\n`) : `${c.body.replace(/\s*$/, "")}\n\n## Log\n${entry}\n`;
  c.meta.updated = today();
}

const section = (c: Card, name: string) =>
  c.body.match(new RegExp(`^## ${name}\\s*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, "m"))?.[1].trim() ?? "";
const lastLog = (c: Card) => section(c, "Log").split("\n").filter(Boolean).at(-1)?.replace(/^- /, "") ?? "";
const label = (c: Card) => `${c.id} · ${c.meta.title ?? ""}${c.meta.owner ? ` (${c.meta.owner})` : ""}`;

function show() {
  const cards = all();
  if (!cards.length) return console.log(`no board yet (${dir}); add a card with: board.ts new <id> "<title>"`);
  for (const s of STATUSES) {
    let col = cards.filter((c) => c.meta.status === s);
    if (!col.length) continue;
    const hidden = s === "done" && col.length > 5 ? col.length - 5 : 0;
    if (hidden) col = col.sort((a, b) => (a.meta.updated ?? "").localeCompare(b.meta.updated ?? "")).slice(-5);
    console.log(`\n${s.toUpperCase()} (${col.length + hidden})`);
    for (const c of col) console.log(`  ${label(c)}`);
    if (hidden) console.log(`  … ${hidden} older`);
  }
}

function status(id?: string) {
  if (id) return console.log(readFileSync(load(id) && file(id), "utf8").trimEnd());
  const cards = all();
  if (!cards.length) return console.log(`no board yet (${dir})`);
  console.log(STATUSES.map((s) => `${s} ${cards.filter((c) => c.meta.status === s).length}`).join(" · "));
  for (const s of ["doing", "blocked", "review", "todo"]) {
    const col = cards.filter((c) => c.meta.status === s);
    if (!col.length) continue;
    console.log(`\n${s.toUpperCase()}`);
    for (const c of col) {
      console.log(`  ${label(c)}`);
      const goal = section(c, "Goal").split("\n")[0];
      if (goal && s !== "todo") console.log(`    goal: ${goal}`);
      if (s !== "todo" && lastLog(c)) console.log(`    last: ${lastLog(c)}`);
    }
  }
  const done = cards.filter((c) => c.meta.status === "done").sort((a, b) => (b.meta.updated ?? "").localeCompare(a.meta.updated ?? ""));
  if (done.length) {
    console.log("\nRECENTLY DONE");
    for (const c of done.slice(0, 5)) console.log(`  ${c.meta.updated ?? ""} ${label(c)}`);
  }
}

const [cmd = "show", id, a3, a4] = pos;
switch (cmd) {
  case "show":
    show();
    break;
  case "status":
    status(id);
    break;
  case "new": {
    if (!id || !a3) die('usage: board.ts new <id> "<title>" [--status s] [--goal ..] [--done ..] [--plan path] [--owner who]');
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) die("id: lowercase letters, digits and dashes");
    if (existsSync(file(id))) die(`card ${id} already exists`);
    const s = flags.status ?? "todo";
    checkStatus(s);
    mkdirSync(dir, { recursive: true });
    const c: Card = {
      id,
      meta: { title: a3, status: s, owner: flags.owner ?? "", plan: flags.plan ?? "", created: today(), updated: today() },
      body: `## Goal\n${flags.goal ?? ""}\n\n## Done when\n${flags.done ?? ""}\n`,
    };
    log(c, `${s}: created`);
    save(c);
    console.log(`created ${file(id).slice(root.length + 1)}`);
    break;
  }
  case "move": {
    if (!id || !a3) die('usage: board.ts move <id> <status> ["note"] [--owner who]');
    checkStatus(a3);
    const c = load(id);
    const from = c.meta.status;
    c.meta.status = a3;
    if (flags.owner !== undefined) c.meta.owner = flags.owner;
    log(c, `${from} → ${a3}${a4 ? `: ${a4}` : ""}`);
    save(c);
    console.log(`${id}: ${from} → ${a3}`);
    break;
  }
  case "note": {
    if (!id || !a3) die('usage: board.ts note <id> "text"');
    const c = load(id);
    log(c, a3);
    save(c);
    console.log(`${id}: noted`);
    break;
  }
  default:
    die(`unknown command ${cmd}; see the usage line at the top of board.ts`);
}
